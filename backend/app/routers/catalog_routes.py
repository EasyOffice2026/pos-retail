from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, hide_costs_for, require_roles
from app.database import get_db
from app.models import (
    BranchStock,
    Category,
    Item,
    ItemFitment,
    PartSubsystem,
    PartSystem,
    ServiceBundleItem,
    User,
    VehicleMake,
    VehicleModel,
    VehicleOrigin,
)

router = APIRouter(prefix="/api/catalog", tags=["catalog"])


class CategoryCreate(BaseModel):
    name_en: str
    name_ar: str
    item_type: str = "part"
    sort_order: int = 0


class OriginCreate(BaseModel):
    code: str
    name_en: str
    name_ar: str
    sort_order: int = 10


class MakeCreate(BaseModel):
    origin_id: int
    name_en: str
    name_ar: str
    sort_order: int = 50


class ModelCreate(BaseModel):
    make_id: int
    name_en: str
    name_ar: str
    body_type: str | None = None  # one of BODY_TYPES; anything else is stored as empty


class ModelBodyTypeUpdate(BaseModel):
    body_type: str | None = None


# Body types that have their own Car Structure drawings (empty = the explorer uses sedan)
BODY_TYPES = ("sedan", "suv", "pickup", "hatchback", "van")


def _clean_body_type(value: str | None) -> str | None:
    value = (value or "").strip().lower()
    return value if value in BODY_TYPES else None


def _model_out(md: VehicleModel) -> dict:
    return {"id": md.id, "make_id": md.make_id, "name_en": md.name_en, "name_ar": md.name_ar, "body_type": md.body_type}


class PartSystemCreate(BaseModel):
    code: str
    name_en: str
    name_ar: str
    sort_order: int = 20


# Views of the interactive Car Structure diagram ("exterior" = the older general body view)
DIAGRAM_VIEWS = ("front", "rear", "left", "right", "exterior", "interior", "engine", "chassis")


class PartSubsystemCreate(BaseModel):
    part_system_id: int
    code: str
    name_en: str
    name_ar: str
    diagram_view: str = "engine"  # one of DIAGRAM_VIEWS
    hotspot_key: str = ""
    sort_order: int = 20


class BundlePartIn(BaseModel):
    part_item_id: int
    qty: float = 1.0


class FitmentIn(BaseModel):
    origin_id: int | None = None
    make_id: int | None = None
    model_id: int | None = None
    year_from: int | None = None
    year_to: int | None = None
    notes: str = ""


class ItemCreate(BaseModel):
    sku: str
    barcode: str | None = None
    name_en: str
    name_ar: str
    item_type: str = "part"  # part | service
    category_id: int | None = None
    part_system_id: int | None = None
    part_subsystem_id: int | None = None
    brand: str = ""
    variant: str = ""
    oem_number: str = ""
    part_grade: str = "oem"  # oem | aftermarket | used | universal
    shelf_location: str = ""
    is_universal: bool = False
    unit: str = "pcs"
    cost_fils: int = 0
    price_fils: int = 0
    low_stock_threshold: float = 5.0
    bundle_parts: list[BundlePartIn] = []
    fitments: list[FitmentIn] = []


class ItemUpdate(BaseModel):
    sku: str | None = None
    barcode: str | None = None
    name_en: str | None = None
    name_ar: str | None = None
    item_type: str | None = None
    category_id: int | None = None
    part_system_id: int | None = None
    part_subsystem_id: int | None = None
    brand: str | None = None
    variant: str | None = None
    oem_number: str | None = None
    part_grade: str | None = None
    shelf_location: str | None = None
    is_universal: bool | None = None
    unit: str | None = None
    cost_fils: int | None = None
    price_fils: int | None = None
    low_stock_threshold: float | None = None
    is_active: bool | None = None
    bundle_parts: list[BundlePartIn] | None = None
    fitments: list[FitmentIn] | None = None


