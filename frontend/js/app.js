(function () {
  "use strict";

  var MAX_FILE_SIZE = 5 * 1024 * 1024;
  var ALLOWED_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf"
  ];

  var selectedFile = null;
  var previewObjectUrl = null;
  var activeRequest = null;
  var elements = {};

  document.addEventListener("DOMContentLoaded", function () {
    elements = {
      backendStatus: document.getElementById("backendStatus"),
      dropZone: document.getElementById("dropZone"),
      fileInput: document.getElementById("fileInput"),
      dropPlaceholder: document.getElementById("dropPlaceholder"),
      selectedPreview: document.getElementById("selectedPreview"),
      previewVisual: document.getElementById("previewVisual"),
      selectedFileName: document.getElementById("selectedFileName"),
      selectedFileMeta: document.getElementById("selectedFileMeta"),
      removeFileButton: document.getElementById("removeFileButton"),
      fileError: document.getElementById("fileError"),
      displayName: document.getElementById("displayName"),
      displayNameError: document.getElementById("displayNameError"),
      progressPanel: document.getElementById("progressPanel"),
      progressTitle: document.getElementById("progressTitle"),
      progressDetail: document.getElementById("progressDetail"),
      progressPercent: document.getElementById("progressPercent"),
      progressBar: document.getElementById("progressBar"),
      uploadButton: document.getElementById("uploadButton"),
      uploadButtonText: document.getElementById("uploadButtonText"),
      uploadSpinner: document.getElementById("uploadSpinner"),
      refreshButton: document.getElementById("refreshButton"),
      galleryState: document.getElementById("galleryState"),
      galleryGrid: document.getElementById("galleryGrid"),
      toastContainer: document.getElementById("toastContainer")
    };

    bindEvents();
    checkBackend();
    loadGallery();
  });

  function bindEvents() {
    elements.fileInput.addEventListener("change", function () {
      handleFiles(elements.fileInput.files);
    });

    ["dragenter", "dragover"].forEach(function (eventName) {
      elements.dropZone.addEventListener(eventName, function (event) {
        event.preventDefault();
        event.stopPropagation();
        elements.dropZone.classList.add("is-dragging");
      });
    });

    ["dragleave", "drop"].forEach(function (eventName) {
      elements.dropZone.addEventListener(eventName, function (event) {
        event.preventDefault();
        event.stopPropagation();
        elements.dropZone.classList.remove("is-dragging");
      });
    });

    elements.dropZone.addEventListener("drop", function (event) {
      handleFiles(event.dataTransfer.files);
    });

    elements.removeFileButton.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      clearSelectedFile();
    });

    elements.uploadButton.addEventListener("click", uploadSelectedFile);
    elements.refreshButton.addEventListener("click", loadGallery);

    elements.displayName.addEventListener("input", function () {
      clearDisplayNameError();
    });
  }

  async function checkBackend() {
    try {
      var response = await fetch("/api/health", {
        headers: {
          Accept: "application/json"
        },
        cache: "no-store"
      });

      if (!response.ok) {
        throw new Error("Backend check failed.");
      }

      elements.backendStatus.className = "backend-status is-online";
      elements.backendStatus.innerHTML =
        '<span class="status-dot"></span>Backend connected';
    } catch (error) {
      elements.backendStatus.className = "backend-status is-offline";
      elements.backendStatus.innerHTML =
        '<span class="status-dot"></span>Backend unavailable';
    }
  }

  function handleFiles(fileList) {
    if (!fileList || fileList.length === 0) {
      return;
    }

    var file = fileList[0];
    var validationMessage = validateFile(file);

    if (validationMessage) {
      clearSelectedFile();
      setFileError(validationMessage);
      showToast(validationMessage, "error");
      return;
    }

    selectedFile = file;
    clearFileError();
    renderSelectedFile(file);
    updateUploadButton();
  }

  function validateFile(file) {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return "Upload a JPG, PNG, WebP, or PDF file.";
    }

    if (file.size === 0) {
      return "The selected file is empty.";
    }

    if (file.size > MAX_FILE_SIZE) {
      return "The selected file is larger than 5 MB.";
    }

    if (file.name.length > 180) {
      return "Rename the file to 180 characters or fewer.";
    }

    return "";
  }

  function renderSelectedFile(file) {
    revokePreviewUrl();

    elements.dropPlaceholder.classList.add("hidden");
    elements.selectedPreview.classList.remove("hidden");
    elements.selectedFileName.textContent = file.name;
    elements.selectedFileMeta.textContent =
      readableType(file.type) + " · " + formatFileSize(file.size);

    if (file.type.startsWith("image/")) {
      previewObjectUrl = URL.createObjectURL(file);
      elements.previewVisual.innerHTML =
        '<img src="' +
        escapeAttribute(previewObjectUrl) +
        '" alt="Selected image preview" />';
    } else {
      elements.previewVisual.innerHTML = [
        '<div class="pdf-preview">',
        "  <strong>PDF</strong>",
        "  <span>Document preview</span>",
        "</div>"
      ].join("");
    }
  }

  function clearSelectedFile() {
    if (activeRequest) {
      return;
    }

    selectedFile = null;
    elements.fileInput.value = "";
    revokePreviewUrl();
    elements.previewVisual.innerHTML = "";
    elements.selectedFileName.textContent = "";
    elements.selectedFileMeta.textContent = "";
    elements.dropPlaceholder.classList.remove("hidden");
    elements.selectedPreview.classList.add("hidden");
    resetProgress();
    clearFileError();
    updateUploadButton();
  }

  function revokePreviewUrl() {
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = null;
    }
  }

  function updateUploadButton() {
    elements.uploadButton.disabled = !selectedFile || Boolean(activeRequest);
    elements.uploadButtonText.textContent = selectedFile
      ? "Upload to backend"
      : "Select a file first";
  }

  function validateDisplayName() {
    var value = elements.displayName.value.trim();

    if (value.length > 100) {
      elements.displayName.classList.add("is-invalid");
      elements.displayNameError.textContent =
        "Display name must be 100 characters or fewer.";
      return false;
    }

    clearDisplayNameError();
    return true;
  }

  function clearDisplayNameError() {
    elements.displayName.classList.remove("is-invalid");
    elements.displayNameError.textContent = "";
  }

  function uploadSelectedFile() {
    if (!selectedFile) {
      setFileError("Choose a file before uploading.");
      return;
    }

    var validationMessage = validateFile(selectedFile);
    if (validationMessage) {
      setFileError(validationMessage);
      return;
    }

    if (!validateDisplayName()) {
      elements.displayName.focus();
      return;
    }

    var formData = new FormData();
    formData.append("display_name", elements.displayName.value.trim());
    formData.append("file", selectedFile);

    var request = new XMLHttpRequest();
    activeRequest = request;
    setUploading(true);
    showProgress(0, "Starting upload...");

    request.upload.addEventListener("progress", function (event) {
      if (!event.lengthComputable) {
        elements.progressDetail.textContent = "Uploading file...";
        return;
      }

      var percent = Math.min(
        99,
        Math.round((event.loaded / event.total) * 100)
      );

      showProgress(
        percent,
        formatFileSize(event.loaded) +
          " of " +
          formatFileSize(event.total)
      );
    });

    request.addEventListener("load", function () {
      var payload = parseJson(request.responseText);

      if (request.status >= 200 && request.status < 300) {
        showProgress(100, "Stored successfully");
        elements.progressTitle.textContent = "Upload complete";
        showToast(
          payload && payload.message
            ? payload.message
            : "File uploaded successfully.",
          "success"
        );

        window.setTimeout(function () {
          elements.displayName.value = "";
          clearSelectedFile();
          loadGallery();
          document.getElementById("gallery").scrollIntoView({
            behavior: "smooth"
          });
        }, 650);
      } else {
        var message = extractErrorMessage(payload, request.status);
        applyServerErrors(payload);
        showToast(message, "error");
        elements.progressTitle.textContent = "Upload failed";
        elements.progressDetail.textContent = message;
      }
    });

    request.addEventListener("error", function () {
      var message =
        "Could not reach the backend. Confirm that python run.py is running.";
      showToast(message, "error");
      elements.progressTitle.textContent = "Upload failed";
      elements.progressDetail.textContent = message;
    });

    request.addEventListener("abort", function () {
      showToast("The upload was cancelled.", "error");
      resetProgress();
    });

    request.addEventListener("loadend", function () {
      activeRequest = null;
      setUploading(false);
    });

    request.open("POST", "/api/uploads");
    request.setRequestHeader("Accept", "application/json");
    request.send(formData);
  }

  function setUploading(uploading) {
    elements.fileInput.disabled = uploading;
    elements.displayName.disabled = uploading;
    elements.uploadButton.disabled = uploading || !selectedFile;
    elements.uploadSpinner.classList.toggle("hidden", !uploading);
    elements.uploadButtonText.textContent = uploading
      ? "Uploading..."
      : selectedFile
        ? "Upload to backend"
        : "Select a file first";
  }

  function showProgress(percent, detail) {
    elements.progressPanel.classList.remove("hidden");
    elements.progressPercent.textContent = percent + "%";
    elements.progressBar.style.width = percent + "%";
    elements.progressDetail.textContent = detail;
  }

  function resetProgress() {
    elements.progressPanel.classList.add("hidden");
    elements.progressTitle.textContent = "Uploading file...";
    elements.progressDetail.textContent = "Preparing request";
    elements.progressPercent.textContent = "0%";
    elements.progressBar.style.width = "0%";
  }

  async function loadGallery() {
    renderGalleryLoading();

    try {
      var results = await Promise.all([
        fetch("/api/uploads", {
          headers: {
            Accept: "application/json"
          },
          cache: "no-store"
        }),
        new Promise(function (resolve) {
          setTimeout(resolve, 550);
        })
      ]);

      var response = results[0];

      if (!response.ok) {
        throw new Error(
          "The backend returned HTTP status " + response.status + "."
        );
      }

      var uploads = await response.json();
      renderGallery(uploads);
      checkBackend();
    } catch (error) {
      renderGalleryError(error.message);
    }
  }

  function renderGalleryLoading() {
    elements.galleryState.innerHTML = "";
    elements.galleryGrid.innerHTML = "";
    elements.galleryState.innerHTML = [
      '<div class="loading-grid" aria-label="Loading uploaded files">',
      createSkeletonCard(),
      createSkeletonCard(),
      createSkeletonCard(),
      "</div>"
    ].join("");
  }

  function createSkeletonCard() {
    return [
      '<article class="skeleton-card" aria-hidden="true">',
      '  <div class="skeleton skeleton-image"></div>',
      '  <div class="skeleton-content">',
      '    <div class="skeleton skeleton-line skeleton-line-medium"></div>',
      '    <div class="skeleton skeleton-line skeleton-line-large"></div>',
      '    <div class="skeleton skeleton-line skeleton-line-medium"></div>',
      '    <div class="skeleton skeleton-button"></div>',
      "  </div>",
      "</article>"
    ].join("");
  }

  function renderGallery(uploads) {
    elements.galleryState.innerHTML = "";

    if (!Array.isArray(uploads) || uploads.length === 0) {
      elements.galleryGrid.innerHTML = "";
      elements.galleryState.innerHTML = [
        '<section class="state-panel">',
        "  <div>",
        '    <div class="state-icon" aria-hidden="true">↑</div>',
        "    <h3>No uploaded files yet</h3>",
        "    <p>Select a valid image or PDF above to create the first stored file.</p>",
        "  </div>",
        "</section>"
      ].join("");
      return;
    }

    elements.galleryGrid.innerHTML = uploads
      .map(createFileCard)
      .join("");
  }

  function createFileCard(upload) {
    var preview =
      upload.kind === "image"
        ? '<img src="' +
          escapeAttribute(upload.preview_url) +
          '" alt="' +
          escapeAttribute(upload.display_name) +
          '" loading="lazy" />'
        : [
            '<div class="pdf-card-preview">',
            "  <strong>PDF</strong>",
            "  <span>Stored document</span>",
            "</div>"
          ].join("");

    return [
      '<article class="file-card">',
      '  <div class="file-card-preview">' + preview + "</div>",
      '  <div class="file-card-content">',
      '    <span class="file-type">' +
        escapeHtml(readableType(upload.media_type)) +
        "</span>",
      '    <h3 title="' +
        escapeAttribute(upload.display_name) +
        '">' +
        escapeHtml(upload.display_name) +
        "</h3>",
      '    <p class="original-name" title="' +
        escapeAttribute(upload.original_name) +
        '">' +
        escapeHtml(upload.original_name) +
        "</p>",
      '    <div class="file-meta">',
      "      <span>" + escapeHtml(formatFileSize(upload.size_bytes)) + "</span>",
      "      <span>" + escapeHtml(formatDate(upload.created_at)) + "</span>",
      "    </div>",
      '    <a class="download-link" href="' +
        escapeAttribute(upload.download_url) +
        '">Download file</a>',
      "  </div>",
      "</article>"
    ].join("");
  }

  function renderGalleryError(message) {
    elements.galleryGrid.innerHTML = "";
    elements.galleryState.innerHTML = [
      '<section class="state-panel">',
      "  <div>",
      '    <div class="state-icon" aria-hidden="true">!</div>',
      "    <h3>Uploaded files could not be loaded</h3>",
      "    <p>" + escapeHtml(message) + "</p>",
      "  </div>",
      "</section>"
    ].join("");
  }

  function applyServerErrors(payload) {
    if (
      !payload ||
      !payload.detail ||
      typeof payload.detail !== "object" ||
      !payload.detail.field_errors
    ) {
      return;
    }

    var fieldErrors = payload.detail.field_errors;

    if (fieldErrors.file) {
      setFileError(fieldErrors.file.join(" "));
    }

    if (fieldErrors.display_name) {
      elements.displayName.classList.add("is-invalid");
      elements.displayNameError.textContent =
        fieldErrors.display_name.join(" ");
    }
  }

  function extractErrorMessage(payload, statusCode) {
    if (!payload) {
      return "Upload failed with HTTP status " + statusCode + ".";
    }

    if (typeof payload.detail === "string") {
      return payload.detail;
    }

    if (
      payload.detail &&
      typeof payload.detail.message === "string"
    ) {
      return payload.detail.message;
    }

    return "Upload failed with HTTP status " + statusCode + ".";
  }

  function parseJson(value) {
    if (!value) {
      return null;
    }

    try {
      return JSON.parse(value);
    } catch (error) {
      return null;
    }
  }

  function setFileError(message) {
    elements.dropZone.classList.add("is-invalid");
    elements.fileError.textContent = message;
  }

  function clearFileError() {
    elements.dropZone.classList.remove("is-invalid");
    elements.fileError.textContent = "";
  }

  function showToast(message, type) {
    var toast = document.createElement("div");
    toast.className =
      "toast " + (type === "success" ? "is-success" : "is-error");

    toast.innerHTML = [
      '<span class="toast-icon">' +
        (type === "success" ? "✓" : "!") +
        "</span>",
      "<div>",
      "  <strong>" +
        (type === "success" ? "Upload successful" : "Upload problem") +
        "</strong>",
      "  <p>" + escapeHtml(message) + "</p>",
      "</div>"
    ].join("");

    elements.toastContainer.appendChild(toast);

    window.setTimeout(function () {
      toast.remove();
    }, 5000);
  }

  function readableType(mediaType) {
    var labels = {
      "image/jpeg": "JPG image",
      "image/png": "PNG image",
      "image/webp": "WebP image",
      "application/pdf": "PDF document"
    };

    return labels[mediaType] || mediaType;
  }

  function formatFileSize(bytes) {
    var size = Number(bytes);

    if (size < 1024) {
      return size + " bytes";
    }

    if (size < 1024 * 1024) {
      return (size / 1024).toFixed(1) + " KB";
    }

    return (size / (1024 * 1024)).toFixed(2) + " MB";
  }

  function formatDate(value) {
    var date = new Date(value);
    return new Intl.DateTimeFormat("en", {
      day: "numeric",
      month: "short",
      year: "numeric"
    }).format(date);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function escapeAttribute(value) {
    return escapeHtml(value);
  }
})();
