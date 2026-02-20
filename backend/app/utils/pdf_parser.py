from PyPDF2 import PdfReader
from pathlib import Path
from typing import Optional


def extract_text_from_pdf(file_path: str) -> Optional[str]:
    """
    Extract text content from PDF file.

    Args:
        file_path: Path to the PDF file

    Returns:
        Extracted text content or None if extraction fails
    """
    try:
        reader = PdfReader(file_path)

        # Extract text from all pages
        text_content = []
        for page in reader.pages:
            text = page.extract_text()
            if text:
                text_content.append(text)

        # Join all pages with newlines
        full_text = "\n\n".join(text_content)

        # Clean up extra whitespace
        full_text = " ".join(full_text.split())

        return full_text if full_text else None

    except Exception as e:
        print(f"Error extracting text from PDF {file_path}: {str(e)}")
        return None


def validate_pdf(file_path: str) -> bool:
    """
    Validate that the file is a readable PDF.

    Args:
        file_path: Path to the PDF file

    Returns:
        True if valid PDF, False otherwise
    """
    try:
        path = Path(file_path)
        if not path.exists():
            return False

        reader = PdfReader(file_path)
        # Check if we can read at least one page
        if len(reader.pages) > 0:
            return True
        return False

    except Exception:
        return False
