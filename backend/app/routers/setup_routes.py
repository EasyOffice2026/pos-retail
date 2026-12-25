"""Setup tools: import parts from Excel (CSV) and move many parts to a car area at once.

Both only add or link data. The import never changes or deletes an existing part: a row whose SKU
already exists is reported and skipped. Only admin, manager and storekeeper may use them (the same
roles that may add a part on the Parts & Services screen).
"""

import csv
import io
from decimal import Decimal, InvalidOperation

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth import require_roles
from app.database import get_db
from app.models import Item, ItemFitment, PartSubsystem, User, VehicleMake, VehicleModel
from app.routers.export_routes import csv_response

router = APIRouter(prefix="/api/setup", tags=["setup"])

SETUP_ROLES = ["admin", "manager", "storekeeper"]
MAX_ROWS = 5000
MAX_CHARS = 3_000_000
_FORMULA_START = ("=", "+", "-", "@")

# column key -> (English header, Arabic header). The template uses these; other spellings below are accepted too.
COLUMNS: list[tuple[str, str, str]] = [
    ("sku", "SKU", "رمز الصنف"),
    ("name_en", "Name (English)", "الاسم (إنجليزي)"),
    ("name_ar", "Name (Arabic)", "الاسم (عربي)"),
    ("barcode", "Barcode", "الباركود"),
    ("oem_number", "OEM number", "رقم الوكالة"),
    ("brand", "Brand", "الماركة"),
    ("variant", "Size / spec", "المقاس / المواصفات"),
    ("grade", "Grade", "الدرجة"),
    ("shelf", "Shelf", "موقع الرف"),
    ("unit", "Unit", "الوحدة"),
    ("cost_kwd", "Cost (KWD)", "التكلفة (د.ك)"),
    ("price_kwd", "Price (KWD)", "السعر (د.ك)"),
    ("low_stock_at", "Low stock at", "حد النقص"),
    ("universal", "Fits all cars", "يناسب كل السيارات"),
    ("make", "Make", "الشركة"),
    ("model", "Model", "الموديل"),
    ("year_from", "Year from", "من سنة"),
    ("year_to", "Year to", "إلى سنة"),
]
_EXTRA_ALIASES = {
    "name": "name_en",
    "name en": "name_en",
    "name ar": "name_ar",
    "oem": "oem_number",
    "oem #": "oem_number",
    "part number": "oem_number",
    "variant": "variant",
    "part grade": "grade",
    "shelf location": "shelf",
    "bin": "shelf",
    "cost": "cost_kwd",
    "price": "price_kwd",
    "selling price": "price_kwd",
    "low stock": "low_stock_at",
    "is universal": "universal",
    "universal": "universal",
}
_GRADES = {
    "oem": "oem", "original": "oem", "genuine": "oem", "oem genuine": "oem", "أصلي": "oem", "أصلي وكالة": "oem", "وكالة": "oem",
    "aftermarket": "aftermarket", "تجاري": "aftermarket", "بديل": "aftermarket", "تجاري / بديل": "aftermarket",
    "used": "used", "مستعمل": "used",
    "universal": "universal", "عام": "universal",
}
_UNITS = {
    "pcs": "pcs", "pc": "pcs", "piece": "pcs", "pieces": "pcs", "قطعة": "pcs",
    "set": "set", "طقم": "set",
    "ltr": "ltr", "l": "ltr", "litre": "ltr", "liter": "ltr", "لتر": "ltr",
}
_YES = {"yes", "y", "1", "true", "نعم", "x"}
_NO = {"", "no", "n", "0", "false", "لا"}


def _norm(s: str) -> str:
    return " ".join(s.replace("\ufeff", "").strip().lower().replace("_", " ").split())


_HEADER_MAP: dict[str, str] = {}
for _key, _en, _ar in COLUMNS:
    _HEADER_MAP[_norm(_key)] = _key
    _HEADER_MAP[_norm(_en)] = _key
    _HEADER_MAP[_norm(_ar)] = _key
for _alias, _key in _EXTRA_ALIASES.items():
    _HEADER_MAP[_norm(_alias)] = _key


def _m(lang: str, en: str, ar: str) -> str:
    return ar if lang == "ar" else en


def _clean(v: str | None) -> str:
    s = (v or "").strip()
    # Our own export writes '=... for text that looks like a formula; take that mark off again
    if len(s) > 1 and s[0] == "'" and s[1] in _FORMULA_START:
        s = s[1:]
    return s


