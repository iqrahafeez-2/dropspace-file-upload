import sqlite3
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

DATABASE_PATH = Path(__file__).resolve().parent.parent / "dropspace.db"


def utc_now_text() -> str:
    return datetime.now(UTC).isoformat()


def get_connection() -> sqlite3.Connection:
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database() -> None:
    with get_connection() as connection:
        connection.execute(
            '''
            CREATE TABLE IF NOT EXISTS uploads (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                display_name TEXT NOT NULL,
                original_name TEXT NOT NULL,
                stored_name TEXT NOT NULL UNIQUE,
                media_type TEXT NOT NULL,
                size_bytes INTEGER NOT NULL,
                created_at TEXT NOT NULL
            )
            '''
        )


def create_upload(
    *,
    display_name: str,
    original_name: str,
    stored_name: str,
    media_type: str,
    size_bytes: int,
) -> dict[str, Any]:
    created_at = utc_now_text()

    with get_connection() as connection:
        cursor = connection.execute(
            '''
            INSERT INTO uploads (
                display_name,
                original_name,
                stored_name,
                media_type,
                size_bytes,
                created_at
            )
            VALUES (?, ?, ?, ?, ?, ?)
            ''',
            (
                display_name,
                original_name,
                stored_name,
                media_type,
                size_bytes,
                created_at,
            ),
        )
        upload_id = cursor.lastrowid

    upload = get_upload(upload_id)
    if upload is None:
        raise RuntimeError("The upload was saved but could not be retrieved.")
    return upload


def get_upload(upload_id: int) -> dict[str, Any] | None:
    with get_connection() as connection:
        row = connection.execute(
            "SELECT * FROM uploads WHERE id = ?",
            (upload_id,),
        ).fetchone()
        return dict(row) if row else None


def list_uploads(limit: int = 30) -> list[dict[str, Any]]:
    with get_connection() as connection:
        rows = connection.execute(
            '''
            SELECT *
            FROM uploads
            ORDER BY created_at DESC
            LIMIT ?
            ''',
            (limit,),
        ).fetchall()
        return [dict(row) for row in rows]
