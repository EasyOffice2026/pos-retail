from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_roles
from app.database import get_db
from app.models import BranchStock, Category, Item, ServiceBundleItem, User

router = APIRouter(prefix="/api/catalog", tags=["catalog"])


class CategoryCreate(BaseModel):
    name_en: str
    name_ar: str
    item_type: str = "part"
    sort_order: int = 0


class BundlePartIn(BaseModel):
    part_item_id: int
    qty: float = 1.0


class ItemCreate(BaseModel):
    sku: str
    barcode: str | None = None
    name_en: str
    name_ar: str
    item_type: str = "part"  # part | service
    category_id: int | None = None
    brand: str = ""
    variant: str = ""
    unit: str = "pcs"
    cost_fils: int = 0
    price_fils: int = 0
    low_stock_threshold: float = 5.0
    bundle_parts: list[BundlePartIn] = []


class ItemUpdate(BaseModel):
    sku: str | None = None
    barcode: str | None = None
    name_en: str | None = None
    name_ar: str | None = None
    item_type: str | None = None
    category_id: int | None = None
    brand: str | None = None
    variant: str | None = None
    unit: str | None = None
    cost_fils: int | None = None
    price_fils: int | None = None
    low_stock_threshold: float | None = None
    is_active: bool | None = None
    bundle_parts: list[BundlePartIn] | None = None


def _serialize_item(item: Item, branch_qty: float | None = None) -> dict:
    return {
        "id": item.id,
        "sku": item.sku,
        "barcode": item.barcode,
        "name_en": item.name_en,
        "name_ar": item.name_ar,
        "item_type": item.item_type,
        "category_id": item.category_id,
        "category_name_en": item.category.name_en if item.category else None,
        "category_name_ar": item.category.name_ar if item.category else None,
        "brand": item.brand,
        "variant": item.variant,
        "unit": item.unit,
        "cost_fils": item.cost_fils,
        "price_fils": item.price_fils,
        "low_stock_threshold": item.low_stock_threshold,
        "is_active": item.is_active,
        "stock_qty": branch_qty if item.item_type == "part" else None,
        "is_low_stock": bool(
            item.item_type == "part"
            and branch_qty is not None
            and branch_qty <= item.low_stock_threshold
        ),
        "bundle_parts": [
            {
                "part_item_id": bp.part_item_id,
                "part_sku": bp.part_item.sku if bp.part_item else "",
                "part_name_en": bp.part_item.name_en if bp.part_item else "",
                "part_name_ar": bp.part_item.name_ar if bp.part_item else "",
                "qty": bp.qty,
            }
            for bp in item.bundle_parts
        ],
    }


