from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app import app_settings
from app.auth import get_current_user, hide_costs_for
from app.database import get_db
from app.models import (
    Branch,
    BranchStock,
    Customer,
    CustomerLedger,
    Item,
    Sale,
    SaleLine,
    SalePayment,
    SaleReturn,
    SaleReturnLine,
    ServiceBundleItem,
    Shift,
    StockMovement,
    User,
    Vehicle,
)
from app.stock_service import adjust_stock, deduct_sale_item_stock

router = APIRouter(prefix="/api/pos", tags=["pos"])


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _next_number(db: Session, model, col, prefix: str) -> str:
    today = _utcnow().strftime("%Y%m%d")
    base = f"{prefix}-{today}-"
    last = db.query(col).filter(col.like(f"{base}%")).order_by(col.desc()).first()
    if last and last[0]:
        try:
            seq = int(last[0].rsplit("-", 1)[-1]) + 1
        except ValueError:
            seq = db.query(model).filter(col.like(f"{base}%")).count() + 1
    else:
        seq = 1
    return f"{base}{seq:04d}"


class ShiftOpenIn(BaseModel):
    branch_id: int | None = None
    opening_cash_fils: int = 0
    notes: str = ""


class ShiftCloseIn(BaseModel):
    closing_cash_fils: int
    notes: str = ""


class SaleLineIn(BaseModel):
    item_id: int
    qty: float = 1.0
    unit_price_fils: int | None = None
    discount_fils: int = 0


class PaymentIn(BaseModel):
    method: str  # cash | knet | link | card | credit
    amount_fils: int
    reference: str = ""


class TicketUpsertIn(BaseModel):
    branch_id: int | None = None
    customer_id: int | None = None
    vehicle_id: int | None = None
    odometer: int | None = None
    ticket_notes: str = ""
    discount_fils: int = 0
    lines: list[SaleLineIn]


class CheckoutIn(BaseModel):
    sale_id: int | None = None  # if completing an existing held ticket
    branch_id: int | None = None
    customer_id: int | None = None
    vehicle_id: int | None = None
    odometer: int | None = None
    ticket_notes: str = ""
    discount_fils: int = 0
    lines: list[SaleLineIn] = []
    payments: list[PaymentIn]


class ReturnLineIn(BaseModel):
    sale_line_id: int
    qty: float


class ReturnIn(BaseModel):
    reason: str = ""
    refund_method: str = "cash"  # cash | knet | card | credit
    restock_parts: bool = True
    lines: list[ReturnLineIn]


def _serialize_shift(db: Session, s: Shift) -> dict:
    sales = db.query(Sale).options(joinedload(Sale.payments)).filter(Sale.shift_id == s.id, Sale.status.in_(["completed", "partial_refund", "refunded"])).all()
    by_method: dict[str, int] = {"cash": 0, "knet": 0, "link": 0, "card": 0, "credit": 0}
    total_sales = 0
    for sale in sales:
        total_sales += sale.total_fils
        for p in sale.payments:
            # For cash payments, net cash received in drawer is amount minus change given
            by_method[p.method] = by_method.get(p.method, 0) + p.amount_fils
        if sale.change_fils > 0:
            by_method["cash"] = max(0, by_method["cash"] - sale.change_fils)

    returns = (
        db.query(SaleReturn)
        .filter(SaleReturn.branch_id == s.branch_id, SaleReturn.created_at >= s.opened_at)
        .all()
    )
    if s.closed_at:
        returns = [r for r in returns if r.created_at <= s.closed_at]
    cash_refunds = sum(r.total_refund_fils for r in returns if r.refund_method == "cash")
    total_refunds = sum(r.total_refund_fils for r in returns)

    acct_q = db.query(CustomerLedger).filter(
        CustomerLedger.branch_id == s.branch_id,
        CustomerLedger.entry_type == "payment",
        CustomerLedger.payment_method == "cash",
        CustomerLedger.created_at >= s.opened_at,
    )
    acct_payments = acct_q.all()
    if s.closed_at:
        acct_payments = [e for e in acct_payments if e.created_at <= s.closed_at]
    cash_account_payments = sum(-e.amount_fils for e in acct_payments if e.amount_fils < 0)

    expected_cash = s.opening_cash_fils + by_method["cash"] + cash_account_payments - cash_refunds

    return {
        "id": s.id,
        "branch_id": s.branch_id,
        "branch_name_en": s.branch.name_en if s.branch else "",
        "branch_name_ar": s.branch.name_ar if s.branch else "",
        "user_id": s.user_id,
        "user_name": s.user.full_name if s.user else "",
        "status": s.status,
        "opening_cash_fils": s.opening_cash_fils,
        "closing_cash_fils": s.closing_cash_fils,
        "expected_cash_fils": s.expected_cash_fils if s.status == "closed" else expected_cash,
        "variance_fils": s.variance_fils,
        "sales_count": len(sales),
        "total_sales_fils": total_sales,
        "total_refunds_fils": total_refunds,
        "cash_refunds_fils": cash_refunds,
        "payments_by_method": by_method,
        "notes": s.notes,
        "opened_at": s.opened_at.isoformat(),
        "closed_at": s.closed_at.isoformat() if s.closed_at else None,
    }


