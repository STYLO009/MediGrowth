"""Celery tasks.

Milestone 1 ships the worker container and app wiring only; agent jobs
(goal pipeline, publishing, follow-ups) are registered here from
Milestone 3 onwards.
"""

from __future__ import annotations

from .celery_app import celery


@celery.task(name="medigrowth.ping")
def ping() -> str:
    """Smoke-task used to verify the worker is connected to Redis."""
    return "pong"
