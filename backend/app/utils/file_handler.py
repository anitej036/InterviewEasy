import uuid
import os
from pathlib import Path

import aiofiles
from fastapi import UploadFile, HTTPException

from app.config import get_settings

settings = get_settings()

ALLOWED_MIME_TYPES = {"application/pdf"}
MAX_FILE_SIZE_MB = 10


async def save_resume(file: UploadFile, candidate_id: str) -> str:
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")

    upload_dir = Path(settings.upload_dir) / candidate_id
    upload_dir.mkdir(parents=True, exist_ok=True)

    filename = f"{uuid.uuid4()}.pdf"
    file_path = upload_dir / filename

    content = await file.read()
    if len(content) > MAX_FILE_SIZE_MB * 1024 * 1024:
        raise HTTPException(status_code=400, detail=f"File exceeds {MAX_FILE_SIZE_MB}MB limit")

    async with aiofiles.open(file_path, "wb") as f:
        await f.write(content)

    return str(file_path)


def delete_resume(file_path: str) -> None:
    try:
        os.remove(file_path)
    except FileNotFoundError:
        pass


async def save_upload_file(file: UploadFile, candidate_id: uuid.UUID) -> tuple[str, str]:
    """
    Save uploaded file to disk.

    Args:
        file: FastAPI UploadFile object
        candidate_id: UUID of the candidate

    Returns:
        Tuple of (file_path, file_name)
    """
    # Validate file type
    if not file.content_type or not file.content_type.startswith("application/pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")

    # Create upload directory if it doesn't exist
    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)

    # Create candidate-specific subdirectory
    candidate_dir = upload_dir / str(candidate_id)
    candidate_dir.mkdir(exist_ok=True)

    # Generate unique filename
    file_extension = Path(file.filename).suffix
    unique_filename = f"{uuid.uuid4()}{file_extension}"
    file_path = candidate_dir / unique_filename

    # Save file asynchronously
    try:
        async with aiofiles.open(file_path, 'wb') as f:
            content = await file.read()
            await f.write(content)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save file: {str(e)}")

    return str(file_path), file.filename


async def delete_file(file_path: str) -> None:
    """
    Delete a file from disk.

    Args:
        file_path: Path to the file to delete
    """
    try:
        path = Path(file_path)
        if path.exists():
            path.unlink()
    except Exception as e:
        # Log error but don't raise exception
        print(f"Failed to delete file {file_path}: {str(e)}")


def get_file_size(file_path: str) -> int:
    """
    Get file size in bytes.

    Args:
        file_path: Path to the file

    Returns:
        File size in bytes
    """
    return Path(file_path).stat().st_size
