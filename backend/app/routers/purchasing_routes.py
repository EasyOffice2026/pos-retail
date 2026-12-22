from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload

from app.auth import COST_ROLES, get_current_user, require_roles
from app.database import get_db
from app.models import Item, PurchaseOrder, PurchaseOrderLine, Supplier, User
from app.stock_service import adjust_stock

router = APIRouter(prefix="/api/purchasing", tags=["purchasing"])


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _next_po_number(db: Session) -> str:
    today = _utcnow().strftime("%Y%m%d")
    base = f"PO-{today}-"
    cnt = db.query(PurchaseOrder).filter(PurchaseOrder.po_number.like(f"{base}%")).count()
    return f"{base}{cnt + 1:04d}"


class SupplierCreate(BaseModel):
    name: str
    phone: str = ""
    email: str = ""
    address: str = ""
    notes: str = ""


class POLineIn(BaseModel):
    item_id: int
    qty_ordered: float
    unit_cost_fils: int


class POCreate(BaseModel):
    supplier_id: int
    branch_id: int | None = None
    supplier_invoice_no: str = ""
    notes: str = ""
    receive_immediately: bool = False
    lines: list[POLineIn]


class ReceivePOIn(BaseModel):
    supplier_invoice_no: str = ""
    notes: str = ""


def _serialize_po(po: PurchaseOrder) -> dict:
    return {
        "id": po.id,
        "po_number": po.po_number,
        "supplier_id": po.supplier_id,
        "supplier_name": po.supplier.name if po.supplier else "",
        "branch_id": po.branch_id,
        "branch_name_en": po.branch.name_en if po.branch else "",
        "branch_name_ar": po.branch.name_ar if po.branch else "",
        "status": po.status,
        "supplier_invoice_no": po.supplier_invoice_no,
        "notes": po.notes,
        "total_fils": po.total_fils,
        "created_at": po.created_at.isoformat(),
        "received_at": po.received_at.isoformat() if po.received_at else None,
        "lines": [
            {
                "id": ln.id,
                "item_id": ln.item_id,
                "sku": ln.item.sku if ln.item else "",
                "item_name_en": ln.item.name_en if ln.item else "",
                "item_name_ar": ln.item.name_ar if ln.item else "",
                "qty_ordered": ln.qty_ordered,
                "qty_received": ln.qty_received,
                "unit_cost_fils": ln.unit_cost_fils,
                "line_total_fils": ln.line_total_fils,
            }
            for ln in po.lines
        ],
    }


@router.get("/suppliers")
def list_suppliers(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    rows = db.query(Supplier).filter(Supplier.is_active.is_(True)).order_by(Supplier.name).all()
    return [
        {"id": s.id, "name": s.name, "phone": s.phone, "email": s.email, "address": s.address, "notes": s.notes}
        for s in rows
    ]


@router.post("/suppliers")
def create_supplier(
    body: SupplierCreate,
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(["admin", "manager", "storekeeper"])),
):
    s = Supplier(
        name=body.name.strip(),
        phone=body.phone.strip(),
        email=body.email.strip(),
        address=body.address.strip(),
        notes=body.notes.strip(),
    )
    db.add(s)
    db.commit()
    db.refresh(s)
    return {"id": s.id, "name": s.name, "phone": s.phone, "email": s.email, "address": s.address, "notes": s.notes}


@router.get("/orders")
def list_purchase_orders(
    branch_id: int | None = Query(default=None),
    status: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(COST_ROLES)),  # purchase costs: not for cashiers
):
    q = db.query(PurchaseOrder).options(
        joinedload(PurchaseOrder.supplier),
        joinedload(PurchaseOrder.branch),
        joinedload(PurchaseOrder.lines).joinedload(PurchaseOrderLine.item),
    )
    if branch_id:
        q = q.filter(PurchaseOrder.branch_id == branch_id)
    if status:
        q = q.filter(PurchaseOrder.status == status)
    return [_serialize_po(po) for po in q.order_by(PurchaseOrder.created_at.desc()).limit(100).all()]


