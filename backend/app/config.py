import os
import secrets
from pathlib import Path

DATA_DIR = Path(os.getenv("DATA_DIR", str(Path(__file__).resolve().parent.parent / "data")))
DATA_DIR.mkdir(parents=True, exist_ok=True)


def _load_or_create_secret_key() -> str:
    env_key = os.getenv("SECRET_KEY", "").strip()
    if env_key:
        return env_key
    key_file = DATA_DIR / ".secret_key"
    if key_file.is_file():
        stored = key_file.read_text(encoding="utf-8").strip()
        if len(stored) >= 32:
            return stored
    generated = secrets.token_hex(32)
    key_file.write_text(generated, encoding="utf-8")
    try:
        os.chmod(key_file, 0o600)
    except OSError:
        pass
    return generated


DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{DATA_DIR / 'pos_retail.db'}")
SECRET_KEY = _load_or_create_secret_key()
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = int(os.getenv("ACCESS_TOKEN_EXPIRE_HOURS", "24"))
DEMO_SEED = os.getenv("DEMO_SEED", "0").lower() in ("1", "true", "yes")
# Shows the "Quick Demo Login" buttons and answers /api/auth/demo-accounts. Off by default:
# turn it on only on a demo system, never on a garage's real system.
DEMO_MODE = os.getenv("DEMO_MODE", "0").lower() in ("1", "true", "yes")
