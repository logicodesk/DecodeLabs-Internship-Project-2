"""
SmartCopy AI — FastAPI Application Entry Point
"""
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from db.client import prisma
from routers import generate, score, campaigns, brand_profiles, analytics, export_pdf, export_docx


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage Prisma client lifecycle."""
    await prisma.connect()
    yield
    await prisma.disconnect()


app = FastAPI(
    title="SmartCopy AI API",
    description="Backend API for SmartCopy AI — AI-powered marketing copy generation",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — allow Next.js frontend origin
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "https://*.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request, exc: RequestValidationError):
    """Return structured 422 errors with per-field detail."""
    errors = []
    for error in exc.errors():
        field = ".".join(str(loc) for loc in error["loc"] if loc != "body")
        errors.append({"field": field, "msg": error["msg"]})
    return JSONResponse(status_code=422, content={"detail": errors})


# Register routers
app.include_router(generate.router, tags=["Generate"])
app.include_router(score.router, tags=["Score"])
app.include_router(campaigns.router, tags=["Campaigns"])
app.include_router(brand_profiles.router, tags=["Brand Profiles"])
app.include_router(analytics.router, tags=["Analytics"])
app.include_router(export_pdf.router, tags=["Export"])
app.include_router(export_docx.router, tags=["Export"])


@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "ok"}
