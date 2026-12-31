"""FastAPI application entrypoint."""

from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware

from .api import api_router
from .config import settings
from .security import CSRF_COOKIE, ensure_csrf_cookie

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("medigrowth")


def create_app() -> FastAPI:
    app = FastAPI(title=settings.app_name, version="0.1.0")
    app.state.settings = settings

    app.add_middleware(
        SessionMiddleware,
        secret_key=settings.session_secret,
        session_cookie="mg_session",
        max_age=settings.session_max_age,
        same_site=settings.cookie_same_site,
        https_only=settings.cookie_secure,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def ensure_csrf(request: Request, call_next):
        """Guarantee a readable CSRF cookie exists on every API response.

        Skipped when the endpoint already set one (e.g. /api/auth/csrf or a
        session rotation) so the response never carries two different tokens.
        """
        response = await call_next(request)
        if request.url.path.startswith("/api/") and CSRF_COOKIE not in request.cookies:
            already_set = any(
                "csrf_token=" in v for v in response.headers.getlist("set-cookie")
            )
            if not already_set:
                ensure_csrf_cookie(request, response)
        return response

    app.include_router(api_router)

    @app.exception_handler(Exception)
    async def unhandled(request: Request, exc: Exception):
        logger.exception("unhandled error on %s %s", request.method, request.url.path)
        from fastapi.responses import JSONResponse

        return JSONResponse(status_code=500, content={"detail": "Internal server error"})

    return app


app = create_app()
