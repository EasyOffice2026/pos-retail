"""Shop-wide settings stored in the app_settings table, with safe defaults when a row is missing."""

from sqlalchemy.orm import Session

from app.models import AppSetting

# On by default (the old behaviour: sell even with no stock). When a manager turns it off,
# checkout is refused if a part would go below its stock in the branch.
ALLOW_SELL_BEYOND_STOCK = "allow_sell_beyond_stock"

DEFAULTS: dict[str, bool] = {ALLOW_SELL_BEYOND_STOCK: True}


def get_bool(db: Session, key: str) -> bool:
    row = db.get(AppSetting, key)
    if row is None:
        return DEFAULTS.get(key, False)
    return row.value == "1"


def set_bool(db: Session, key: str, value: bool) -> None:
    row = db.get(AppSetting, key)
    if row is None:
        row = AppSetting(key=key)
        db.add(row)
    row.value = "1" if value else "0"


def all_settings(db: Session) -> dict[str, bool]:
    return {key: get_bool(db, key) for key in DEFAULTS}