def _serialize_sale(s: Sale) -> dict:
    return {
        "id": s.id,
        "invoice_no": s.invoice_no,
        "branch_id": s.branch_id,
        "branch_name_en": s.branch.name_en if s.branch else "",
        "branch_name_ar": s.branch.name_ar if s.branch else "",
        "branch_phone": s.branch.phone if s.branch else "",
        "branch_address": s.branch.address if s.branch else "",
        "shift_id": s.shift_id,
        "user_id": s.user_id,
        "cashier_name": s.user.full_name if s.user else "",
        "customer_id": s.customer_id,
        "customer_name": s.customer.name if s.customer else None,
        "customer_phone": s.customer.phone if s.customer else None,
        "vehicle_id": s.vehicle_id,
        "vehicle_plate": s.vehicle.plate_number if s.vehicle else None,
        "vehicle_make": s.vehicle.make if s.vehicle else None,
        "vehicle_model": s.vehicle.model if s.vehicle else None,
        "vehicle_year": s.vehicle.year if s.vehicle else None,
        "odometer": s.odometer,
        "status": s.status,
        "ticket_notes": s.ticket_notes,
        "subtotal_fils": s.subtotal_fils,
        "discount_fils": s.discount_fils,
        "total_fils": s.total_fils,
        "paid_fils": s.paid_fils,
        "change_fils": s.change_fils,
        "created_at": s.created_at.isoformat(),
        "completed_at": s.completed_at.isoformat() if s.completed_at else None,
        "lines": [
            {
                "id": ln.id,
                "item_id": ln.item_id,
                "item_name_en": ln.item_name_en,
                "item_name_ar": ln.item_name_ar,
                "item_type": ln.item_type,
                "sku": ln.sku,
                "qty": ln.qty,
                "unit_price_fils": ln.unit_price_fils,
                "unit_cost_fils": ln.unit_cost_fils,
                "discount_fils": ln.discount_fils,
                "line_total_fils": ln.line_total_fils,
                "returned_qty": ln.returned_qty,
            }
            for ln in s.lines
        ],
        "payments": [
            {
                "id": p.id,
                "method": p.method,
                "amount_fils": p.amount_fils,
                "reference": p.reference,
            }
            for p in s.payments
        ],
        "returns": [
            {
                "id": r.id,
                "return_no": r.return_no,
                "reason": r.reason,
                "total_refund_fils": r.total_refund_fils,
                "refund_method": r.refund_method,
                "restock_parts": r.restock_parts,
                "created_at": r.created_at.isoformat(),
            }
            for r in s.returns
        ],
    }


def _resolve_branch_id(db: Session, requested: int | None, user: User) -> int:
    bid = requested or user.branch_id
    if not bid:
        b = db.query(Branch).order_by(Branch.id).first()
        if not b:
            raise HTTPException(status_code=400, detail="No branch configured")
        bid = b.id
    return bid


