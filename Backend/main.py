import sqlite3
from contextlib import asynccontextmanager
import logging
from pathlib import Path

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from Backend.config import settings
from Backend.database import initialize_database
from Backend.routes import alerts, anomaly, auth, dashboard, events, ingestion, system
from Backend.auth import current_user, require_roles
from Backend.live import LiveConnections, router as live_router


logger = logging.getLogger(__name__)


def create_app(database_path: Path | str | None = None) -> FastAPI:
    if "*" in settings.cors_origins:
        raise ValueError("Authenticated deployments require explicit CORS origins, not a wildcard")
    @asynccontextmanager
    async def lifespan(application: FastAPI):
        initialize_database(application.state.database_path)
        yield

    application = FastAPI(
        title=settings.app_name,
        description=settings.app_description,
        version=settings.app_version,
        lifespan=lifespan,
    )
    application.state.database_path = (
        Path(database_path) if database_path is not None else settings.database_path
    )
    application.state.live_connections = LiveConnections()

    application.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @application.exception_handler(RequestValidationError)
    async def validation_error(request: Request, error: RequestValidationError):
        # Pydantic's default error input can contain a submitted password.
        return JSONResponse(status_code=422, content={"detail": [
            {"loc": list(item["loc"]), "msg": item["msg"], "type": item["type"]}
            for item in error.errors()
        ]})

    @application.middleware("http")
    async def private_api_responses(request: Request, call_next):
        response = await call_next(request)
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
            response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    @application.middleware("http")
    async def limit_request_body(request: Request, call_next):
        content_length = request.headers.get("content-length")
        if content_length is not None:
            try:
                request_size = int(content_length)
            except ValueError:
                return JSONResponse(
                    status_code=400,
                    content={"detail": "Invalid Content-Length header"},
                )
            if request_size < 0:
                return JSONResponse(
                    status_code=400,
                    content={"detail": "Invalid Content-Length header"},
                )
            if request_size > settings.max_request_body_bytes:
                return JSONResponse(
                    status_code=413,
                    content={"detail": "Request body is too large"},
                )
        return await call_next(request)

    @application.exception_handler(sqlite3.Error)
    async def handle_database_error(
        request: Request,
        error: sqlite3.Error,
    ) -> JSONResponse:
        logger.error(
            "Database operation failed for %s %s: %s",
            request.method,
            request.url.path,
            error,
        )
        return JSONResponse(
            status_code=500,
            content={"detail": "A database error occurred"},
        )

    application.include_router(system.router)
    application.include_router(auth.router)
    application.include_router(live_router)
    application.include_router(anomaly.router)
    application.include_router(events.router, dependencies=[Depends(current_user)])
    application.include_router(ingestion.router, dependencies=[Depends(require_roles("admin"))])
    application.include_router(alerts.router, dependencies=[Depends(current_user)])
    application.include_router(dashboard.router, dependencies=[Depends(current_user)])

    return application


app = create_app()
