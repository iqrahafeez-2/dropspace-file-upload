# DropSpace — File/Image Upload UI Connected to Backend Storage

DropSpace is a complete Week 4 full-stack upload project. It provides a styled
drag-and-drop interface, validates files before sending them, displays real
upload progress, stores files on a FastAPI backend, and renders successful
uploads in a gallery.

## Internship Information

- **Internee:** Iqra Hafeez
- **Internee ID:** NFS-2607-0324
- **Track:** Full Stack Web Development
- **Week:** 4
- **Task:** File/Image Upload UI Connected to Backend Storage

## Recommended GitHub Repository Name

```text
dropspace-file-upload
```

## Requirements Covered

### Styled File Upload Component

The interface includes:

- Drag-and-drop support
- Styled file picker
- Drag-over visual feedback
- Selected-file information
- Remove-file action
- Optional display name

The browser's bare file input is visually hidden. The entire drop area acts as
the styled file picker.

### Preview Before Upload

- JPG, PNG, and WebP files display a real image preview.
- PDF files display a styled document preview.
- Filename, type, and file size are shown before submission.

### Real Upload Progress

The frontend uses `XMLHttpRequest` upload progress events to display:

- Percentage uploaded
- Progress bar
- Bytes sent
- Total file size
- Upload-complete state
- Upload-failed state

### Frontend Validation

Before sending the request, the frontend checks:

- File exists
- File is not empty
- File type is allowed
- File is 5 MB or smaller
- Filename is 180 characters or fewer
- Display name is 100 characters or fewer

Allowed types:

```text
JPG
PNG
WebP
PDF
```

### Backend Validation

The FastAPI backend independently verifies:

- Reported MIME type
- Maximum size
- Empty files
- Filename safety
- Display-name length
- Actual file signature

The backend checks file bytes rather than trusting only the file extension.

Examples:

- JPEG must begin with the JPEG signature
- PNG must contain the PNG signature
- WebP must contain `RIFF` and `WEBP`
- PDF must begin with `%PDF-`

### Backend Storage

Files are stored locally in:

```text
uploads/
```

Metadata is stored in:

```text
dropspace.db
```

Stored filenames are generated with UUID values. The original filename remains
available for downloads.

### Successful Upload Display

After upload:

- Images render in the gallery
- PDFs render as document cards
- Every card includes a download link
- The gallery reloads from the backend
- Upload metadata remains after restarting the server

### UI Feedback

The application includes:

- Upload progress bar
- Upload spinner
- Disabled controls during upload
- Success toast
- Error toast
- Gallery skeleton loaders
- Empty gallery state
- Backend error state
- Backend connection indicator

## Technology Stack

### Frontend

- HTML5
- CSS3
- Plain JavaScript
- Drag and Drop API
- File API
- FileReader/Object URLs
- XMLHttpRequest upload progress

### Backend

- Python
- FastAPI
- Uvicorn
- Multipart upload handling

### Storage

- Local `uploads` directory
- SQLite metadata database

## Project Structure

```text
dropspace-file-upload/
│
├── app/
│   ├── __init__.py
│   ├── database.py
│   └── main.py
│
├── frontend/
│   ├── css/
│   │   └── styles.css
│   ├── js/
│   │   └── app.js
│   └── index.html
│
├── uploads/
│   └── .gitkeep
│
├── .gitignore
├── README.md
├── requirements.txt
└── run.py
```

Files created while running:

```text
dropspace.db
uploads/<generated-file-name>
```

These runtime files are ignored by Git.

## Backend Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Check backend status |
| GET | `/api/uploads` | List uploaded files |
| POST | `/api/uploads` | Validate and store a file |
| GET | `/api/uploads/{id}/download` | Download the original file |

FastAPI documentation:

```text
http://127.0.0.1:8000/docs
```

## Run in VS Code

### 1. Extract the ZIP

Extract the ZIP before opening it.

### 2. Open the Correct Folder

In VS Code:

1. Click **File**.
2. Click **Open Folder**.
3. Select `dropspace-file-upload`.
4. Click **Select Folder**.

The folder should immediately contain:

```text
app
frontend
uploads
requirements.txt
run.py
README.md
```