def _build_sale_lines(db: Session, lines_in: list[SaleLineIn]) -> tuple[list[SaleLine], int]:
    if not lines_in:
        raise HTTPException(status_code=400, detail="Ticket must contain at least one item")
    built: list[SaleLine] = []
    subtotal = 0
    for ln in lines_in:
        if ln.qty <= 0:
            raise HTTPException(status_code=400, detail="Quantity must be positive")
        item = (
            db.query(Item)
            .options(joinedload(Item.bundle_parts).joinedload(ServiceBundleItem.part_item))
            .filter(Item.id == ln.item_id)
            .first()
        )
        if not item:
            raise HTTPException(status_code=404, detail=f"Item {ln.item_id} not found")
        unit_price = item.price_fils if ln.unit_price_fils is None else ln.unit_price_fils
        gross = int(round(unit_price * ln.qty))
        disc = max(0, min(ln.discount_fils, gross))
        line_total = gross - disc
        subtotal += line_total
        built.append(
            SaleLine(
                item_id=item.id,
                item_name_en=item.name_en,
                item_name_ar=item.name_ar,
                item_type=item.item_type,
                sku=item.sku,
                qty=ln.qty,
                unit_price_fils=unit_price,
                unit_cost_fils=item.cost_fils,
                discount_fils=disc,
                line_total_fils=line_total,
            )
        )
    return built, subtotal


