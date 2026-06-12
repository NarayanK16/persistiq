"""
PersistIQ v2.1 — FastAPI Application Entry Point
"""

import os, logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from dotenv import load_dotenv

load_dotenv()
logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)s | %(message)s")
logger = logging.getLogger("persistiq")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("🚀 PersistIQ v2.1 starting — loading ML pipeline…")
    try:
        from ml.pipeline import get_pipeline
        pipeline = get_pipeline()
        logger.info(f"✅ ML ready · best model: {pipeline.best_model_name}")
    except Exception as e:
        logger.error(f"⚠️  ML failed to load: {e}")
    yield
    logger.info("🛑 Shutting down.")


app = FastAPI(
    title="PersistIQ API",
    description="AI-powered Early Warning System — Student Dropout Prevention",
    version="2.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# ── CORS ──────────────────────────────────────────────────────────────────────

ALLOWED_ORIGINS = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:5173,http://localhost:3000,https://persistiq.vercel.app",
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ───────────────────────────────────────────────────────────────────

from routers.predict       import router as predict_router
from routers.admin         import router as admin_router
from routers.analytics     import router as analytics_router
from routers.alerts        import router as alerts_router
from routers.ai_advisor    import router as ai_router
from routers.interventions import router as interventions_router
from routers.audit         import router as audit_router
from routers.advanced      import router as advanced_router
from routers.bulk          import router as bulk_router
from routers.students      import router as students_router
from routers.auth          import router as auth_router   # ← NEW

for r in (
    auth_router,       # ← NEW — first so /auth/* routes are registered early
    predict_router,
    admin_router,
    analytics_router,
    alerts_router,
    ai_router,
    interventions_router,
    audit_router,
    advanced_router,
    bulk_router,
    students_router,
):
    app.include_router(r)

# ── Health ────────────────────────────────────────────────────────────────────

@app.get("/", tags=["Health"])
async def root():
    return {"app": "PersistIQ", "version": "2.1.0", "status": "operational", "docs": "/docs"}


@app.get("/health", tags=["Health"])
async def health():
    try:
        from ml.pipeline import get_pipeline
        ml = "ready" if get_pipeline().is_trained else "not_trained"
    except Exception:
        ml = "error"
    return JSONResponse({
        "status":      "healthy",
        "ml_pipeline": ml,
        "supabase":    "connected" if os.getenv("SUPABASE_URL") else "not_configured",
        "version":     "2.1.0",
    })


@app.exception_handler(Exception)
async def global_error(request, exc):
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    return JSONResponse(status_code=500, content={"detail": "Internal server error."})


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=int(os.getenv("PORT", 8000)),
        reload=os.getenv("ENV", "production") == "development",
    )
