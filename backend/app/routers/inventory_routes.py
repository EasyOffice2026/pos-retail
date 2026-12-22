from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, hide_costs_for, require_roles
from app.database import get_db
from app.models import (
    BranchStock,
    Item,
    StockCount,
    StockCountLine,
    StockMovement,
    StockTransfer,
    StockTransferLine,
    User,
)
from app.routers.catalog_routes import (
    _item_load_options,
    _serialize_fitment,
    item_matches_fitment_filters,
    resolve_vehicle_filter_hierarchy,
)
from app.stock_service import adjust_stock, get_or_create_stock

router = APIRouter(prefix="/api/inventory", tags=["inventory"])


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _next_no(db: Session, model, col, prefix: str) -> str:
    today = _utcnow().strftime("%Y%m%d")
    base = f"{prefix}-{today}-"
    cnt = db.query(model).filter(col.like(f"{base}%")).count()
    return f"{base}{cnt + 1:04d}"


class AdjustmentIn(BaseModel):
    branch_id: int | None = None
    item_id: int
    qty_delta: float
    notes: str = ""


class TransferLineIn(BaseModel):
    item_id: int
    qty: float


class TransferIn(BaseModel):
    from_branch_id: int
    to_branch_id: int
    notes: str = ""
    lines: list[TransferLineIn]


class CountLineIn(BaseModel):
    item_id: int
    counted_qty: float


class StockCountIn(BaseModel):
    branch_id: int | None = None
    notes: str = ""
    lines: list[CountLineIn]


