from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, joinedload

from app.auth import COST_ROLES, require_roles
from app.database import get_db
from app.models import (
    BranchStock,
    Customer,
    Item,
    PurchaseOrder,
    Sale,
    SaleReturn,
    User,
)

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.get("/summary")
def report_summary(
    branch_id: int | None = Query(default=None),
    days: int = Query(default=30, ge=1, le=365),
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(COST_ROLES)),  # shows cost and margin: not for cashiers
):
    since = datetime.now(timezone.utc) - timedelta(days=days)

    sale_q = (
        db.query(Sale)
        .options(joinedload(Sale.lines), joinedload(Sale.payments))
        .filter(Sale.status.in_(["completed", "partial_refund", "refunded"]), Sale.created_at >= since)
    )
    if branch_id:
        sale_q = sale_q.filter(Sale.branch_id == branch_id)
    sales = sale_q.all()

    ret_q = db.query(SaleReturn).filter(SaleReturn.created_at >= since)
    if branch_id:
        ret_q = ret_q.filter(SaleReturn.branch_id == branch_id)
    returns = ret_q.all()

    po_q = db.query(PurchaseOrder).filter(PurchaseOrder.status == "received", PurchaseOrder.created_at >= since)
    if branch_id:
        po_q = po_q.filter(PurchaseOrder.branch_id == branch_id)
    pos = po_q.all()

    held_q = db.query(Sale).filter(Sale.status == "held")
    if branch_id:
        held_q = held_q.filter(Sale.branch_id == branch_id)
    held_count = held_q.count()

    gross_sales = 0
    parts_sales = 0
    services_sales = 0
    total_cogs = 0
    by_method: dict[str, int] = {"cash": 0, "knet": 0, "link": 0, "card": 0, "credit": 0}
    item_perf: dict[int, dict] = {}

    for s in sales:
        gross_sales += s.total_fils
        for p in s.payments:
            by_method[p.method] = by_method.get(p.method, 0) + p.amount_fils
        if s.change_fils > 0:
            by_method["cash"] = max(0, by_method["cash"] - s.change_fils)
        for ln in s.lines:
            net_qty = max(0.0, ln.qty - ln.returned_qty)
            net_rev = int(round((ln.line_total_fils / ln.qty) * net_qty)) if ln.qty else 0
            cost = int(round(ln.unit_cost_fils * net_qty))
            total_cogs += cost
            if ln.item_type == "part":
                parts_sales += net_rev
            else:
                services_sales += net_rev
            rec = item_perf.setdefault(
                ln.item_id,
                {
                    "item_id": ln.item_id,
                    "sku": ln.sku,
                    "name_en": ln.item_name_en,
                    "name_ar": ln.item_name_ar,
                    "item_type": ln.item_type,
                    "qty_sold": 0.0,
                    "revenue_fils": 0,
                    "cost_fils": 0,
                },
            )
            rec["qty_sold"] = round(rec["qty_sold"] + net_qty, 4)
            rec["revenue_fils"] += net_rev
            rec["cost_fils"] += cost

    total_refunds = sum(r.total_refund_fils for r in returns)
    net_sales = gross_sales - total_refunds
    gross_profit = net_sales - total_cogs
    total_purchases = sum(po.total_fils for po in pos)

    # Stock valuation & low stock
    parts = db.query(Item).filter(Item.item_type == "part", Item.is_active.is_(True)).all()
    bs_q = db.query(BranchStock)
    if branch_id:
        bs_q = bs_q.filter(BranchStock.branch_id == branch_id)
    stock_map: dict[int, float] = {}
    for bs in bs_q.all():
        stock_map[bs.item_id] = stock_map.get(bs.item_id, 0.0) + bs.qty

    stock_valuation = 0
    low_stock_items = []
    for p in parts:
        qty = stock_map.get(p.id, 0.0)
        stock_valuation += int(round(max(0.0, qty) * p.cost_fils))
        if qty <= p.low_stock_threshold:
            low_stock_items.append(
                {
                    "item_id": p.id,
                    "sku": p.sku,
                    "name_en": p.name_en,
                    "name_ar": p.name_ar,
                    "qty": qty,
                    "threshold": p.low_stock_threshold,
                }
            )

    receivables = sum(c.credit_balance_fils for c in db.query(Customer).all() if c.credit_balance_fils > 0)
    top_items = sorted(item_perf.values(), key=lambda x: x["revenue_fils"], reverse=True)[:10]

    return {
        "days": days,
        "sales_count": len(sales),
        "held_jobs_count": held_count,
        "gross_sales_fils": gross_sales,
        "total_refunds_fils": total_refunds,
        "net_sales_fils": net_sales,
        "parts_sales_fils": parts_sales,
        "services_sales_fils": services_sales,
        "cogs_fils": total_cogs,
        "gross_profit_fils": gross_profit,
        "total_purchases_fils": total_purchases,
        "purchase_orders_received": len(pos),
        "stock_valuation_fils": stock_valuation,
        "low_stock_count": len(low_stock_items),
        "low_stock_items": low_stock_items[:15],
        "receivables_fils": receivables,
        "payments_by_method": by_method,
        "top_items": top_items,
    }
