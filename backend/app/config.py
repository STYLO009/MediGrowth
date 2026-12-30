"""Application configuration.

Secrets come from environment variables or a local `.env` file (never
committed — only `.env.example` is). Values already present in the
process environment always win.
"""

from __future__ import annotations

from pathlib import Path

from dotenv import load_dotenv
from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/app/config.py -> parents[0]=app, [1]=backend, [2]=repo root
_ROOT = Path(__file__).resolve().parents[2]

# Explicit env vars win; then backend/.env; then the repo-root .env.
load_dotenv(Path(__file__).resolve().parents[1] / ".env")
load_dotenv(_ROOT / ".env")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=str(_ROOT / ".env"), extra="ignore")

    app_name: str = "MediGrowth AI"
    environment: str = "development"

    # Database. The app always connects as the restricted `mg_app` role;
    # migrations/seeds connect as `mg_owner` (table owner, BYPASSRLS).
    database_url: str = "postgresql+psycopg2://mg_app:mg_app_secret@localhost:5432/medigrowth"
    migrate_database_url: str = "postgresql+psycopg2://mg_owner:mg_owner_secret@localhost:5432/medigrowth"

    redis_url: str = "redis://localhost:6379/0"
    qdrant_url: str = "http://localhost:6333"

    # Ollama — model names are environment-driven. Default is a small
    # instruct model that fits a laptop, plus bge-m3 for embeddings.
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "qwen2.5:1.5b-instruct"
    embedding_model: str = "bge-m3"

    # Sessions / CSRF
    session_secret: str = "dev-secret-change-me"
    session_max_age: int = 60 * 60 * 24 * 14  # 14 days
    cookie_secure: bool = False  # set true behind HTTPS in production
    cookie_same_site: str = "lax"

    cors_origins: str = "http://localhost:3000"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