Confirm using:

```powershell
dir
```

### 3. Create a Virtual Environment

```powershell
py -m venv .venv
```

Or:

```powershell
python -m venv .venv
```

### 4. Activate It

```powershell
.\.venv\Scripts\Activate.ps1
```

If PowerShell blocks activation:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

The terminal should begin with:

```text
(.venv)
```

### 5. Install Requirements

```powershell
python -m pip install -r requirements.txt
```

### 6. Start the Project

```powershell
python run.py
```

Or:

```powershell
py run.py
```

### 7. Open the Website

```text
http://127.0.0.1:8000
```

Do not use Live Server. FastAPI serves the frontend, backend, uploaded files,
and API from port `8000`.

## Test the Complete Upload Flow

### Valid Image

1. Drag a JPG, PNG, or WebP image into the drop zone.
2. Confirm the image preview appears.
3. Confirm filename, type, and size are displayed.
4. Optionally enter a display name.
5. Click **Upload to backend**.
6. Show the progress bar increasing.
7. Show the success toast.
8. Show the image rendered in the gallery.
9. Click **Download file**.

### Valid PDF

1. Select a PDF under 5 MB.
2. Show the PDF document preview.
3. Upload it.
4. Show the PDF card in the gallery.
5. Click the download link.

### Invalid Type

Try selecting a file such as:

```text
example.exe
```

or:

```text
example.txt
```

The frontend will reject it with:

```text
Upload a JPG, PNG, WebP, or PDF file.
```

### Oversized File

Select an allowed file larger than 5 MB. The frontend blocks it before upload.

### Backend Validation Demonstration

Open:

```text
http://127.0.0.1:8000/docs
```

Expand:

```text
POST /api/uploads
```

Click **Try it out** and submit an unsupported or disguised file. The backend
will reject it even when the frontend is bypassed.

## Video Demonstration Order

Record this sequence:

1. Introduce DropSpace and the stack.
2. Show the styled drag-and-drop component.
3. Drag an unsupported file into the uploader.
4. Show the frontend type error.
5. Select a valid image.
6. Show the preview, filename, type, and size.
7. Enter an optional display name.
8. Click upload.
9. Show the real progress indicator.
10. Show the success toast.
11. Show the uploaded image rendered in the gallery.
12. Click the download link.
13. Upload a PDF and show its gallery card.
14. Open `/docs`.
15. Demonstrate backend rejection of invalid data.
16. Resize the page for desktop, tablet, and mobile.
17. Show the GitHub repository.

## Push to GitHub

### Create the Repository

Create a new public repository named:

```text
dropspace-file-upload
```

Do not initialize it with another README, `.gitignore`, or license.

### Push Commands

Run inside the project folder:

```powershell
git init
git add .
git commit -m "Build DropSpace file upload project"
git branch -M main
git remote add origin https://github.com/YOUR-GITHUB-USERNAME/dropspace-file-upload.git
git push -u origin main
```

Replace `YOUR-GITHUB-USERNAME` with the real GitHub username.

Submission URL:

```text
https://github.com/YOUR-GITHUB-USERNAME/dropspace-file-upload
```

## Future GitHub Updates

```powershell
git add .
git commit -m "Improve DropSpace upload experience"
git push
```

## LinkedIn Post

I completed my Week 4 full-stack development task at NeuroFive Solutions by
building DropSpace, a polished file and image upload experience connected to my
own FastAPI backend.

The interface supports drag-and-drop and a styled file picker, image and PDF
previews, frontend type and size validation, real upload-progress tracking,
loading and error feedback, local backend storage, SQLite metadata, an uploaded
files gallery, and download links.

The backend independently validates file size, MIME type, and actual file
signatures before saving uploads, so it does not trust frontend validation
alone.

GitHub: [ADD GITHUB LINK]

#FullStackDevelopment #FastAPI #Python #JavaScript #FileUpload
#DragAndDrop #BackendDevelopment #FrontendDevelopment #SQLite
#Internship #NeuroFiveSolutions

## Portal Submission

Submit:

```text
https://github.com/YOUR-GITHUB-USERNAME/dropspace-file-upload
```
