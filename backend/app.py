"""
CivicTrack FastAPI Application Entry Point
Registers APIRouter modules, sets up CORS for the React frontend, and formats errors as JSON.
Run locally with:
    uvicorn app:app --host 127.0.0.1 --port 5000 --reload
Interactive Swagger docs are automatically available at:
    http://localhost:5000/docs
"""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
import uvicorn

from config import Config
from schemas import HealthResponse

# Import feature routers (replaces Flask Blueprints)
from routes.auth import router as auth_router
from routes.complaints import router as complaints_router
from routes.workflow import router as workflow_router
from routes.duplicates import router as duplicates_router
from routes.feedback import router as feedback_router
from routes.departments import router as departments_router
from routes.admin import router as admin_router
from routes.dashboards import router as dashboards_router


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    app = FastAPI(
        title="CivicTrack REST API",
        description="Smart Civic Issue Reporting and Resolution System (FastAPI + MySQL)",
        version="2.0.0",
    )

    # Enable Cross-Origin Resource Sharing (CORS) for the React Vite frontend
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Register routers under the exact same /api prefixes used by the React frontend
    app.include_router(auth_router, prefix="/api/auth", tags=["Authentication"])
    app.include_router(complaints_router, prefix="/api/complaints", tags=["Complaints"])
    app.include_router(workflow_router, prefix="/api/complaints", tags=["Workflow"])
    app.include_router(duplicates_router, prefix="/api/duplicates", tags=["Duplicates"])
    app.include_router(feedback_router, prefix="/api/complaints", tags=["Feedback"])
    app.include_router(departments_router, prefix="/api/departments", tags=["Departments"])
    app.include_router(admin_router, prefix="/api/admin", tags=["Admin"])
    app.include_router(dashboards_router, prefix="/api/dashboard", tags=["Dashboards"])

    # Health check endpoints
    # `response_model=HealthResponse` validates and documents the exact JSON output shape.
    @app.get("/", response_model=HealthResponse, tags=["Health"])
    @app.get("/api/health", response_model=HealthResponse, tags=["Health"])
    def health_check():
        return {
            "status": "healthy",
            "service": "CivicTrack REST API",
            "version": "2.0.0",
            "description": "Smart Civic Issue Reporting and Resolution System",
        }

    # Global exception handlers keep the exact {"success": False, "error": "..."} shape
    # that the React frontend already expects from the original Flask API.
    @app.exception_handler(StarletteHTTPException)
    def http_exception_handler(request: Request, exc: StarletteHTTPException):
        message = str(exc.detail) if exc.detail else "Request failed."
        if exc.status_code == 404 and message == "Not Found":
            message = "Requested resource not found"
        elif exc.status_code == 405 and message == "Method Not Allowed":
            message = "HTTP method not allowed"
        return JSONResponse(
            status_code=exc.status_code,
            content={"success": False, "error": message},
        )

    @app.exception_handler(RequestValidationError)
    def validation_exception_handler(request: Request, exc: RequestValidationError):
        errors = exc.errors()
        first_message = "Invalid request data."
        if errors:
            field_path = ".".join(str(part) for part in errors[0].get("loc", [])[1:])
            reason = errors[0].get("msg", "Invalid value")
            first_message = f"{field_path}: {reason}" if field_path else reason
        return JSONResponse(
            status_code=400,
            content={"success": False, "error": first_message},
        )

    @app.exception_handler(Exception)
    def internal_exception_handler(request: Request, exc: Exception):
        return JSONResponse(
            status_code=500,
            content={"success": False, "error": "Internal server error occurred. Please try again."},
        )

    return app


app = create_app()

if __name__ == "__main__":
    print(f"-> Starting CivicTrack FastAPI Backend on http://localhost:{Config.PORT}")
    print(f"-> Swagger Docs available at http://localhost:{Config.PORT}/docs")
    uvicorn.run("app:app", host="0.0.0.0", port=Config.PORT, reload=Config.DEBUG)