def _money(raw: str, lang: str, label_en: str, label_ar: str, errors: list[str]) -> int:
    s = raw.replace(" ", "")
    if not s:
        return 0
    if "," in s:
        if "." in s:
            s = s.replace(",", "")  # 1,250.500 -> thousands separator
        else:
            errors.append(_m(lang, f"{label_en}: use a dot for decimals, for example 2.500", f"{label_ar}: استخدم النقطة للكسور، مثلاً 2.500"))
            return 0
    try:
        d = Decimal(s)
    except InvalidOperation:
        errors.append(_m(lang, f"{label_en}: not a number ({raw})", f"{label_ar}: ليس رقماً ({raw})"))
        return 0
    if d < 0:
        errors.append(_m(lang, f"{label_en}: cannot be below 0", f"{label_ar}: لا يمكن أن يكون أقل من 0"))
        return 0
    if d != d.quantize(Decimal("0.001")):
        errors.append(_m(lang, f"{label_en}: at most 3 decimals", f"{label_ar}: 3 خانات عشرية كحد أقصى"))
        return 0
    if d > Decimal("1000000"):
        errors.append(_m(lang, f"{label_en}: too large", f"{label_ar}: الرقم كبير جداً"))
        return 0
    return int(d * 1000)


def _year(raw: str, lang: str, label_en: str, label_ar: str, errors: list[str]) -> int | None:
    if not raw:
        return None
    try:
        y = int(Decimal(raw))
    except (InvalidOperation, ValueError):
        errors.append(_m(lang, f"{label_en}: not a year ({raw})", f"{label_ar}: ليست سنة ({raw})"))
        return None
    if not 1950 <= y <= 2100:
        errors.append(_m(lang, f"{label_en}: must be between 1950 and 2100", f"{label_ar}: يجب أن تكون بين 1950 و 2100"))
        return None
    return y


def _read_rows(csv_text: str, lang: str) -> tuple[list[str], list[tuple[int, dict[str, str]]]]:
    text = csv_text.lstrip("\ufeff")
    first = text.split("\n", 1)[0]
    # Excel with a European list separator saves with ";"
    delim = ";" if first.count(";") > first.count(",") else ("\t" if first.count("\t") > first.count(",") else ",")
    reader = csv.reader(io.StringIO(text), delimiter=delim)
    try:
        header = next(reader)
    except StopIteration:
        raise HTTPException(status_code=400, detail=_m(lang, "The file is empty", "الملف فارغ"))
    keys: list[str | None] = [_HEADER_MAP.get(_norm(h)) for h in header]
    unknown = [h.strip() for h, k in zip(header, keys) if k is None and h.strip()]
    if "sku" not in keys or "name_en" not in keys and "name_ar" not in keys:
        raise HTTPException(
            status_code=400,
            detail=_m(
                lang,
                "The first row must hold the column names, with at least SKU and a name. Download the template.",
                "الصف الأول يجب أن يحتوي أسماء الأعمدة، وعلى الأقل رمز الصنف والاسم. حمّل النموذج.",
            ),
        )
    rows: list[tuple[int, dict[str, str]]] = []
    for line_no, values in enumerate(reader, start=2):
        if not any(v.strip() for v in values):
            continue
        row = {k: _clean(v) for k, v in zip(keys, values) if k}
        rows.append((line_no, row))
        if len(rows) > MAX_ROWS:
            raise HTTPException(
                status_code=400,
                detail=_m(lang, f"At most {MAX_ROWS} parts per file. Split the file.", f"الحد الأقصى {MAX_ROWS} قطعة في الملف. قسّم الملف."),
            )
    return unknown, rows