@router.get("/stock")
def list_stock(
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
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    bid = branch_id or user.branch_id
    parts = (
        db.query(Item)
        .options(*_item_load_options())
        .filter(Item.item_type == "part", Item.is_active.is_(True))
        .order_by(Item.name_en)
        .all()
    )
    eff_origin_id, eff_make_id = resolve_vehicle_filter_hierarchy(db, origin_id, make_id, model_id)
    parts = [
        p
        for p in parts
        if item_matches_fitment_filters(
            p,
            origin_id=eff_origin_id,
            part_system_id=part_system_id,
            part_subsystem_id=part_subsystem_id,
            make_id=eff_make_id,
            model_id=model_id,
            year=year,
            part_grade=part_grade,
            include_universal=include_universal,
        )
    ]
    if q and q.strip():
        needle = q.strip().lower()
        parts = [
            p
            for p in parts
            if needle in p.sku.lower()
            or (p.barcode and needle in p.barcode.lower())
            or needle in p.name_en.lower()
            or needle in p.name_ar.lower()
            or needle in (p.brand or "").lower()
            or needle in (p.oem_number or "").lower()
            or needle in (p.shelf_location or "").lower()
        ]
    stock_map: dict[int, float] = {}
    if bid:
        for bs in db.query(BranchStock).filter(BranchStock.branch_id == bid).all():
            stock_map[bs.item_id] = bs.qty
    else:
        for bs in db.query(BranchStock).all():
            stock_map[bs.item_id] = stock_map.get(bs.item_id, 0.0) + bs.qty

    result = []
    for p in parts:
        qty = stock_map.get(p.id, 0.0)
        is_low = qty <= p.low_stock_threshold
        if low_only and not is_low:
            continue
        result.append(
            {
                "item_id": p.id,
                "sku": p.sku,
                "barcode": p.barcode,
                "name_en": p.name_en,
                "name_ar": p.name_ar,
                "category_name_en": p.category.name_en if p.category else "",
                "category_name_ar": p.category.name_ar if p.category else "",
                "part_system_id": p.part_system_id,
                "part_system_name_en": p.part_system.name_en if p.part_system else "",
                "part_system_name_ar": p.part_system.name_ar if p.part_system else "",
                "part_subsystem_id": p.part_subsystem_id,
                "part_subsystem_name_en": p.part_subsystem.name_en if p.part_subsystem else "",
                "part_subsystem_name_ar": p.part_subsystem.name_ar if p.part_subsystem else "",
                "oem_number": p.oem_number or "",
                "part_grade": p.part_grade or "oem",
                "shelf_location": p.shelf_location or "",
                "is_universal": bool(p.is_universal),
                "fitments": [_serialize_fitment(f) for f in p.fitments],
                "brand": p.brand,
                "variant": p.variant,
                "unit": p.unit,
                "qty": qty,
                "low_stock_threshold": p.low_stock_threshold,
                "is_low_stock": is_low,
                "cost_fils": p.cost_fils,
                "price_fils": p.price_fils,
                "valuation_fils": int(round(max(0.0, qty) * p.cost_fils)),
            }
        )
    return hide_costs_for(user, result)


@router.get("/movements")
def list_movements(
    branch_id: int | None = Query(default=None),
    item_id: int | None = Query(default=None),
    limit: int = Query(default=100, le=300),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    q = db.query(StockMovement).options(
        joinedload(StockMovement.branch),
        joinedload(StockMovement.item),
        joinedload(StockMovement.user),
    )
    if branch_id:
        q = q.filter(StockMovement.branch_id == branch_id)
    if item_id:
        q = q.filter(StockMovement.item_id == item_id)
    rows = q.order_by(StockMovement.created_at.desc()).limit(limit).all()
    return hide_costs_for(user, [
        {
            "id": m.id,
            "branch_id": m.branch_id,
            "branch_name_en": m.branch.name_en if m.branch else "",
            "branch_name_ar": m.branch.name_ar if m.branch else "",
            "item_id": m.item_id,
            "sku": m.item.sku if m.item else "",
            "item_name_en": m.item.name_en if m.item else "",
            "item_name_ar": m.item.name_ar if m.item else "",
            "movement_type": m.movement_type,
            "qty_delta": m.qty_delta,
            "qty_after": m.qty_after,
            "unit_cost_fils": m.unit_cost_fils,
            "notes": m.notes,
            "user_name": m.user.full_name if m.user else "",
            "created_at": m.created_at.isoformat(),
        }
        for m in rows
    ])


@router.post("/adjust")
def manual_adjustment(
    body: AdjustmentIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(["admin", "manager", "storekeeper"])),
):
    if body.qty_delta == 0:
        raise HTTPException(status_code=400, detail="qty_delta cannot be zero")
    bid = body.branch_id or user.branch_id
    if not bid:
        raise HTTPException(status_code=400, detail="branch_id is required")
    item = db.query(Item).filter(Item.id == body.item_id, Item.item_type == "part").first()
    if not item:
        raise HTTPException(status_code=404, detail="Part item not found")
    stock = adjust_stock(
        db,
        branch_id=bid,
        item=item,
        qty_delta=body.qty_delta,
        movement_type="adjustment",
        notes=body.notes.strip() or "Manual adjustment",
        user_id=user.id,
    )
    db.commit()
    return {"item_id": item.id, "branch_id": bid, "qty_after": stock.qty}


@router.get("/transfers")
def list_transfers(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    rows = (
        db.query(StockTransfer)
        .options(
            joinedload(StockTransfer.from_branch),
            joinedload(StockTransfer.to_branch),
            joinedload(StockTransfer.lines).joinedload(StockTransferLine.item),
        )
        .order_by(StockTransfer.created_at.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "id": t.id,
            "transfer_no": t.transfer_no,
            "from_branch_id": t.from_branch_id,
            "from_branch_en": t.from_branch.name_en if t.from_branch else "",
            "from_branch_ar": t.from_branch.name_ar if t.from_branch else "",
            "to_branch_id": t.to_branch_id,
            "to_branch_en": t.to_branch.name_en if t.to_branch else "",
            "to_branch_ar": t.to_branch.name_ar if t.to_branch else "",
            "status": t.status,
            "notes": t.notes,
            "created_at": t.created_at.isoformat(),
            "lines": [
                {
                    "item_id": ln.item_id,
                    "sku": ln.item.sku if ln.item else "",
                    "item_name_en": ln.item.name_en if ln.item else "",
                    "item_name_ar": ln.item.name_ar if ln.item else "",
                    "qty": ln.qty,
                }
                for ln in t.lines
            ],
        }
        for t in rows
    ]


@router.post("/transfers")
def create_transfer(
    body: TransferIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(["admin", "manager", "storekeeper"])),
):
    if body.from_branch_id == body.to_branch_id:
        raise HTTPException(status_code=400, detail="Source and destination branches must differ")
    if not body.lines:
        raise HTTPException(status_code=400, detail="At least one item is required")

    tr = StockTransfer(
        transfer_no=_next_no(db, StockTransfer, StockTransfer.transfer_no, "TRF"),
        from_branch_id=body.from_branch_id,
        to_branch_id=body.to_branch_id,
        status="completed",
        notes=body.notes.strip(),
        user_id=user.id,
        completed_at=_utcnow(),
    )
    db.add(tr)
    db.flush()

    for ln in body.lines:
        if ln.qty <= 0:
            raise HTTPException(status_code=400, detail="Transfer quantity must be positive")
        item = db.query(Item).filter(Item.id == ln.item_id, Item.item_type == "part").first()
        if not item:
            raise HTTPException(status_code=404, detail=f"Part item {ln.item_id} not found")
        db.add(StockTransferLine(transfer_id=tr.id, item_id=item.id, qty=ln.qty))
        adjust_stock(
            db,
            branch_id=body.from_branch_id,
            item=item,
            qty_delta=-ln.qty,
            movement_type="transfer_out",
            reference_type="transfer",
            reference_id=tr.id,
            notes=f"Transfer {tr.transfer_no}",
            user_id=user.id,
        )
        adjust_stock(
            db,
            branch_id=body.to_branch_id,
            item=item,
            qty_delta=ln.qty,
            movement_type="transfer_in",
            reference_type="transfer",
            reference_id=tr.id,
            notes=f"Transfer {tr.transfer_no}",
            user_id=user.id,
        )

    db.commit()
    return {"id": tr.id, "transfer_no": tr.transfer_no}


@router.post("/counts")
def submit_stock_count(
    body: StockCountIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(["admin", "manager", "storekeeper"])),
):
    bid = body.branch_id or user.branch_id
    if not bid:
        raise HTTPException(status_code=400, detail="branch_id is required")
    if not body.lines:
        raise HTTPException(status_code=400, detail="At least one counted item is required")

    sc = StockCount(
        count_no=_next_no(db, StockCount, StockCount.count_no, "CNT"),
        branch_id=bid,
        status="completed",
        notes=body.notes.strip(),
        user_id=user.id,
    )
    db.add(sc)
    db.flush()

    variances = []
    for ln in body.lines:
        item = db.query(Item).filter(Item.id == ln.item_id, Item.item_type == "part").first()
        if not item:
            continue
        stock = get_or_create_stock(db, bid, item.id)
        sys_qty = stock.qty
        var = round(ln.counted_qty - sys_qty, 4)
        db.add(
            StockCountLine(
                stock_count_id=sc.id,
                item_id=item.id,
                system_qty=sys_qty,
                counted_qty=ln.counted_qty,
                variance_qty=var,
            )
        )
        if abs(var) > 1e-6:
            adjust_stock(
                db,
                branch_id=bid,
                item=item,
                qty_delta=var,
                movement_type="count_variance",
                reference_type="stock_count",
                reference_id=sc.id,
                notes=f"Stock Count {sc.count_no}",
                user_id=user.id,
            )
            variances.append({"item_id": item.id, "sku": item.sku, "variance_qty": var})

    db.commit()
    return {"id": sc.id, "count_no": sc.count_no, "variances": variances}
