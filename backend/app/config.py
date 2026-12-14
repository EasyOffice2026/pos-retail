import os
from pathlib import Path

DATA_DIR = Path(os.getenv("DATA_DIR", str(Path(__file__).resolve().parent.parent / "data")))
DATA_DIR.mkdir(parents=True, exist_ok=True)

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{DATA_DIR / 'pos_retail.db'}")
SECRET_KEY = os.getenv("SECRET_KEY", "dev-pos-retail-secret-change-in-prod-32chars")
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = int(os.getenv("ACCESS_TOKEN_EXPIRE_HOURS", "24"))
DEMO_SEED = os.getenv("DEMO_SEED", "1").lower() in ("1", "true", "yes")