def _apply_po_receipt(db: Session, po: PurchaseOrder, user_id: int) -> None:
    for ln in po.lines:
        item = db.query(Item).filter(Item.id == ln.item_id).first()
        if not item:
            continue
        ln.qty_received = ln.qty_ordered
        adjust_stock(
            db,
            branch_id=po.branch_id,
            item=item,
            qty_delta=ln.qty_ordered,
            movement_type="purchase_in",
            unit_cost_fils=ln.unit_cost_fils,
            reference_type="purchase_order",
            reference_id=po.id,
            notes=f"GRN {po.po_number}" + (f" / Inv {po.supplier_invoice_no}" if po.supplier_invoice_no else ""),
            user_id=user_id,
            update_weighted_cost=True,
        )
    po.status = "received"
    po.received_at = _utcnow()


@router.post("/orders")
def create_purchase_order(
    body: POCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(["admin", "manager", "storekeeper"])),
):
    if not body.lines:
        raise HTTPException(status_code=400, detail="Purchase order requires at least one item")
    bid = body.branch_id or user.branch_id
    if not bid:
        raise HTTPException(status_code=400, detail="branch_id is required")

    po_lines: list[PurchaseOrderLine] = []
    total = 0
    for ln in body.lines:
        if ln.qty_ordered <= 0 or ln.unit_cost_fils < 0:
            raise HTTPException(status_code=400, detail="Invalid quantity or cost")
        item = db.query(Item).filter(Item.id == ln.item_id, Item.item_type == "part").first()
        if not item:
            raise HTTPException(status_code=400, detail=f"Part item {ln.item_id} not found")
        line_total = int(round(ln.qty_ordered * ln.unit_cost_fils))
        total += line_total
        po_lines.append(
            PurchaseOrderLine(
                item_id=item.id,
                qty_ordered=ln.qty_ordered,
                unit_cost_fils=ln.unit_cost_fils,
                line_total_fils=line_total,
            )
        )

    po = PurchaseOrder(
        po_number=_next_po_number(db),
        supplier_id=body.supplier_id,
        branch_id=bid,
        user_id=user.id,
        status="ordered",
        supplier_invoice_no=body.supplier_invoice_no.strip(),
        notes=body.notes.strip(),
        total_fils=total,
        lines=po_lines,
    )
    db.add(po)
    db.flush()

    if body.receive_immediately:
        _apply_po_receipt(db, po, user.id)

    db.commit()
    po = (
        db.query(PurchaseOrder)
        .options(
            joinedload(PurchaseOrder.supplier),
            joinedload(PurchaseOrder.branch),
            joinedload(PurchaseOrder.lines).joinedload(PurchaseOrderLine.item),
        )
        .filter(PurchaseOrder.id == po.id)
        .first()
    )
    return _serialize_po(po)


@router.post("/orders/{po_id}/receive")
def receive_purchase_order(
    po_id: int,
    body: ReceivePOIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(["admin", "manager", "storekeeper"])),
):
    po = (
        db.query(PurchaseOrder)
        .options(
            joinedload(PurchaseOrder.supplier),
            joinedload(PurchaseOrder.branch),
            joinedload(PurchaseOrder.lines).joinedload(PurchaseOrderLine.item),
        )
        .filter(PurchaseOrder.id == po_id)
        .first()
    )
    if not po:
        raise HTTPException(status_code=404, detail="Purchase order not found")
    if po.status == "received":
        raise HTTPException(status_code=400, detail="Purchase order already received")
    if po.status == "cancelled":
        raise HTTPException(status_code=400, detail="Cannot receive a cancelled PO")

    if body.supplier_invoice_no.strip():
        po.supplier_invoice_no = body.supplier_invoice_no.strip()
    if body.notes.strip():
        po.notes = (po.notes + "\n" + body.notes.strip()).strip()

    _apply_po_receipt(db, po, user.id)
    db.commit()
    db.refresh(po)
    return _serialize_po(po)
