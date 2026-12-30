"""Celery application — worker processes agent jobs (from Milestone 3 on)."""

from __future__ import annotations

from celery import Celery

from .config import settings

celery = Celery(
    "medigrowth",
    broker=settings.redis_url,
    backend=settings.redis_url,
    include=["app.tasks"],
)

celery.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    task_track_started=True,
    broker_connection_retry_on_startup=True,
)
