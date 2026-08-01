from contextlib import asynccontextmanager
from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app import database

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"
UPLOAD_DIR = BASE_DIR / "uploads"

MAX_FILE_SIZE = 5 * 1024 * 1024

TYPE_CONFIG = {
    "image/jpeg": {
        "extension": ".jpg",
        "kind": "image",
    },
    "image/png": {
        "extension": ".png",
        "kind": "image",
    },
    "image/webp": {
        "extension": ".webp",
        "kind": "image",
    },
    "application/pdf": {
        "extension": ".pdf",
        "kind": "document",
    },
}


@asynccontextmanager
async def lifespan(_: FastAPI):
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    database.initialize_database()
    yield


app = FastAPI(
    title="DropSpace Upload API",
    description="Validated image and PDF upload API with local storage.",
    version="1.0.0",
    lifespan=lifespan,
)

app.mount(
    "/static",
    StaticFiles(directory=FRONTEND_DIR),
    name="static",
)
app.mount(
    "/uploads",
    StaticFiles(directory=UPLOAD_DIR),
    name="uploads",
)


def detect_media_type(file_bytes: bytes) -> str | None:
    if file_bytes.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"

    if file_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"

    if (
        len(file_bytes) >= 12
        and file_bytes[:4] == b"RIFF"
        and file_bytes[8:12] == b"WEBP"
    ):
        return "image/webp"

    if file_bytes.startswith(b"%PDF-"):
        return "application/pdf"

    return None


def serialize_upload(upload: dict) -> dict:
    is_image = upload["media_type"].startswith("image/")

    return {
        "id": upload["id"],
        "display_name": upload["display_name"],
        "original_name": upload["original_name"],
        "media_type": upload["media_type"],
        "size_bytes": upload["size_bytes"],
        "created_at": upload["created_at"],
        "kind": "image" if is_image else "document",
        "preview_url": (
            f"/uploads/{upload['stored_name']}"
            if is_image
            else None
        ),
        "download_url": f"/api/uploads/{upload['id']}/download",
    }


@app.get("/", include_in_schema=False)
async def serve_frontend() -> FileResponse:
    return FileResponse(FRONTEND_DIR / "index.html")


@app.get("/api/health")
async def health_check() -> dict[str, str]:
    return {
        "status": "healthy",
        "service": "DropSpace Upload API",
    }


@app.get("/api/uploads")
async def read_uploads() -> list[dict]:
    return [
        serialize_upload(upload)
        for upload in database.list_uploads()
    ]


@app.post(
    "/api/uploads",
    status_code=status.HTTP_201_CREATED,
)
async def upload_file(
    display_name: str = Form(""),
    file: UploadFile = File(...),
) -> dict:
    cleaned_display_name = " ".join(display_name.split())
    if len(cleaned_display_name) > 100:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "message": "Display name is too long.",
                "field_errors": {
                    "display_name": [
                        "Display name must be 100 characters or fewer."
                    ]
                },
            },
        )

    original_name = Path(file.filename or "uploaded-file").name
    if len(original_name) > 180:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "message": "The original filename is too long.",
                "field_errors": {
                    "file": [
                        "Rename the file to 180 characters or fewer."
                    ]
                },
            },
        )

    if file.content_type not in TYPE_CONFIG:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "message": "Unsupported file type.",
                "field_errors": {
                    "file": [
                        "Upload a JPG, PNG, WebP, or PDF file."
                    ]
                },
            },
        )

    file_bytes = await file.read(MAX_FILE_SIZE + 1)

    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "message": "The selected file is empty.",
                "field_errors": {
                    "file": ["Choose a non-empty file."]
                },
            },
        )

    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail={
                "message": "The selected file is too large.",
                "field_errors": {
                    "file": ["The maximum file size is 5 MB."]
                },
            },
        )

    detected_media_type = detect_media_type(file_bytes)
    if detected_media_type is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "message": "The file content could not be verified.",
                "field_errors": {
                    "file": [
                        "The file contents do not match a valid JPG, PNG, WebP, or PDF."
                    ]
                },
            },
        )

    if detected_media_type != file.content_type:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "message": "The file type does not match its contents.",
                "field_errors": {
                    "file": [
                        "Choose a genuine JPG, PNG, WebP, or PDF file."
                    ]
                },
            },
        )

    extension = TYPE_CONFIG[detected_media_type]["extension"]
    stored_name = f"{uuid4().hex}{extension}"
    destination = UPLOAD_DIR / stored_name
    final_display_name = cleaned_display_name or Path(original_name).stem

    try:
        destination.write_bytes(file_bytes)

        upload = database.create_upload(
            display_name=final_display_name,
            original_name=original_name,
            stored_name=stored_name,
            media_type=detected_media_type,
            size_bytes=len(file_bytes),
        )
    except Exception:
        destination.unlink(missing_ok=True)
        raise

    return {
        "message": "File uploaded successfully.",
        "upload": serialize_upload(upload),
    }


@app.get("/api/uploads/{upload_id}/download")
async def download_upload(upload_id: int) -> FileResponse:
    upload = database.get_upload(upload_id)

    if upload is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Uploaded file not found.",
        )

    file_path = UPLOAD_DIR / upload["stored_name"]
    if not file_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="The stored file is missing.",
        )

    return FileResponse(
        path=file_path,
        media_type=upload["media_type"],
        filename=upload["original_name"],
    )