def _check(db: Session, csv_text: str, lang: str) -> dict:
    unknown, rows = _read_rows(csv_text, lang)
    existing_skus = {s.lower() for (s,) in db.query(Item.sku).all()}
    existing_barcodes = {b for (b,) in db.query(Item.barcode).filter(Item.barcode.isnot(None)).all()}
    makes = db.query(VehicleMake).all()
    make_by_name: dict[str, VehicleMake] = {}
    for mk in makes:
        make_by_name.setdefault(_norm(mk.name_en), mk)
        make_by_name.setdefault(_norm(mk.name_ar), mk)
    models_by_make: dict[int, dict[str, VehicleModel]] = {}
    for md in db.query(VehicleModel).all():
        d = models_by_make.setdefault(md.make_id, {})
        d.setdefault(_norm(md.name_en), md)
        d.setdefault(_norm(md.name_ar), md)

    seen_skus: dict[str, int] = {}
    seen_barcodes: dict[str, int] = {}
    out_rows: list[dict] = []
    ready: list[dict] = []
    for line_no, r in rows:
        errors: list[str] = []
        sku = r.get("sku", "")
        name_en = r.get("name_en", "") or r.get("name_ar", "")
        name_ar = r.get("name_ar", "") or name_en
        status = "new"
        if not sku:
            errors.append(_m(lang, "SKU is empty", "رمز الصنف فارغ"))
        elif len(sku) > 64:
            errors.append(_m(lang, "SKU is longer than 64 characters", "رمز الصنف أطول من 64 حرفاً"))
        elif sku.lower() in seen_skus:
            errors.append(_m(lang, f"Same SKU as row {seen_skus[sku.lower()]}", f"نفس رمز الصنف في الصف {seen_skus[sku.lower()]}"))
        elif sku.lower() in existing_skus:
            status = "exists"
        if sku:
            seen_skus.setdefault(sku.lower(), line_no)
        if not name_en:
            errors.append(_m(lang, "Name is empty", "الاسم فارغ"))
        if len(name_en) > 160 or len(name_ar) > 160:
            errors.append(_m(lang, "Name is longer than 160 characters", "الاسم أطول من 160 حرفاً"))

        barcode = r.get("barcode", "") or None
        if barcode and status == "new":
            if barcode in existing_barcodes:
                errors.append(_m(lang, f"Barcode {barcode} belongs to another part", f"الباركود {barcode} مستخدم لقطعة أخرى"))
            elif barcode in seen_barcodes:
                errors.append(_m(lang, f"Same barcode as row {seen_barcodes[barcode]}", f"نفس الباركود في الصف {seen_barcodes[barcode]}"))
            seen_barcodes.setdefault(barcode, line_no)

        grade_raw = _norm(r.get("grade", ""))
        grade = _GRADES.get(grade_raw, "oem" if not grade_raw else None)
        if grade is None:
            errors.append(_m(lang, f"Grade not known ({r.get('grade')}): use OEM, Aftermarket, Used or Universal", f"الدرجة غير معروفة ({r.get('grade')}): أصلي، تجاري، مستعمل، أو عام"))
        unit_raw = _norm(r.get("unit", ""))
        unit = _UNITS.get(unit_raw, "pcs" if not unit_raw else None)
        if unit is None:
            errors.append(_m(lang, f"Unit not known ({r.get('unit')}): use pcs, set or ltr", f"الوحدة غير معروفة ({r.get('unit')}): قطعة، طقم، أو لتر"))
        uni_raw = _norm(r.get("universal", ""))
        if uni_raw in _YES:
            universal = True
        elif uni_raw in _NO:
            universal = False
        else:
            universal = False
            errors.append(_m(lang, f"Fits all cars: write Yes or No ({r.get('universal')})", f"يناسب كل السيارات: اكتب نعم أو لا ({r.get('universal')})"))

        cost = _money(r.get("cost_kwd", ""), lang, "Cost", "التكلفة", errors)
        price = _money(r.get("price_kwd", ""), lang, "Price", "السعر", errors)
        low_raw = r.get("low_stock_at", "")
        low = 5.0
        if low_raw:
            try:
                low = float(Decimal(low_raw.replace(",", ".")))
                if low < 0:
                    raise InvalidOperation
            except (InvalidOperation, ValueError):
                errors.append(_m(lang, f"Low stock at: not a number ({low_raw})", f"حد النقص: ليس رقماً ({low_raw})"))

        make = model = None
        make_raw, model_raw = r.get("make", ""), r.get("model", "")
        if make_raw:
            make = make_by_name.get(_norm(make_raw))
            if not make:
                errors.append(_m(lang, f"Make not in the car list: {make_raw}. Add it first under Makes / Models.", f"الشركة غير موجودة: {make_raw}. أضفها أولاً من الشركات / الموديلات."))
        if model_raw:
            if not make_raw:
                errors.append(_m(lang, "A model needs its make", "الموديل يحتاج اسم الشركة"))
            elif make:
                model = models_by_make.get(make.id, {}).get(_norm(model_raw))
                if not model:
                    errors.append(_m(lang, f"Model not in the car list for {make.name_en}: {model_raw}", f"الموديل غير موجود لدى {make.name_ar}: {model_raw}"))
        y_from = _year(r.get("year_from", ""), lang, "Year from", "من سنة", errors)
        y_to = _year(r.get("year_to", ""), lang, "Year to", "إلى سنة", errors)
        if y_from and y_to and y_from > y_to:
            errors.append(_m(lang, "Year from is after Year to", "من سنة بعد إلى سنة"))
        if (y_from or y_to) and not make_raw:
            errors.append(_m(lang, "Years need a make", "السنوات تحتاج اسم الشركة"))

        if errors:
            status = "error"
        out_rows.append({"row": line_no, "sku": sku, "name_en": name_en, "name_ar": name_ar, "status": status, "errors": errors})
        if status == "new":
            ready.append(
                {
                    "item": Item(
                        sku=sku,
                        barcode=barcode,
                        name_en=name_en,
                        name_ar=name_ar,
                        item_type="part",
                        brand=r.get("brand", "")[:80],
                        variant=r.get("variant", "")[:120],
                        oem_number=r.get("oem_number", "")[:80],
                        part_grade=grade or "oem",
                        shelf_location=r.get("shelf", "")[:64],
                        is_universal=universal,
                        unit=unit or "pcs",
                        cost_fils=cost,
                        price_fils=price,
                        low_stock_threshold=low,
                    ),
                    "fit": (make, model, y_from, y_to) if make else None,
                }
            )
    counts = {s: sum(1 for x in out_rows if x["status"] == s) for s in ("new", "exists", "error")}
    return {"rows": out_rows, "counts": counts, "unknown_columns": unknown, "_ready": ready}