@router.get("/shifts/current")
def current_shift(
    branch_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    bid = _resolve_branch_id(db, branch_id, user)
    s = (
        db.query(Shift)
        .options(joinedload(Shift.branch), joinedload(Shift.user))
        .filter(Shift.branch_id == bid, Shift.status == "open")
        .order_by(Shift.opened_at.desc())
        .first()
    )
    return _serialize_shift(db, s) if s else None


@router.get("/shifts")
def list_shifts(
    branch_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    q = db.query(Shift).options(joinedload(Shift.branch), joinedload(Shift.user))
    if branch_id:
        q = q.filter(Shift.branch_id == branch_id)
    rows = q.order_by(Shift.opened_at.desc()).limit(50).all()
    return [_serialize_shift(db, s) for s in rows]


@router.post("/shifts/open")
def open_shift(
    body: ShiftOpenIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    bid = _resolve_branch_id(db, body.branch_id, user)
    existing = db.query(Shift).filter(Shift.branch_id == bid, Shift.status == "open").first()
    if existing:
        raise HTTPException(status_code=400, detail="A shift is already open for this branch")
    s = Shift(
        branch_id=bid,
        user_id=user.id,
        status="open",
        opening_cash_fils=max(0, body.opening_cash_fils),
        notes=body.notes.strip(),
    )
    db.add(s)
    db.commit()
    db.refresh(s)
    return _serialize_shift(db, s)


@router.post("/shifts/{shift_id}/close")
def close_shift(
    shift_id: int,
    body: ShiftCloseIn,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    s = db.query(Shift).options(joinedload(Shift.branch), joinedload(Shift.user)).filter(Shift.id == shift_id).first()
    if not s or s.status != "open":
        raise HTTPException(status_code=400, detail="Open shift not found")
    summary = _serialize_shift(db, s)
    expected = summary["expected_cash_fils"]
    s.status = "closed"
    s.closing_cash_fils = body.closing_cash_fils
    s.expected_cash_fils = expected
    s.variance_fils = body.closing_cash_fils - expected
    if body.notes.strip():
        s.notes = (s.notes + "\n" + body.notes.strip()).strip()
    s.closed_at = _utcnow()
    db.commit()
    db.refresh(s)
    return _serialize_shift(db, s)


def _apply_sale_search(query, q: str | None):
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        query = query.outerjoin(Sale.customer).outerjoin(Sale.vehicle).filter(
            or_(
                Sale.invoice_no.ilike(pattern),
                Customer.name.ilike(pattern),
                Customer.phone.ilike(pattern),
                Vehicle.plate_number.ilike(pattern),
            )
        )
    return query


@router.get("/sales")
def list_sales(
    branch_id: int | None = Query(default=None),
    status: str | None = Query(default=None),
    q: str | None = Query(default=None),
    limit: int = Query(default=50, le=200),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    query = db.query(Sale).options(
        joinedload(Sale.branch),
        joinedload(Sale.user),
        joinedload(Sale.customer),
        joinedload(Sale.vehicle),
        joinedload(Sale.lines),
        joinedload(Sale.payments),
        joinedload(Sale.returns),
    )
    if branch_id:
        query = query.filter(Sale.branch_id == branch_id)
    if status:
        statuses = [st.strip() for st in status.split(",") if st.strip()]
        if len(statuses) == 1:
            query = query.filter(Sale.status == statuses[0])
        elif statuses:
            query = query.filter(Sale.status.in_(statuses))
    query = _apply_sale_search(query, q)
    rows = query.order_by(Sale.created_at.desc()).limit(limit).all()
    return hide_costs_for(user, [_serialize_sale(s) for s in rows])


@router.get("/sales/summary")
def sales_summary(
    branch_id: int | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    query = db.query(Sale)
    if branch_id:
        query = query.filter(Sale.branch_id == branch_id)
    query = _apply_sale_search(query, q)
    rows = query.all()
    completed_volume = sum(s.total_fils for s in rows if s.status in ("completed", "partial_refund"))
    held_count = sum(1 for s in rows if s.status == "held")
    refunded_count = sum(1 for s in rows if s.status in ("refunded", "partial_refund"))
    return {
        "total_count": len(rows),
        "completed_volume_fils": completed_volume,
        "held_count": held_count,
        "refunded_count": refunded_count,
    }


@router.get("/sales/{sale_id}")
def get_sale(sale_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    s = (
        db.query(Sale)
        .options(
            joinedload(Sale.branch),
            joinedload(Sale.user),
            joinedload(Sale.customer),
            joinedload(Sale.vehicle),
            joinedload(Sale.lines),
            joinedload(Sale.payments),
            joinedload(Sale.returns),
        )
        .filter(Sale.id == sale_id)
        .first()
    )
    if not s:
        raise HTTPException(status_code=404, detail="Sale not found")
    return hide_costs_for(user, _serialize_sale(s))


@router.post("/tickets/hold")
def hold_ticket(
    body: TicketUpsertIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    bid = _resolve_branch_id(db, body.branch_id, user)
    lines, subtotal = _build_sale_lines(db, body.lines)
    disc = max(0, min(body.discount_fils, subtotal))
    total = subtotal - disc
    open_shift_row = db.query(Shift).filter(Shift.branch_id == bid, Shift.status == "open").first()

    sale = Sale(
        invoice_no=_next_number(db, Sale, Sale.invoice_no, "JOB"),
        branch_id=bid,
        shift_id=open_shift_row.id if open_shift_row else None,
        user_id=user.id,
        customer_id=body.customer_id,
        vehicle_id=body.vehicle_id,
        odometer=body.odometer,
        status="held",
        ticket_notes=body.ticket_notes.strip(),
        subtotal_fils=subtotal,
        discount_fils=disc,
        total_fils=total,
        lines=lines,
    )
    db.add(sale)
    db.commit()
    return get_sale(sale.id, db, user)


@router.put("/tickets/{sale_id}")
def update_held_ticket(
    sale_id: int,
    body: TicketUpsertIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    sale = db.query(Sale).filter(Sale.id == sale_id, Sale.status == "held").first()
    if not sale:
        raise HTTPException(status_code=404, detail="Held ticket not found")
    lines, subtotal = _build_sale_lines(db, body.lines)
    disc = max(0, min(body.discount_fils, subtotal))
    db.query(SaleLine).filter(SaleLine.sale_id == sale.id).delete()
    sale.customer_id = body.customer_id
    sale.vehicle_id = body.vehicle_id
    sale.odometer = body.odometer
    sale.ticket_notes = body.ticket_notes.strip()
    sale.subtotal_fils = subtotal
    sale.discount_fils = disc
    sale.total_fils = subtotal - disc
    sale.lines = lines
    db.commit()
    return get_sale(sale.id, db, user)


@router.post("/tickets/{sale_id}/void")
def void_held_ticket(
    sale_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    sale = db.query(Sale).filter(Sale.id == sale_id, Sale.status == "held").first()
    if not sale:
        raise HTTPException(status_code=404, detail="Held ticket not found")
    sale.status = "void"
    db.commit()
    return get_sale(sale.id, db, user)


def _check_stock_for_sale(db: Session, branch_id: int, lines: list[SaleLine]) -> None:
    """Refuse the sale when a part, or a part inside a service package, would go below its branch stock."""
    needed: dict[int, float] = {}
    parts: dict[int, Item] = {}
    for ln in lines:
        item = (
            db.query(Item)
            .options(joinedload(Item.bundle_parts).joinedload(ServiceBundleItem.part_item))
            .filter(Item.id == ln.item_id)
            .first()
        )
        if not item:
            continue
        if item.item_type == "part":
            needed[item.id] = needed.get(item.id, 0.0) + ln.qty
            parts[item.id] = item
        elif item.item_type == "service":
            for bp in item.bundle_parts:
                if bp.part_item and bp.part_item.item_type == "part":
                    needed[bp.part_item.id] = needed.get(bp.part_item.id, 0.0) + bp.qty * ln.qty
                    parts[bp.part_item.id] = bp.part_item
    short = []
    for item_id, qty in needed.items():
        bs = db.query(BranchStock).filter(BranchStock.branch_id == branch_id, BranchStock.item_id == item_id).first()
        have = bs.qty if bs else 0.0
        if qty > have + 1e-9:
            it = parts[item_id]
            short.append(f"{it.name_en} ({it.sku}): need {qty:g}, in stock {max(have, 0.0):g}")
    if short:
        raise HTTPException(
            status_code=400,
            detail="Not enough stock / لا يوجد مخزون كافٍ: " + "; ".join(short)
            + ". A manager can allow selling more than in stock in Branches & Users.",
        )


@router.post("/checkout")
def checkout(
    body: CheckoutIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if not body.payments:
        raise HTTPException(status_code=400, detail="At least one payment method is required")

    if body.sale_id:
        sale = db.query(Sale).options(joinedload(Sale.lines)).filter(Sale.id == body.sale_id, Sale.status == "held").first()
        if not sale:
            raise HTTPException(status_code=404, detail="Held ticket not found")
        bid = sale.branch_id
        if body.lines:
            lines, subtotal = _build_sale_lines(db, body.lines)
            db.query(SaleLine).filter(SaleLine.sale_id == sale.id).delete()
            sale.lines = lines
            sale.subtotal_fils = subtotal
        if "customer_id" in body.model_fields_set:
            sale.customer_id = body.customer_id
        if "vehicle_id" in body.model_fields_set:
            sale.vehicle_id = body.vehicle_id
        if "odometer" in body.model_fields_set:
            sale.odometer = body.odometer
        if "ticket_notes" in body.model_fields_set:
            sale.ticket_notes = body.ticket_notes.strip()
        disc = max(0, min(body.discount_fils, sale.subtotal_fils))
        sale.discount_fils = disc
        sale.total_fils = sale.subtotal_fils - disc
        if sale.invoice_no.startswith("JOB-"):
            sale.invoice_no = _next_number(db, Sale, Sale.invoice_no, "INV")
    else:
        bid = _resolve_branch_id(db, body.branch_id, user)
        lines, subtotal = _build_sale_lines(db, body.lines)
        disc = max(0, min(body.discount_fils, subtotal))
        total = subtotal - disc
        sale = Sale(
            invoice_no=_next_number(db, Sale, Sale.invoice_no, "INV"),
            branch_id=bid,
            user_id=user.id,
            customer_id=body.customer_id,
            vehicle_id=body.vehicle_id,
            odometer=body.odometer,
            status="held",
            ticket_notes=body.ticket_notes.strip(),
            subtotal_fils=subtotal,
            discount_fils=disc,
            total_fils=total,
            lines=lines,
        )
        db.add(sale)
        db.flush()

    if not app_settings.get_bool(db, app_settings.ALLOW_SELL_BEYOND_STOCK):
        _check_stock_for_sale(db, bid, sale.lines)

    open_shift_row = db.query(Shift).filter(Shift.branch_id == bid, Shift.status == "open").first()
    if open_shift_row:
        sale.shift_id = open_shift_row.id

    paid_total = 0
    non_cash_total = 0
    credit_amount = 0
    for p in body.payments:
        if p.method not in {"cash", "knet", "link", "card", "credit"}:
            raise HTTPException(status_code=400, detail=f"Unsupported payment method: {p.method}")
        if p.amount_fils <= 0:
            raise HTTPException(status_code=400, detail="Payment amount must be positive")
        paid_total += p.amount_fils
        if p.method != "cash":
            non_cash_total += p.amount_fils
        if p.method == "credit":
            credit_amount += p.amount_fils

    if paid_total < sale.total_fils:
        raise HTTPException(status_code=400, detail="Paid amount is less than invoice total")

    if non_cash_total > sale.total_fils:
        raise HTTPException(status_code=400, detail="Non-cash payments cannot exceed invoice total")

    if credit_amount > 0 and not sale.customer_id:
        raise HTTPException(status_code=400, detail="Customer is required for Credit / Account payment")

    sale.paid_fils = paid_total
    sale.change_fils = paid_total - sale.total_fils
    sale.status = "completed"
    sale.completed_at = _utcnow()

    for p in body.payments:
        db.add(SalePayment(sale_id=sale.id, method=p.method, amount_fils=p.amount_fils, reference=p.reference.strip()))

    # Deduct stock for parts and service packages
    for ln in sale.lines:
        item = (
            db.query(Item)
            .options(joinedload(Item.bundle_parts).joinedload(ServiceBundleItem.part_item))
            .filter(Item.id == ln.item_id)
            .first()
        )
        if item:
            deduct_sale_item_stock(
                db,
                branch_id=bid,
                item=item,
                qty=ln.qty,
                sale_id=sale.id,
                user_id=user.id,
                direction=-1,
                movement_type="sale_out",
                notes=f"Sale {sale.invoice_no}",
            )

    # Customer credit & loyalty points (1 point per 1 KWD)
    if sale.customer_id:
        cust = db.query(Customer).filter(Customer.id == sale.customer_id).first()
        if cust:
            cust.loyalty_points += sale.total_fils // 1000
            if credit_amount > 0:
                cust.credit_balance_fils += credit_amount
                db.add(
                    CustomerLedger(
                        customer_id=cust.id,
                        branch_id=bid,
                        entry_type="charge",
                        amount_fils=credit_amount,
                        payment_method="credit",
                        reference=sale.invoice_no,
                        notes=f"Invoice {sale.invoice_no}",
                        user_id=user.id,
                    )
                )

    # Update vehicle odometer if provided
    if sale.vehicle_id and sale.odometer:
        veh = db.query(Vehicle).filter(Vehicle.id == sale.vehicle_id).first()
        if veh:
            veh.last_odometer = sale.odometer

    db.commit()
    return get_sale(sale.id, db, user)


@router.post("/sales/{sale_id}/return")
def create_return(
    sale_id: int,
    body: ReturnIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    sale = (
        db.query(Sale)
        .options(joinedload(Sale.lines))
        .filter(Sale.id == sale_id, Sale.status.in_(["completed", "partial_refund"]))
        .first()
    )
    if not sale:
        raise HTTPException(status_code=404, detail="Completed sale not found")
    if not body.lines:
        raise HTTPException(status_code=400, detail="Select at least one line to return")
    if body.refund_method == "credit" and not sale.customer_id:
        raise HTTPException(status_code=400, detail="Customer required to refund to credit account")

    prior_refunds = sum(r.total_refund_fils for r in db.query(SaleReturn).filter(SaleReturn.sale_id == sale.id).all())
    max_remaining_refund = max(0, sale.total_fils - prior_refunds)
    discount_ratio = (sale.total_fils / sale.subtotal_fils) if sale.subtotal_fils > 0 else 1.0

    line_map = {ln.id: ln for ln in sale.lines}
    total_refund = 0
    return_lines: list[SaleReturnLine] = []

    for rl in body.lines:
        if rl.qty <= 0:
            raise HTTPException(status_code=400, detail="Return quantity must be positive")
        sale_line = line_map.get(rl.sale_line_id)
        if not sale_line:
            raise HTTPException(status_code=404, detail=f"Sale line {rl.sale_line_id} not found")
        remaining = round(sale_line.qty - sale_line.returned_qty, 4)
        if rl.qty > remaining + 1e-6:
            raise HTTPException(status_code=400, detail=f"Return qty exceeds remaining qty ({remaining})")
        # Proportional refund net of invoice-level discount
        raw_refund = int(round((sale_line.line_total_fils / sale_line.qty) * rl.qty * discount_ratio))
        line_refund = min(raw_refund, max(0, max_remaining_refund - total_refund))
        sale_line.returned_qty = round(sale_line.returned_qty + rl.qty, 4)
        total_refund += line_refund
        return_lines.append(
            SaleReturnLine(
                sale_line_id=sale_line.id,
                item_id=sale_line.item_id,
                qty=rl.qty,
                refund_fils=line_refund,
            )
        )

    all_returned = all(ln.returned_qty >= ln.qty - 1e-6 for ln in sale.lines)
    if all_returned and return_lines and total_refund < max_remaining_refund:
        diff = max_remaining_refund - total_refund
        return_lines[-1].refund_fils += diff
        total_refund += diff

    ret = SaleReturn(
        return_no=_next_number(db, SaleReturn, SaleReturn.return_no, "RET"),
        sale_id=sale.id,
        branch_id=sale.branch_id,
        user_id=user.id,
        reason=body.reason.strip(),
        total_refund_fils=total_refund,
        refund_method=body.refund_method,
        restock_parts=body.restock_parts,
        lines=return_lines,
    )
    db.add(ret)
    db.flush()

    if body.restock_parts:
        orig_movements = (
            db.query(StockMovement)
            .filter(
                StockMovement.reference_type == "sale",
                StockMovement.reference_id == sale.id,
                StockMovement.movement_type == "sale_out",
            )
            .all()
        )
        for rl in return_lines:
            sale_line = line_map[rl.sale_line_id]
            if sale_line.item_type == "service":
                tag = f"(bundle: {sale_line.sku})"
                matched = [m for m in orig_movements if (m.notes or "").endswith(tag)]
                if matched:
                    ratio = rl.qty / sale_line.qty if sale_line.qty else 0.0
                    for m in matched:
                        part = db.query(Item).filter(Item.id == m.item_id).first()
                        if part:
                            adjust_stock(
                                db,
                                branch_id=sale.branch_id,
                                item=part,
                                qty_delta=abs(m.qty_delta) * ratio,
                                movement_type="return_in",
                                unit_cost_fils=m.unit_cost_fils,
                                reference_type="sale",
                                reference_id=sale.id,
                                notes=f"Return {ret.return_no} for {sale.invoice_no} {tag}",
                                user_id=user.id,
                            )
                    continue
            item = (
                db.query(Item)
                .options(joinedload(Item.bundle_parts).joinedload(ServiceBundleItem.part_item))
                .filter(Item.id == rl.item_id)
                .first()
            )
            if item:
                deduct_sale_item_stock(
                    db,
                    branch_id=sale.branch_id,
                    item=item,
                    qty=rl.qty,
                    sale_id=sale.id,
                    user_id=user.id,
                    direction=+1,
                    movement_type="return_in",
                    notes=f"Return {ret.return_no} for {sale.invoice_no}",
                )

    if body.refund_method == "credit" and sale.customer_id:
        cust = db.query(Customer).filter(Customer.id == sale.customer_id).first()
        if cust:
            cust.credit_balance_fils -= total_refund
            db.add(
                CustomerLedger(
                    customer_id=cust.id,
                    branch_id=sale.branch_id,
                    entry_type="refund",
                    amount_fils=-total_refund,
                    payment_method="credit",
                    reference=ret.return_no,
                    notes=f"Refund for {sale.invoice_no}",
                    user_id=user.id,
                )
            )

    sale.status = "refunded" if all_returned else "partial_refund"
    db.commit()
    return {
        "return_no": ret.return_no,
        "total_refund_fils": total_refund,
        "sale": get_sale(sale.id, db, user),
    }
