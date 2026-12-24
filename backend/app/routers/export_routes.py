"""Export to Excel (CSV).

Every file is UTF-8 with a BOM, so Excel opens Arabic text correctly.
Parts and stock reuse the same list functions as the screens, so a cashier never gets cost,
average cost or valuation (same rule as the screens). Sales and reports are admin and manager only.
"""

import csv
import io
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app.auth import can_see_costs, get_current_user, require_roles
from app.database import get_db
from app.models import Branch, BranchStock, Sale, User
from app.routers.catalog_routes import list_items
from app.routers.inventory_routes import list_stock
from app.routers.report_routes import report_summary

router = APIRouter(prefix="/api/export", tags=["export"])

EXPORT_ROLES = ("admin", "manager")  # sales and reports files
SALE_STATUSES = ("completed", "partial_refund", "refunded")  # invoices only, never held tickets
_FORMULA_START = ("=", "+", "-", "@", "\t", "\r")

_STATUS_AR = {"completed": "مكتمل", "partial_refund": "استرداد جزئي", "refunded": "مسترد"}
_METHOD_AR = {"cash": "نقدي", "knet": "كي نت", "link": "رابط دفع", "card": "بطاقة", "credit": "آجل"}
_TYPE_AR = {"part": "قطعة غيار", "service": "خدمة"}


def _h(lang: str, en: str, ar: str) -> str:
    return ar if lang == "ar" else en


def kwd(fils: int | None) -> Decimal:
    return (Decimal(int(fils or 0)) / 1000).quantize(Decimal("0.001"))


def _cell(v):
    if v is None:
        return ""
    if isinstance(v, float):
        return int(v) if v.is_integer() else round(v, 4)
    if isinstance(v, (int, Decimal)):
        return v
    s = str(v)
    # Text typed by users (names, notes) must never run as an Excel formula
    return "'" + s if s.startswith(_FORMULA_START) else s


def csv_response(filename: str, rows: list[list]) -> Response:
    buf = io.StringIO()
    writer = csv.writer(buf)  # comma separated, CRLF line ends
    for row in rows:
        writer.writerow([_cell(v) for v in row])
    return Response(
        content=("\ufeff" + buf.getvalue()).encode("utf-8"),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"', "Cache-Control": "no-store"},
    )


def _lang(lang: str) -> str:
    return "ar" if lang == "ar" else "en"


def _name(lang: str, en: str | None, ar: str | None) -> str:
    return (ar or en or "") if lang == "ar" else (en or ar or "")


def _yes_no(lang: str, v: bool) -> str:
    return _h(lang, "Yes", "نعم") if v else _h(lang, "No", "لا")


def _fits(lang: str, fitments: list[dict]) -> str:
    out = []
    for f in fitments:
        name = " ".join(
            x for x in (_name(lang, f.get("make_name_en"), f.get("make_name_ar")), _name(lang, f.get("model_name_en"), f.get("model_name_ar"))) if x
        ) or _name(lang, f.get("origin_name_en"), f.get("origin_name_ar"))
        years = ""
        if f.get("year_from") or f.get("year_to"):
            years = f" {f.get('year_from') or ''}-{f.get('year_to') or ''}"
        if name:
            out.append(name + years)
    return "; ".join(out)


def _today() -> str:
    return datetime.now(timezone.utc).date().isoformat()


