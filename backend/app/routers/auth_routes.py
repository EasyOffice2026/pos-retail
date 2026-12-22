import os
import re
import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app import app_settings, config
from app.auth import create_access_token, get_current_user, hash_password, require_roles, verify_password
from app.database import get_db
from app.models import Branch, User
from app.seed import DEMO_ACCOUNTS

router = APIRouter(prefix="/api", tags=["auth-users-branches"])

_PIN_WINDOW_SECS = 300
_PIN_MAX_FAILURES = 5
_pin_failures: dict[str, deque[float]] = defaultdict(deque)


def _client_key(request: Request) -> str:
    if os.getenv("FLY_APP_NAME"):
        fly_ip = request.headers.get("fly-client-ip", "").strip()
        if fly_ip:
            return fly_ip
    return request.client.host if request.client else "unknown"


def _check_pin_rate_limit(key: str) -> None:
    now = time.monotonic()
    q = _pin_failures[key]
    while q and now - q[0] > _PIN_WINDOW_SECS:
        q.popleft()
    if len(q) >= _PIN_MAX_FAILURES:
        raise HTTPException(status_code=429, detail="Too many failed PIN attempts. Try again in 5 minutes.")


def _record_pin_failure(key: str) -> None:
    _pin_failures[key].append(time.monotonic())


def _clear_pin_failures(key: str) -> None:
    _pin_failures.pop(key, None)


class LoginRequest(BaseModel):
    username: str
    password: str


class PinLoginRequest(BaseModel):
    pin_code: str


class UserCreate(BaseModel):
    username: str
    full_name: str
    role: str = "cashier"
    branch_id: int | None = None
    pin_code: str | None = None
    password: str


class UserUpdate(BaseModel):
    full_name: str | None = None
    role: str | None = None
    branch_id: int | None = None
    pin_code: str | None = None
    password: str | None = None
    is_active: bool | None = None


class SettingsUpdate(BaseModel):
    allow_sell_beyond_stock: bool | None = None


class BranchCreate(BaseModel):
    code: str
    name_en: str
    name_ar: str
    phone: str = ""
    address: str = ""


class BranchUpdate(BaseModel):
    name_en: str | None = None
    name_ar: str | None = None
    phone: str | None = None
    address: str | None = None
    is_active: bool | None = None


def _serialize_user(u: User) -> dict:
    return {
        "id": u.id,
        "username": u.username,
        "full_name": u.full_name,
        "role": u.role,
        "branch_id": u.branch_id,
        "branch_name_en": u.branch.name_en if u.branch else None,
        "branch_name_ar": u.branch.name_ar if u.branch else None,
        "has_pin": bool(u.pin_code),
        "is_active": u.is_active,
    }


def _clean_pin(db: Session, pin: str, user_id: int | None = None) -> str:
    """PIN login looks a user up by PIN alone, so a PIN must be digits only and used by one user only."""
    pin = pin.strip()
    if not re.fullmatch(r"[0-9]{4,8}", pin):
        raise HTTPException(status_code=400, detail="PIN must be 4 to 8 digits / رمز الكاشير يجب أن يكون من 4 إلى 8 أرقام")
    q = db.query(User).filter(User.pin_code == pin)
    if user_id is not None:
        q = q.filter(User.id != user_id)
    if q.first():
        raise HTTPException(status_code=400, detail="This PIN is already used by another user / هذا الرمز مستخدم لمستخدم آخر")
    return pin


def _serialize_branch(b: Branch) -> dict:
    return {
        "id": b.id,
        "code": b.code,
        "name_en": b.name_en,
        "name_ar": b.name_ar,
        "phone": b.phone,
        "address": b.address,
        "is_active": b.is_active,
    }


@router.post("/auth/login")
def login(body: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == body.username.strip()).first()
    if not user or not user.is_active or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    return {"access_token": create_access_token(user), "token_type": "bearer", "user": _serialize_user(user)}


@router.post("/auth/pin-login")
def pin_login(body: PinLoginRequest, request: Request, db: Session = Depends(get_db)):
    key = _client_key(request)
    _check_pin_rate_limit(key)
    user = db.query(User).filter(User.pin_code == body.pin_code.strip(), User.is_active.is_(True)).first()
    if not user:
        _record_pin_failure(key)
        raise HTTPException(status_code=401, detail="Invalid PIN")
    _clear_pin_failures(key)
    return {"access_token": create_access_token(user), "token_type": "bearer", "user": _serialize_user(user)}