def _resolve_fitment_ids(db: Session, f: FitmentIn) -> tuple[int | None, int | None, int | None, int | None, int | None]:
    origin_id = f.origin_id
    make_id = f.make_id
    model_id = f.model_id
    if model_id:
        md = db.query(VehicleModel).filter(VehicleModel.id == model_id).first()
        if not md:
            raise HTTPException(status_code=400, detail=f"Vehicle model {model_id} not found")
        make_id = md.make_id
    if make_id:
        mk = db.query(VehicleMake).filter(VehicleMake.id == make_id).first()
        if not mk:
            raise HTTPException(status_code=400, detail=f"Vehicle make {make_id} not found")
        origin_id = mk.origin_id
    if origin_id:
        og = db.query(VehicleOrigin).filter(VehicleOrigin.id == origin_id).first()
        if not og:
            raise HTTPException(status_code=400, detail=f"Vehicle origin {origin_id} not found")
    y_from = f.year_from
    y_to = f.year_to
    if y_from and not y_to:
        y_to = y_from
    elif y_to and not y_from:
        y_from = y_to
    if y_from and y_to and y_from > y_to:
        y_from, y_to = y_to, y_from
    return origin_id, make_id, model_id, y_from, y_to


def resolve_vehicle_filter_hierarchy(
    db: Session,
    origin_id: int | None = None,
    make_id: int | None = None,
    model_id: int | None = None,
) -> tuple[int | None, int | None]:
    """Derive effective (origin_id, make_id) from make_id/model_id so origin-wide & make-wide fitments match."""
    eff_make_id = make_id
    eff_origin_id = origin_id
    if model_id is not None and eff_make_id is None:
        md = db.query(VehicleModel).filter(VehicleModel.id == model_id).first()
        if md:
            eff_make_id = md.make_id
    if eff_make_id is not None and eff_origin_id is None:
        mk = db.query(VehicleMake).filter(VehicleMake.id == eff_make_id).first()
        if mk:
            eff_origin_id = mk.origin_id
    return eff_origin_id, eff_make_id


def item_matches_fitment_filters(
    item: Item,
    origin_id: int | None = None,
    part_system_id: int | None = None,
    part_subsystem_id: int | None = None,
    make_id: int | None = None,
    model_id: int | None = None,
    year: int | None = None,
    part_grade: str | None = None,
    include_universal: bool = True,
) -> bool:
    if part_system_id and item.part_system_id != part_system_id:
        return False
    if part_subsystem_id and item.part_subsystem_id != part_subsystem_id:
        return False
    if part_grade and (item.part_grade or "oem") != part_grade:
        return False
    has_vehicle_filter = any(v is not None for v in (origin_id, make_id, model_id, year))
    if not has_vehicle_filter:
        return True
    if item.item_type == "service":
        return True
    if item.is_universal:
        return include_universal
    for f in item.fitments:
        if origin_id is not None and f.origin_id != origin_id:
            continue
        if make_id is not None:
            is_origin_wide = f.make_id is None and origin_id is not None and f.origin_id == origin_id
            if f.make_id != make_id and not is_origin_wide:
                continue
        if model_id is not None:
            is_make_wide = f.model_id is None and make_id is not None and f.make_id == make_id
            is_origin_wide = f.model_id is None and f.make_id is None and origin_id is not None and f.origin_id == origin_id
            if f.model_id != model_id and not is_make_wide and not is_origin_wide:
                continue
        if year is not None:
            if f.year_from is not None and year < f.year_from:
                continue
            if f.year_to is not None and year > f.year_to:
                continue
        return True
    return False


def _serialize_fitment(f: ItemFitment) -> dict:
    return {
        "id": f.id,
        "origin_id": f.origin_id,
        "origin_name_en": f.origin.name_en if f.origin else None,
        "origin_name_ar": f.origin.name_ar if f.origin else None,
        "make_id": f.make_id,
        "make_name_en": f.make.name_en if f.make else None,
        "make_name_ar": f.make.name_ar if f.make else None,
        "model_id": f.model_id,
        "model_name_en": f.model.name_en if f.model else None,
        "model_name_ar": f.model.name_ar if f.model else None,
        "year_from": f.year_from,
        "year_to": f.year_to,
        "notes": f.notes or "",
    }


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
        "part_system_id": item.part_system_id,
        "part_system_code": item.part_system.code if item.part_system else None,
        "part_system_name_en": item.part_system.name_en if item.part_system else None,
        "part_system_name_ar": item.part_system.name_ar if item.part_system else None,
        "part_subsystem_id": item.part_subsystem_id,
        "part_subsystem_code": item.part_subsystem.code if item.part_subsystem else None,
        "part_subsystem_name_en": item.part_subsystem.name_en if item.part_subsystem else None,
        "part_subsystem_name_ar": item.part_subsystem.name_ar if item.part_subsystem else None,
        "part_subsystem_view": item.part_subsystem.diagram_view if item.part_subsystem else None,
        "brand": item.brand,
        "variant": item.variant,
        "oem_number": item.oem_number or "",
        "part_grade": item.part_grade or "oem",
        "shelf_location": item.shelf_location or "",
        "is_universal": bool(item.is_universal),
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
        "fitments": [_serialize_fitment(f) for f in item.fitments],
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