class ImportIn(BaseModel):
    csv_text: str = Field(max_length=MAX_CHARS)


@router.get("/parts-template.csv")
def parts_template(lang: str = Query(default="en"), _user: User = Depends(require_roles(SETUP_ROLES))):
    lang = "ar" if lang == "ar" else "en"
    header = [ar if lang == "ar" else en for _, en, ar in COLUMNS]
    example = [
        "BRK-PAD-F-001", "Front brake pads", "فحمات فرامل أمامية", "", "04465-00000", "", "Front set",
        "Aftermarket" if lang == "en" else "تجاري", "A-12", "set", "6.500", "12.000", "4", "No" if lang == "en" else "لا",
        "Toyota", "Camry", "2018", "2024",
    ]
    return csv_response(f"parts-import-template-{lang}.csv", [header, example])


@router.post("/import-parts")
def import_parts(
    body: ImportIn,
    commit: bool = Query(default=False),
    lang: str = Query(default="en"),
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(SETUP_ROLES)),
):
    """Check the file (commit=false) or add its new parts (commit=true). All new parts are added
    together, or none: a file with any error row adds nothing."""
    lang = "ar" if lang == "ar" else "en"
    report = _check(db, body.csv_text, lang)
    ready = report.pop("_ready")
    report["imported"] = 0
    if not commit:
        return report
    if report["counts"]["error"]:
        raise HTTPException(
            status_code=400,
            detail=_m(lang, "Fix the rows with errors first. Nothing was added.", "صحح الصفوف التي فيها أخطاء أولاً. لم تتم إضافة أي شيء."),
        )
    for r in ready:
        db.add(r["item"])
        db.flush()
        if r["fit"]:
            make, model, y_from, y_to = r["fit"]
            db.add(
                ItemFitment(
                    item_id=r["item"].id,
                    origin_id=make.origin_id,
                    make_id=make.id,
                    model_id=model.id if model else None,
                    year_from=y_from,
                    year_to=y_to,
                )
            )
    db.commit()
    report["imported"] = len(ready)
    return report


class MoveZoneIn(BaseModel):
    item_ids: list[int] = Field(min_length=1, max_length=MAX_ROWS)
    part_subsystem_id: int | None = None  # None = take the parts off any car area


@router.post("/move-parts-zone")
def move_parts_zone(
    body: MoveZoneIn,
    lang: str = Query(default="en"),
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(SETUP_ROLES)),
):
    """Link many parts to one car area (or take them off any area). Services are never changed."""
    lang = "ar" if lang == "ar" else "en"
    sub = None
    if body.part_subsystem_id is not None:
        sub = db.query(PartSubsystem).filter(PartSubsystem.id == body.part_subsystem_id).first()
        if not sub:
            raise HTTPException(status_code=404, detail=_m(lang, "Car area not found", "جزء السيارة غير موجود"))
    ids = set(body.item_ids)
    items = db.query(Item).filter(Item.id.in_(ids)).all()
    moved = skipped = 0
    for it in items:
        if it.item_type != "part":
            skipped += 1
            continue
        it.part_subsystem_id = sub.id if sub else None
        if sub:
            it.part_system_id = sub.part_system_id  # the area's own section, so section and area always agree
        moved += 1
    db.commit()
    return {"moved": moved, "skipped_services": skipped, "not_found": len(ids) - len(items)}