@router.get("/auth/demo-accounts")
def demo_accounts():
    """Sign-in shortcuts for the login screen, only on a demo system (DEMO_MODE). Everywhere else: 404."""
    if not config.DEMO_MODE:
        raise HTTPException(status_code=404, detail="Not found")
    return [{"role": a["role"], "username": a["username"], "password": a["password"], "pin": a["pin"]} for a in DEMO_ACCOUNTS]


@router.get("/settings")
def get_settings(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    return app_settings.all_settings(db)


@router.patch("/settings")
def update_settings(
    body: SettingsUpdate,
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(["admin", "manager"])),
):
    if body.allow_sell_beyond_stock is not None:
        app_settings.set_bool(db, app_settings.ALLOW_SELL_BEYOND_STOCK, body.allow_sell_beyond_stock)
    db.commit()
    return app_settings.all_settings(db)


@router.get("/auth/me")
def me(user: User = Depends(get_current_user)):
    return _serialize_user(user)


@router.get("/branches")
def list_branches(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    rows = db.query(Branch).order_by(Branch.id).all()
    return [_serialize_branch(b) for b in rows]


@router.post("/branches")
def create_branch(
    body: BranchCreate,
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(["admin"])),
):
    if db.query(Branch).filter(Branch.code == body.code.strip()).first():
        raise HTTPException(status_code=400, detail="Branch code already exists")
    b = Branch(
        code=body.code.strip(),
        name_en=body.name_en.strip(),
        name_ar=body.name_ar.strip(),
        phone=body.phone.strip(),
        address=body.address.strip(),
    )
    db.add(b)
    db.commit()
    db.refresh(b)
    return _serialize_branch(b)


@router.patch("/branches/{branch_id}")
def update_branch(
    branch_id: int,
    body: BranchUpdate,
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(["admin"])),
):
    b = db.query(Branch).filter(Branch.id == branch_id).first()
    if not b:
        raise HTTPException(status_code=404, detail="Branch not found")
    for field, val in body.model_dump(exclude_none=True).items():
        setattr(b, field, val)
    db.commit()
    db.refresh(b)
    return _serialize_branch(b)


@router.get("/users")
def list_users(
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(["admin", "manager"])),
):
    return [_serialize_user(u) for u in db.query(User).order_by(User.id).all()]


@router.post("/users")
def create_user(
    body: UserCreate,
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(["admin"])),
):
    if body.role not in {"admin", "manager", "cashier", "storekeeper"}:
        raise HTTPException(status_code=400, detail="Invalid role")
    if db.query(User).filter(User.username == body.username.strip()).first():
        raise HTTPException(status_code=400, detail="Username already exists")
    u = User(
        username=body.username.strip(),
        full_name=body.full_name.strip(),
        role=body.role,
        branch_id=body.branch_id,
        pin_code=_clean_pin(db, body.pin_code) if body.pin_code and body.pin_code.strip() else None,
        password_hash=hash_password(body.password),
    )
    db.add(u)
    db.commit()
    db.refresh(u)
    return _serialize_user(u)


@router.patch("/users/{user_id}")
def update_user(
    user_id: int,
    body: UserUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(["admin"])),
):
    u = db.query(User).filter(User.id == user_id).first()
    if not u:
        raise HTTPException(status_code=404, detail="User not found")
    data = body.model_dump(exclude_none=True)
    if data.get("is_active") is False and u.id == user.id:
        raise HTTPException(status_code=400, detail="You can't turn off your own account / لا يمكنك إيقاف حسابك")
    if "pin_code" in data:
        data["pin_code"] = _clean_pin(db, data["pin_code"], u.id)
    if "password" in data:
        if len(data["password"]) < 6:
            raise HTTPException(status_code=400, detail="Password must be at least 6 characters / كلمة المرور 6 أحرف على الأقل")
        u.password_hash = hash_password(data.pop("password"))
    for k, v in data.items():
        setattr(u, k, v)
    db.commit()
    db.refresh(u)
    return _serialize_user(u)