def _item_load_options():
    return (
        joinedload(Item.category),
        joinedload(Item.part_system),
        joinedload(Item.part_subsystem),
        joinedload(Item.fitments).joinedload(ItemFitment.origin),
        joinedload(Item.fitments).joinedload(ItemFitment.make),
        joinedload(Item.fitments).joinedload(ItemFitment.model),
        joinedload(Item.bundle_parts).joinedload(ServiceBundleItem.part_item),
    )


@router.get("/taxonomy")
def get_taxonomy(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    origins = db.query(VehicleOrigin).filter(VehicleOrigin.is_active.is_(True)).order_by(VehicleOrigin.sort_order, VehicleOrigin.id).all()
    makes = db.query(VehicleMake).filter(VehicleMake.is_active.is_(True)).order_by(VehicleMake.sort_order, VehicleMake.name_en).all()
    models = db.query(VehicleModel).filter(VehicleModel.is_active.is_(True)).order_by(VehicleModel.name_en).all()
    part_systems = db.query(PartSystem).filter(PartSystem.is_active.is_(True)).order_by(PartSystem.sort_order, PartSystem.id).all()
    part_subsystems = db.query(PartSubsystem).filter(PartSubsystem.is_active.is_(True)).order_by(PartSubsystem.diagram_view, PartSubsystem.sort_order, PartSubsystem.id).all()
    return {
        "origins": [{"id": o.id, "code": o.code, "name_en": o.name_en, "name_ar": o.name_ar} for o in origins],
        "makes": [{"id": m.id, "origin_id": m.origin_id, "name_en": m.name_en, "name_ar": m.name_ar} for m in makes],
        "models": [_model_out(md) for md in models],
        "part_systems": [{"id": ps.id, "code": ps.code, "name_en": ps.name_en, "name_ar": ps.name_ar} for ps in part_systems],
        "part_subsystems": [
            {
                "id": sub.id,
                "part_system_id": sub.part_system_id,
                "code": sub.code,
                "name_en": sub.name_en,
                "name_ar": sub.name_ar,
                "diagram_view": sub.diagram_view,
                "hotspot_key": sub.hotspot_key,
            }
            for sub in part_subsystems
        ],
        "years": list(range(2026, 2009, -1)),
    }


@router.post("/taxonomy/origins")
def create_origin(
    body: OriginCreate,
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(["admin", "manager", "storekeeper"])),
):
    code = body.code.strip().upper()
    if not code or db.query(VehicleOrigin).filter(VehicleOrigin.code == code).first():
        raise HTTPException(status_code=400, detail="Origin code invalid or already exists")
    o = VehicleOrigin(code=code, name_en=body.name_en.strip(), name_ar=body.name_ar.strip(), sort_order=body.sort_order)
    db.add(o)
    db.commit()
    db.refresh(o)
    return {"id": o.id, "code": o.code, "name_en": o.name_en, "name_ar": o.name_ar}


@router.post("/taxonomy/makes")
def create_make(
    body: MakeCreate,
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(["admin", "manager", "storekeeper"])),
):
    if not db.query(VehicleOrigin).filter(VehicleOrigin.id == body.origin_id).first():
        raise HTTPException(status_code=400, detail="Origin not found")
    m = VehicleMake(origin_id=body.origin_id, name_en=body.name_en.strip(), name_ar=body.name_ar.strip(), sort_order=body.sort_order)
    db.add(m)
    db.commit()
    db.refresh(m)
    return {"id": m.id, "origin_id": m.origin_id, "name_en": m.name_en, "name_ar": m.name_ar}


