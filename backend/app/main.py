from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.config import DEMO_SEED
from app.database import Base, SessionLocal, engine
from app.routers import (
    auth_routes,
    catalog_routes,
    customer_routes,
    inventory_routes,
    pos_routes,
    purchasing_routes,
    report_routes,
)
from app.seed import bootstrap_admin_from_env, seed_demo_data


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if DEMO_SEED:
            seed_demo_data(db)
        else:
            bootstrap_admin_from_env(db)
    finally:
        db.close()
    yield


app = FastAPI(title="POS Retail — Garage & Spare Parts", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok"}


app.include_router(auth_routes.router)
app.include_router(catalog_routes.router)
app.include_router(customer_routes.router)
app.include_router(pos_routes.router)
app.include_router(purchasing_routes.router)
app.include_router(inventory_routes.router)
app.include_router(report_routes.router)

STATIC_DIR = Path(__file__).resolve().parent.parent / "static_frontend"
if STATIC_DIR.is_dir():
    assets_dir = STATIC_DIR / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    static_root = STATIC_DIR.resolve()

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")
        if full_path:
            candidate = (static_root / full_path).resolve()
            if candidate.is_relative_to(static_root) and candidate.is_file():
                return FileResponse(str(candidate))
        return FileResponse(str(static_root / "index.html"))
