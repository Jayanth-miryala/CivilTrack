"""
Safe Image Upload Helper for CivicTrack (FastAPI)

Keeps upload security logic in one small, easy-to-read place:
  1. Checks allowed file extensions (png, jpg, jpeg, webp).
  2. Checks file size does not exceed 5 MB (Config.MAX_CONTENT_LENGTH).
  3. Generates a random UUID filename instead of trusting the user's filename.
  4. Saves the file inside backend/uploads/ and returns only the filename.
"""

import os
import uuid
from datetime import datetime
from fastapi import HTTPException, UploadFile, status

from config import Config


def is_allowed_file(filename: str) -> bool:
    """Return True if the filename has an allowed image extension."""
    if not filename or "." not in filename:
        return False
    ext = filename.rsplit(".", 1)[1].lower()
    return ext in Config.ALLOWED_EXTENSIONS


def save_uploaded_image(upload_file: UploadFile, prefix: str = "complaint") -> str:
    """
    Validate and save a FastAPI `UploadFile` to disk.
    Uses `upload_file.file.read()` because our routes are synchronous `def`.
    """
    filename = upload_file.filename or ""
    if not is_allowed_file(filename):
        allowed = ", ".join(sorted(Config.ALLOWED_EXTENSIONS))
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid file type. Allowed formats: {allowed}",
        )

    # Read bytes and enforce the 5 MB size limit
    contents = upload_file.file.read()
    if len(contents) > Config.MAX_CONTENT_LENGTH:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Uploaded file exceeds maximum limit of 5MB",
        )

    ext = filename.rsplit(".", 1)[1].lower()
    unique_name = f"{prefix}_{uuid.uuid4().hex[:12]}_{int(datetime.now().timestamp())}.{ext}"
    target_path = os.path.join(Config.UPLOAD_FOLDER, unique_name)

    with open(target_path, "wb") as output_file:
        output_file.write(contents)

    return unique_name
