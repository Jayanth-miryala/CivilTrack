"""
Config file for CivicTrack Backend
Loads environment variables from .env using python-dotenv.
Beginner-friendly: Access settings using Config class properties.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

# Base directory for the backend folder
BASE_DIR = Path(__file__).resolve().parent

# Load .env file from the backend directory
load_dotenv(BASE_DIR / ".env")

class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "default-dev-secret-key-change-in-prod")
    PORT = int(os.getenv("PORT", 5000))
    # Support APP_ENV (preferred) while still reading legacy FLASK_ENV if present
    DEBUG = os.getenv("APP_ENV", os.getenv("FLASK_ENV", "development")) == "development"

    # JWT (JSON Web Token) Authentication Settings
    JWT_ALGORITHM = "HS256"
    JWT_EXPIRE_HOURS = 24 * 7  # 7 days

    # MySQL Database Settings
    DB_HOST = os.getenv("DB_HOST", "localhost")
    DB_PORT = int(os.getenv("DB_PORT", 3306))
    DB_USER = os.getenv("DB_USER", "root")
    DB_PASSWORD = os.getenv("DB_PASSWORD", "")
    DB_NAME = os.getenv("DB_NAME", "civictrack_db")

    # Uploads Settings
    UPLOAD_FOLDER = os.path.join(BASE_DIR, os.getenv("UPLOAD_FOLDER", "uploads"))
    MAX_CONTENT_LENGTH = int(os.getenv("MAX_CONTENT_LENGTH", 5 * 1024 * 1024))  # 5 MB max
    ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "webp"}

# Ensure uploads directory exists on disk
os.makedirs(Config.UPLOAD_FOLDER, exist_ok=True)
