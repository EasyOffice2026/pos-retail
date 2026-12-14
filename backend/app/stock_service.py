from sqlalchemy.orm import Session

from app.models import BranchStock, Item, StockMovement


def get_or_create_stock(db: Session, branch_id: int, item_id: int) -> BranchStock:
    row = (
        db.query(BranchStock)
        .filter(BranchStock.branch_id == branch_id, BranchStock.item_id == item_id)
        .first()
    )
    if not row:
        row = BranchStock(branch_id=branch_id, item_id=item_id, qty=0.0)
        db.add(row)
        db.flush()
    return row


def adjust_stock(
    db: Session,
    *,
    branch_id: int,
    item: Item,
    qty_delta: float,
    movement_type: str,
    unit_cost_fils: int | None = None,
    reference_type: str = "",
    reference_id: int | None = None,
    notes: str = "",
    user_id: int | None = None,
    update_weighted_cost: bool = False,
) -> BranchStock:
    stock = get_or_create_stock(db, branch_id, item.id)
    cost = item.cost_fils if unit_cost_fils is None else unit_cost_fils

    if update_weighted_cost and qty_delta > 0:
        # Compute weighted average cost across total current stock of this item
        total_existing = sum(
            s.qty for s in db.query(BranchStock).filter(BranchStock.item_id == item.id).all()
        )
        effective_existing = max(0.0, total_existing)
        if effective_existing + qty_delta > 0:
            new_avg = (effective_existing * item.cost_fils + qty_delta * cost) / (effective_existing + qty_delta)
            item.cost_fils = int(round(new_avg))

    stock.qty = round(stock.qty + qty_delta, 4)
    db.add(
        StockMovement(
            branch_id=branch_id,
            item_id=item.id,
            movement_type=movement_type,
            qty_delta=round(qty_delta, 4),
            qty_after=stock.qty,
            unit_cost_fils=cost,
            reference_type=reference_type,
            reference_id=reference_id,
            notes=notes,
            user_id=user_id,
        )
    )
    return stock


def deduct_sale_item_stock(
    db: Session,
    *,
    branch_id: int,
    item: Item,
    qty: float,
    sale_id: int,
    user_id: int,
    direction: int = -1,
    movement_type: str = "sale_out",
    notes: str = "",
) -> None:
    """Deduct (direction=-1) or restock (direction=+1) a part, or bundled parts of a service package."""
    if item.item_type == "part":
        adjust_stock(
            db,
            branch_id=branch_id,
            item=item,
            qty_delta=direction * qty,
            movement_type=movement_type,
            unit_cost_fils=item.cost_fils,
            reference_type="sale",
            reference_id=sale_id,
            notes=notes,
            user_id=user_id,
        )
    elif item.item_type == "service" and item.bundle_parts:
        for bp in item.bundle_parts:
            part = bp.part_item
            if part and part.item_type == "part":
                adjust_stock(
                    db,
                    branch_id=branch_id,
                    item=part,
                    qty_delta=direction * (bp.qty * qty),
                    movement_type=movement_type,
                    unit_cost_fils=part.cost_fils,
                    reference_type="sale",
                    reference_id=sale_id,
                    notes=f"{notes} (bundle: {item.sku})".strip(),
                    user_id=user_id,
                )