@router.post("/taxonomy/models")
def create_model(
    body: ModelCreate,
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(["admin", "manager", "storekeeper"])),
):
    if not db.query(VehicleMake).filter(VehicleMake.id == body.make_id).first():
        raise HTTPException(status_code=400, detail="Make not found")
    md = VehicleModel(
        make_id=body.make_id,
        name_en=body.name_en.strip(),
        name_ar=body.name_ar.strip(),
        body_type=_clean_body_type(body.body_type),
    )
    db.add(md)
    db.commit()
    db.refresh(md)
    return _model_out(md)


@router.patch("/taxonomy/models/{model_id}")
def update_model_body_type(
    model_id: int,
    body: ModelBodyTypeUpdate,
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(["admin", "manager", "storekeeper"])),
):
    md = db.query(VehicleModel).filter(VehicleModel.id == model_id).first()
    if not md:
        raise HTTPException(status_code=404, detail="Model not found")
    md.body_type = _clean_body_type(body.body_type)
    db.commit()
    db.refresh(md)
    return _model_out(md)


@router.post("/taxonomy/part-systems")
def create_part_system(
    body: PartSystemCreate,
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(["admin", "manager", "storekeeper"])),
):
    code = body.code.strip().lower().replace(" ", "_")
    if not code or db.query(PartSystem).filter(PartSystem.code == code).first():
        raise HTTPException(status_code=400, detail="Part system code invalid or already exists")
    ps = PartSystem(code=code, name_en=body.name_en.strip(), name_ar=body.name_ar.strip(), sort_order=body.sort_order)
    db.add(ps)
    db.commit()
    db.refresh(ps)
    return {"id": ps.id, "code": ps.code, "name_en": ps.name_en, "name_ar": ps.name_ar}