@router.get("/categories")
def list_categories(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    rows = db.query(Category).filter(Category.is_active.is_(True)).order_by(Category.sort_order, Category.id).all()
    return [
        {
            "id": c.id,
            "name_en": c.name_en,
            "name_ar": c.name_ar,
            "item_type": c.item_type,
            "sort_order": c.sort_order,
        }
        for c in rows
    ]


@router.post("/categories")
def create_category(
    body: CategoryCreate,
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(["admin", "manager", "storekeeper"])),
):
    c = Category(
        name_en=body.name_en.strip(),
        name_ar=body.name_ar.strip(),
        item_type=body.item_type,
        sort_order=body.sort_order,
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    return {"id": c.id, "name_en": c.name_en, "name_ar": c.name_ar, "item_type": c.item_type, "sort_order": c.sort_order}


@router.get("/items")
def list_items(
    branch_id: int | None = Query(default=None),
    item_type: str | None = Query(default=None),
    category_id: int | None = Query(default=None),
    q: str | None = Query(default=None),
    include_inactive: bool = Query(default=False),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    effective_branch = branch_id or user.branch_id
    query = db.query(Item).options(
        joinedload(Item.category),
        joinedload(Item.bundle_parts).joinedload(ServiceBundleItem.part_item),
    )
    if not include_inactive:
        query = query.filter(Item.is_active.is_(True))
    if item_type in ("part", "service"):
        query = query.filter(Item.item_type == item_type)
    if category_id:
        query = query.filter(Item.category_id == category_id)
    items = query.order_by(Item.item_type, Item.name_en).all()

    if q and q.strip():
        needle = q.strip().lower()
        items = [
            it for it in items
            if needle in it.sku.lower()
            or (it.barcode and needle in it.barcode.lower())
            or needle in it.name_en.lower()
            or needle in it.name_ar.lower()
            or needle in (it.brand or "").lower()
            or needle in (it.variant or "").lower()
        ]

    stock_map: dict[int, float] = {}
    if effective_branch:
        for bs in db.query(BranchStock).filter(BranchStock.branch_id == effective_branch).all():
            stock_map[bs.item_id] = bs.qty

    return [_serialize_item(it, stock_map.get(it.id, 0.0) if effective_branch else None) for it in items]


@router.get("/items/lookup")
def lookup_by_code(
    code: str = Query(...),
    branch_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    c = code.strip()
    item = (
        db.query(Item)
        .options(joinedload(Item.category), joinedload(Item.bundle_parts).joinedload(ServiceBundleItem.part_item))
        .filter(Item.is_active.is_(True), (Item.barcode == c) | (Item.sku == c))
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Item not found for barcode/SKU")
    effective_branch = branch_id or user.branch_id
    qty = None
    if effective_branch:
        bs = db.query(BranchStock).filter(BranchStock.branch_id == effective_branch, BranchStock.item_id == item.id).first()
        qty = bs.qty if bs else 0.0
    return _serialize_item(item, qty)


@router.post("/items")
def create_item(
    body: ItemCreate,
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(["admin", "manager", "storekeeper"])),
):
    if body.item_type not in ("part", "service"):
        raise HTTPException(status_code=400, detail="item_type must be 'part' or 'service'")
    if db.query(Item).filter(Item.sku == body.sku.strip()).first():
        raise HTTPException(status_code=400, detail="SKU already exists")
    bc = body.barcode.strip() if body.barcode and body.barcode.strip() else None
    if bc and db.query(Item).filter(Item.barcode == bc).first():
        raise HTTPException(status_code=400, detail="Barcode already exists")

    item = Item(
        sku=body.sku.strip(),
        barcode=bc,
        name_en=body.name_en.strip(),
        name_ar=body.name_ar.strip(),
        item_type=body.item_type,
        category_id=body.category_id,
        brand=body.brand.strip(),
        variant=body.variant.strip(),
        unit=body.unit.strip() or ("pcs" if body.item_type == "part" else "job"),
        cost_fils=body.cost_fils,
        price_fils=body.price_fils,
        low_stock_threshold=body.low_stock_threshold if body.item_type == "part" else 0.0,
    )
    db.add(item)
    db.flush()

    if body.item_type == "service" and body.bundle_parts:
        for bp in body.bundle_parts:
            db.add(ServiceBundleItem(service_item_id=item.id, part_item_id=bp.part_item_id, qty=bp.qty))

    db.commit()
    db.refresh(item)
    return _serialize_item(item, 0.0 if item.item_type == "part" else None)


@router.patch("/items/{item_id}")
def update_item(
    item_id: int,
    body: ItemUpdate,
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(["admin", "manager", "storekeeper"])),
):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    data = body.model_dump(exclude_none=True)
    bundle_parts = data.pop("bundle_parts", None)
    if "barcode" in data and not data["barcode"]:
        data["barcode"] = None
    for k, v in data.items():
        setattr(item, k, v)
    if bundle_parts is not None and item.item_type == "service":
        db.query(ServiceBundleItem).filter(ServiceBundleItem.service_item_id == item.id).delete()
        for bp in bundle_parts:
            db.add(ServiceBundleItem(service_item_id=item.id, part_item_id=bp["part_item_id"], qty=bp["qty"]))
    db.commit()
    db.refresh(item)
    return _serialize_item(item)