@router.get("/parts.csv")
def export_parts(
    branch_id: int | None = Query(default=None),
    item_type: str | None = Query(default=None),
    origin_id: int | None = Query(default=None),
    part_system_id: int | None = Query(default=None),
    part_subsystem_id: int | None = Query(default=None),
    make_id: int | None = Query(default=None),
    model_id: int | None = Query(default=None),
    year: int | None = Query(default=None),
    part_grade: str | None = Query(default=None),
    include_universal: bool = Query(default=True),
    q: str | None = Query(default=None),
    lang: str = Query(default="en"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    lang = _lang(lang)
    items = list_items(
        branch_id=branch_id, item_type=item_type, category_id=None, origin_id=origin_id,
        part_system_id=part_system_id, part_subsystem_id=part_subsystem_id, make_id=make_id,
        model_id=model_id, year=year, part_grade=part_grade, include_universal=include_universal,
        q=q, include_inactive=False, db=db, user=user,
    )  # already without cost for a cashier
    return _parts_csv(items, lang, user)


class PartsExportIn(BaseModel):
    # The parts on screen, in screen order (the Spare Parts board filters in the browser)
    ids: list[int] = Field(max_length=50000)


@router.post("/parts.csv")
def export_parts_on_screen(
    body: PartsExportIn,
    branch_id: int | None = Query(default=None),
    lang: str = Query(default="en"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    lang = _lang(lang)
    all_items = list_items(
        branch_id=branch_id, item_type=None, category_id=None, origin_id=None, part_system_id=None,
        part_subsystem_id=None, make_id=None, model_id=None, year=None, part_grade=None,
        include_universal=True, q=None, include_inactive=False, db=db, user=user,
    )  # same list as the screens: already without cost for a cashier
    by_id = {it["id"]: it for it in all_items}
    seen: set[int] = set()
    items = []
    for i in body.ids:
        if i in by_id and i not in seen:
            seen.add(i)
            items.append(by_id[i])
    return _parts_csv(items, lang, user)


def _parts_csv(items: list[dict], lang: str, user: User) -> Response:
    costs = can_see_costs(user)
    header = [
        "SKU", _h(lang, "Barcode", "الباركود"), _h(lang, "Name (EN)", "الاسم (إنجليزي)"), _h(lang, "Name (AR)", "الاسم (عربي)"),
        _h(lang, "Type", "النوع"), _h(lang, "Category", "الفئة"), _h(lang, "System", "القسم"), _h(lang, "Component", "الجزء"),
        _h(lang, "Brand", "الماركة"), _h(lang, "Variant", "النوع الفرعي"), _h(lang, "OEM No.", "رقم الوكالة"),
        _h(lang, "Grade", "الدرجة"), _h(lang, "Shelf", "الرف"), _h(lang, "Unit", "الوحدة"),
    ]
    if costs:
        header.append(_h(lang, "Cost (KWD)", "التكلفة (د.ك)"))
    header += [
        _h(lang, "Price (KWD)", "السعر (د.ك)"), _h(lang, "Stock", "المخزون"), _h(lang, "Low stock at", "حد التنبيه"),
        _h(lang, "Low stock", "مخزون منخفض"), _h(lang, "Fits", "يناسب"),
    ]
    rows = [header]
    for it in items:
        row = [
            it["sku"], it["barcode"], it["name_en"], it["name_ar"],
            _TYPE_AR.get(it["item_type"], it["item_type"]) if lang == "ar" else it["item_type"],
            _name(lang, it["category_name_en"], it["category_name_ar"]),
            _name(lang, it["part_system_name_en"], it["part_system_name_ar"]),
            _name(lang, it["part_subsystem_name_en"], it["part_subsystem_name_ar"]),
            it["brand"], it["variant"], it["oem_number"], it["part_grade"], it["shelf_location"], it["unit"],
        ]
        if costs:
            row.append(kwd(it["cost_fils"]))
        is_part = it["item_type"] == "part"
        row += [
            kwd(it["price_fils"]),
            it["stock_qty"] if is_part else None,
            it["low_stock_threshold"] if is_part else None,
            _yes_no(lang, it["is_low_stock"]) if is_part else None,
            _h(lang, "Universal", "عام لكل السيارات") if it["is_universal"] else _fits(lang, it["fitments"]),
        ]
        rows.append(row)
    return csv_response(f"parts-{_today()}.csv", rows)


@router.get("/stock.csv")
def export_stock(
    branch_id: int | None = Query(default=None),
    low_only: bool = Query(default=False),
    origin_id: int | None = Query(default=None),
    part_system_id: int | None = Query(default=None),
    part_subsystem_id: int | None = Query(default=None),
    make_id: int | None = Query(default=None),
    model_id: int | None = Query(default=None),
    year: int | None = Query(default=None),
    part_grade: str | None = Query(default=None),
    include_universal: bool = Query(default=True),
    q: str | None = Query(default=None),
    lang: str = Query(default="en"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    lang = _lang(lang)
    stock = list_stock(
        branch_id=branch_id, low_only=low_only, origin_id=origin_id, part_system_id=part_system_id,
        part_subsystem_id=part_subsystem_id, make_id=make_id, model_id=model_id, year=year,
        part_grade=part_grade, include_universal=include_universal, q=q, db=db, user=user,
    )  # already without cost and valuation for a cashier
    costs = can_see_costs(user)

    # One quantity column per branch plus the total. "Low stock" is for the branch shown on screen
    branches = db.query(Branch).filter(Branch.is_active.is_(True)).order_by(Branch.id).all()
    per_branch: dict[tuple[int, int], float] = {
        (bs.item_id, bs.branch_id): bs.qty for bs in db.query(BranchStock).all()
    }
    bid = branch_id or user.branch_id
    shown = next((b for b in branches if b.id == bid), None)
    all_label = _h(lang, "All branches", "كل الفروع")
    shown_label = _name(lang, shown.name_en, shown.name_ar) if shown else all_label
    qty = _h(lang, "Qty", "الكمية")

    header = [
        "SKU", _h(lang, "Barcode", "الباركود"), _h(lang, "Name (EN)", "الاسم (إنجليزي)"), _h(lang, "Name (AR)", "الاسم (عربي)"),
        _h(lang, "Category", "الفئة"), _h(lang, "System", "القسم"), _h(lang, "Component", "الجزء"),
        _h(lang, "Brand", "الماركة"), _h(lang, "OEM No.", "رقم الوكالة"), _h(lang, "Shelf", "الرف"), _h(lang, "Unit", "الوحدة"),
    ]
    header += [f"{qty}: {_name(lang, b.name_en, b.name_ar)}" for b in branches]
    header += [
        f"{qty}: {all_label}", _h(lang, "Low stock at", "حد التنبيه"),
        f"{_h(lang, 'Low stock', 'مخزون منخفض')}: {shown_label}", _h(lang, "Price (KWD)", "السعر (د.ك)"),
    ]
    if costs:
        header += [_h(lang, "Avg cost (KWD)", "متوسط التكلفة (د.ك)"), _h(lang, "Valuation (KWD)", "قيمة المخزون (د.ك)")]
    rows = [header]
    for r in stock:
        row = [
            r["sku"], r["barcode"], r["name_en"], r["name_ar"],
            _name(lang, r["category_name_en"], r["category_name_ar"]),
            _name(lang, r["part_system_name_en"], r["part_system_name_ar"]),
            _name(lang, r["part_subsystem_name_en"], r["part_subsystem_name_ar"]),
            r["brand"], r["oem_number"], r["shelf_location"], r["unit"],
        ]
        qtys = [per_branch.get((r["item_id"], b.id), 0.0) for b in branches]
        row += qtys
        row += [sum(qtys), r["low_stock_threshold"], _yes_no(lang, r["is_low_stock"]), kwd(r["price_fils"])]
        if costs:
            row += [kwd(r["cost_fils"]), kwd(r["valuation_fils"])]
        rows.append(row)
    return csv_response(f"stock-{_today()}.csv", rows)


def _local(dt: datetime, tz_offset_min: int) -> datetime:
    """Stored times are UTC. tz_offset_min is the browser's getTimezoneOffset() (Kuwait: -180)."""
    if dt.tzinfo is not None:
        dt = dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt - timedelta(minutes=tz_offset_min)


@router.get("/sales.csv")
def export_sales(
    date_from: date = Query(...),
    date_to: date = Query(...),
    branch_id: int | None = Query(default=None),
    lines: bool = Query(default=False),
    tz_offset_min: int = Query(default=0, ge=-840, le=840),
    lang: str = Query(default="en"),
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(EXPORT_ROLES)),
):
    lang = _lang(lang)
    if date_to < date_from:
        raise HTTPException(status_code=400, detail="The end date is before the start date / تاريخ النهاية قبل تاريخ البداية")
    if (date_to - date_from).days > 366:
        raise HTTPException(status_code=400, detail="Choose at most one year / اختر سنة واحدة كحد أقصى")
    # Local day boundaries -> UTC (stored values are naive UTC in SQLite)
    start_utc = datetime.combine(date_from, time.min) + timedelta(minutes=tz_offset_min)
    end_utc = datetime.combine(date_to + timedelta(days=1), time.min) + timedelta(minutes=tz_offset_min)

    query = (
        db.query(Sale)
        .options(
            joinedload(Sale.branch), joinedload(Sale.user), joinedload(Sale.customer), joinedload(Sale.vehicle),
            joinedload(Sale.lines), joinedload(Sale.payments), joinedload(Sale.returns),
        )
        .filter(Sale.status.in_(SALE_STATUSES), Sale.created_at >= start_utc, Sale.created_at < end_utc)
    )
    if branch_id:
        query = query.filter(Sale.branch_id == branch_id)
    sales = query.order_by(Sale.created_at).all()

    def status(s: Sale) -> str:
        return _STATUS_AR.get(s.status, s.status) if lang == "ar" else s.status.replace("_", " ")

    if lines:
        rows = [[
            _h(lang, "Invoice No.", "رقم الفاتورة"), _h(lang, "Date", "التاريخ"), _h(lang, "Branch", "الفرع"),
            _h(lang, "Status", "الحالة"), "SKU", _h(lang, "Name (EN)", "الاسم (إنجليزي)"), _h(lang, "Name (AR)", "الاسم (عربي)"),
            _h(lang, "Type", "النوع"), _h(lang, "Qty", "الكمية"), _h(lang, "Returned qty", "الكمية المرتجعة"),
            _h(lang, "Unit price (KWD)", "سعر الوحدة (د.ك)"), _h(lang, "Discount (KWD)", "الخصم (د.ك)"),
            _h(lang, "Line total (KWD)", "إجمالي السطر (د.ك)"), _h(lang, "Unit cost (KWD)", "تكلفة الوحدة (د.ك)"),
            _h(lang, "Cost total (KWD)", "إجمالي التكلفة (د.ك)"), _h(lang, "Margin (KWD)", "الربح (د.ك)"),
        ]]
        for s in sales:
            day = _local(s.created_at, tz_offset_min).strftime("%Y-%m-%d %H:%M")
            for ln in s.lines:
                cost_total = int(round(ln.unit_cost_fils * ln.qty))
                rows.append([
                    s.invoice_no, day, _name(lang, s.branch.name_en if s.branch else "", s.branch.name_ar if s.branch else ""),
                    status(s), ln.sku, ln.item_name_en, ln.item_name_ar,
                    _TYPE_AR.get(ln.item_type, ln.item_type) if lang == "ar" else ln.item_type,
                    ln.qty, ln.returned_qty, kwd(ln.unit_price_fils), kwd(ln.discount_fils), kwd(ln.line_total_fils),
                    kwd(ln.unit_cost_fils), kwd(cost_total), kwd(ln.line_total_fils - cost_total),
                ])
        name = f"invoice-lines-{date_from.isoformat()}_{date_to.isoformat()}.csv"
        return csv_response(name, rows)

    rows = [[
        _h(lang, "Invoice No.", "رقم الفاتورة"), _h(lang, "Date", "التاريخ"), _h(lang, "Time", "الوقت"),
        _h(lang, "Branch", "الفرع"), _h(lang, "Cashier", "الكاشير"), _h(lang, "Customer", "العميل"),
        _h(lang, "Phone", "الهاتف"), _h(lang, "Plate", "رقم اللوحة"), _h(lang, "Vehicle", "السيارة"),
        _h(lang, "Status", "الحالة"), _h(lang, "Subtotal (KWD)", "المجموع الفرعي (د.ك)"),
        _h(lang, "Discount (KWD)", "الخصم (د.ك)"), _h(lang, "Total (KWD)", "الإجمالي (د.ك)"),
        _h(lang, "Paid (KWD)", "المدفوع (د.ك)"), _h(lang, "Change (KWD)", "الباقي (د.ك)"),
        _h(lang, "Refunded (KWD)", "المسترد (د.ك)"), _h(lang, "Payments", "طرق الدفع"),
    ]]
    for s in sales:
        local = _local(s.created_at, tz_offset_min)
        vehicle = " ".join(str(x) for x in (s.vehicle.make, s.vehicle.model, s.vehicle.year) if x) if s.vehicle else ""
        payments = "; ".join(
            f"{_METHOD_AR.get(p.method, p.method) if lang == 'ar' else p.method} {kwd(p.amount_fils)}" for p in s.payments
        )
        rows.append([
            s.invoice_no, local.strftime("%Y-%m-%d"), local.strftime("%H:%M"),
            _name(lang, s.branch.name_en if s.branch else "", s.branch.name_ar if s.branch else ""),
            s.user.full_name if s.user else "", s.customer.name if s.customer else "",
            s.customer.phone if s.customer else "", s.vehicle.plate_number if s.vehicle else "", vehicle,
            status(s), kwd(s.subtotal_fils), kwd(s.discount_fils), kwd(s.total_fils), kwd(s.paid_fils),
            kwd(s.change_fils), kwd(sum(r.total_refund_fils for r in s.returns)), payments,
        ])
    return csv_response(f"invoices-{date_from.isoformat()}_{date_to.isoformat()}.csv", rows)


@router.get("/report.csv")
def export_report(
    branch_id: int | None = Query(default=None),
    days: int = Query(default=30, ge=1, le=365),
    tz_offset_min: int = Query(default=0, ge=-840, le=840),
    lang: str = Query(default="en"),
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(EXPORT_ROLES)),
):
    lang = _lang(lang)
    r = report_summary(branch_id=branch_id, days=days, db=db, _user=user)
    branch = db.query(Branch).filter(Branch.id == branch_id).first() if branch_id else None
    branch_label = _name(lang, branch.name_en, branch.name_ar) if branch else _h(lang, "All branches", "كل الفروع")
    margin = round(r["gross_profit_fils"] / r["net_sales_fils"] * 100, 1) if r["net_sales_fils"] > 0 else 0

    rows: list[list] = [
        [_h(lang, "Report", "التقرير"), _h(lang, f"Last {days} days", f"آخر {days} يوم")],
        [_h(lang, "Branch", "الفرع"), branch_label],
        [_h(lang, "Created", "تاريخ الإنشاء"), _local(datetime.now(timezone.utc), tz_offset_min).strftime("%Y-%m-%d %H:%M")],
        [],
        [_h(lang, "Summary", "الملخص"), _h(lang, "Value", "القيمة")],
        [_h(lang, "Invoices", "عدد الفواتير"), r["sales_count"]],
        [_h(lang, "Gross sales (KWD)", "إجمالي المبيعات (د.ك)"), kwd(r["gross_sales_fils"])],
        [_h(lang, "Refunds (KWD)", "المرتجعات (د.ك)"), kwd(r["total_refunds_fils"])],
        [_h(lang, "Net sales (KWD)", "صافي المبيعات (د.ك)"), kwd(r["net_sales_fils"])],
        [_h(lang, "Parts sales (KWD)", "مبيعات القطع (د.ك)"), kwd(r["parts_sales_fils"])],
        [_h(lang, "Services sales (KWD)", "مبيعات الخدمات (د.ك)"), kwd(r["services_sales_fils"])],
        [_h(lang, "Cost of goods (KWD)", "تكلفة البضاعة (د.ك)"), kwd(r["cogs_fils"])],
        [_h(lang, "Gross profit (KWD)", "إجمالي الربح (د.ك)"), kwd(r["gross_profit_fils"])],
        [_h(lang, "Margin (%)", "هامش الربح (%)"), margin],
        [_h(lang, "Purchases received (KWD)", "المشتريات المستلمة (د.ك)"), kwd(r["total_purchases_fils"])],
        [_h(lang, "Purchase orders received", "أوامر الشراء المستلمة"), r["purchase_orders_received"]],
        [_h(lang, "Stock valuation (KWD)", "قيمة المخزون (د.ك)"), kwd(r["stock_valuation_fils"])],
        [_h(lang, "Customer credit owed (KWD)", "ديون العملاء (د.ك)"), kwd(r["receivables_fils"])],
        [_h(lang, "Held jobs", "الأعمال المعلقة"), r["held_jobs_count"]],
        [_h(lang, "Low stock parts", "قطع مخزونها منخفض"), r["low_stock_count"]],
        [],
        [_h(lang, "Payment method", "طريقة الدفع"), _h(lang, "Amount (KWD)", "المبلغ (د.ك)")],
    ]
    for method, amount in r["payments_by_method"].items():
        rows.append([_METHOD_AR.get(method, method) if lang == "ar" else method, kwd(amount)])
    rows += [
        [],
        [_h(lang, "Top items", "الأكثر مبيعاً")],
        ["SKU", _h(lang, "Name (EN)", "الاسم (إنجليزي)"), _h(lang, "Name (AR)", "الاسم (عربي)"), _h(lang, "Type", "النوع"),
         _h(lang, "Qty sold", "الكمية المباعة"), _h(lang, "Revenue (KWD)", "الإيراد (د.ك)"),
         _h(lang, "Cost (KWD)", "التكلفة (د.ك)"), _h(lang, "Profit (KWD)", "الربح (د.ك)")],
    ]
    for it in r["top_items"]:
        rows.append([
            it["sku"], it["name_en"], it["name_ar"],
            _TYPE_AR.get(it["item_type"], it["item_type"]) if lang == "ar" else it["item_type"],
            it["qty_sold"], kwd(it["revenue_fils"]), kwd(it["cost_fils"]), kwd(it["revenue_fils"] - it["cost_fils"]),
        ])
    rows += [
        [],
        [_h(lang, "Low stock (first 15)", "المخزون المنخفض (أول 15)")],
        ["SKU", _h(lang, "Name (EN)", "الاسم (إنجليزي)"), _h(lang, "Name (AR)", "الاسم (عربي)"),
         _h(lang, "Qty", "الكمية"), _h(lang, "Low stock at", "حد التنبيه")],
    ]
    for it in r["low_stock_items"]:
        rows.append([it["sku"], it["name_en"], it["name_ar"], it["qty"], it["threshold"]])
    return csv_response(f"report-{days}d-{_today()}.csv", rows)