@router.post("/taxonomy/part-subsystems")
def create_part_subsystem(
    body: PartSubsystemCreate,
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(["admin", "manager", "storekeeper"])),
):
    if not db.query(PartSystem).filter(PartSystem.id == body.part_system_id).first():
        raise HTTPException(status_code=400, detail="Part system not found")
    code = body.code.strip().lower().replace(" ", "_")
    if not code or db.query(PartSubsystem).filter(PartSubsystem.code == code).first():
        raise HTTPException(status_code=400, detail="Part subsystem code invalid or already exists")
    view = body.diagram_view if body.diagram_view in DIAGRAM_VIEWS else "engine"
    sub = PartSubsystem(
        part_system_id=body.part_system_id,
        code=code,
        name_en=body.name_en.strip(),
        name_ar=body.name_ar.strip(),
        diagram_view=view,
        hotspot_key=body.hotspot_key.strip() or code,
        sort_order=body.sort_order,
    )
    db.add(sub)
    db.commit()
    db.refresh(sub)
    return {
        "id": sub.id,
        "part_system_id": sub.part_system_id,
        "code": sub.code,
        "name_en": sub.name_en,
        "name_ar": sub.name_ar,
        "diagram_view": sub.diagram_view,
        "hotspot_key": sub.hotspot_key,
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
    origin_id: int | None = Query(default=None),
    part_system_id: int | None = Query(default=None),
    part_subsystem_id: int | None = Query(default=None),
    make_id: int | None = Query(default=None),
    model_id: int | None = Query(default=None),
    year: int | None = Query(default=None),
    part_grade: str | None = Query(default=None),
    include_universal: bool = Query(default=True),
    q: str | None = Query(default=None),
    include_inactive: bool = Query(default=False),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    effective_branch = branch_id or user.branch_id
    query = db.query(Item).options(*_item_load_options())
    if not include_inactive:
        query = query.filter(Item.is_active.is_(True))
    if item_type in ("part", "service"):
        query = query.filter(Item.item_type == item_type)
    if category_id:
        query = query.filter(Item.category_id == category_id)
    items = query.order_by(Item.item_type, Item.name_en).all()

    eff_origin_id, eff_make_id = resolve_vehicle_filter_hierarchy(db, origin_id, make_id, model_id)
    items = [
        it
        for it in items
        if item_matches_fitment_filters(
            it,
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
        items = [
            it
            for it in items
            if needle in it.sku.lower()
            or (it.barcode and needle in it.barcode.lower())
            or needle in it.name_en.lower()
            or needle in it.name_ar.lower()
            or needle in (it.brand or "").lower()
            or needle in (it.variant or "").lower()
            or needle in (it.oem_number or "").lower()
            or needle in (it.shelf_location or "").lower()
        ]

    stock_map: dict[int, float] = {}
    if effective_branch:
        for bs in db.query(BranchStock).filter(BranchStock.branch_id == effective_branch).all():
            stock_map[bs.item_id] = bs.qty

    return hide_costs_for(user, [_serialize_item(it, stock_map.get(it.id, 0.0) if effective_branch else None) for it in items])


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
        .options(*_item_load_options())
        .filter(Item.is_active.is_(True), (Item.barcode == c) | (Item.sku == c))
        .first()
    )
    if not item:
        item = (
            db.query(Item)
            .options(*_item_load_options())
            .filter(Item.is_active.is_(True), Item.oem_number == c)
            .first()
        )
    if not item:
        raise HTTPException(status_code=404, detail="Item not found for barcode/SKU/OEM")
    effective_branch = branch_id or user.branch_id
    qty = None
    if effective_branch:
        bs = db.query(BranchStock).filter(BranchStock.branch_id == effective_branch, BranchStock.item_id == item.id).first()
        qty = bs.qty if bs else 0.0
    return hide_costs_for(user, _serialize_item(item, qty))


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

    resolved_system_id = body.part_system_id
    if body.part_subsystem_id and not resolved_system_id:
        sub_obj = db.query(PartSubsystem).filter(PartSubsystem.id == body.part_subsystem_id).first()
        if sub_obj:
            resolved_system_id = sub_obj.part_system_id

    item = Item(
        sku=body.sku.strip(),
        barcode=bc,
        name_en=body.name_en.strip(),
        name_ar=body.name_ar.strip(),
        item_type=body.item_type,
        category_id=body.category_id,
        part_system_id=resolved_system_id,
        part_subsystem_id=body.part_subsystem_id,
        brand=body.brand.strip(),
        variant=body.variant.strip(),
        oem_number=body.oem_number.strip(),
        part_grade=body.part_grade.strip() or "oem",
        shelf_location=body.shelf_location.strip(),
        is_universal=body.is_universal,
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

    if body.item_type == "part" and body.fitments:
        for f in body.fitments:
            oid, mkid, mdid, yf, yt = _resolve_fitment_ids(db, f)
            if oid or mkid or mdid or yf or yt:
                db.add(
                    ItemFitment(
                        item_id=item.id,
                        origin_id=oid,
                        make_id=mkid,
                        model_id=mdid,
                        year_from=yf,
                        year_to=yt,
                        notes=f.notes.strip(),
                    )
                )

    db.commit()
    item = db.query(Item).options(*_item_load_options()).filter(Item.id == item.id).first()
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
    data = body.model_dump(exclude_unset=True)
    bundle_parts = data.pop("bundle_parts", None)
    fitments = data.pop("fitments", None)
    if "barcode" in data and not data["barcode"]:
        data["barcode"] = None
    if "part_system_id" in data and data["part_system_id"] is None and "part_subsystem_id" not in data:
        data["part_subsystem_id"] = None
    for k, v in data.items():
        setattr(item, k, v)
    if item.part_subsystem_id and not item.part_system_id:
        sub_obj = db.query(PartSubsystem).filter(PartSubsystem.id == item.part_subsystem_id).first()
        if sub_obj:
            item.part_system_id = sub_obj.part_system_id
    if bundle_parts is not None and item.item_type == "service":
        db.query(ServiceBundleItem).filter(ServiceBundleItem.service_item_id == item.id).delete()
        for bp in bundle_parts:
            db.add(ServiceBundleItem(service_item_id=item.id, part_item_id=bp["part_item_id"], qty=bp["qty"]))
    if fitments is not None and item.item_type == "part":
        db.query(ItemFitment).filter(ItemFitment.item_id == item.id).delete()
        for f_dict in fitments:
            f_in = FitmentIn(**f_dict)
            oid, mkid, mdid, yf, yt = _resolve_fitment_ids(db, f_in)
            if oid or mkid or mdid or yf or yt:
                db.add(
                    ItemFitment(
                        item_id=item.id,
                        origin_id=oid,
                        make_id=mkid,
                        model_id=mdid,
                        year_from=yf,
                        year_to=yt,
                        notes=f_in.notes.strip(),
                    )
                )
    db.commit()
    item = db.query(Item).options(*_item_load_options()).filter(Item.id == item.id).first()
    return _serialize_item(item)
