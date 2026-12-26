import csv
import io
from datetime import date, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app
from app.seed import seed_demo_data


@pytest.fixture()
def client(tmp_path: Path):
    db_url = f"sqlite:///{tmp_path / 'test.db'}"
    test_engine = create_engine(db_url, connect_args={"check_same_thread": False}, future=True)

    @event.listens_for(test_engine, "connect")
    def _pragma(dbapi_connection, _record):
        cur = dbapi_connection.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    TestingSession = sessionmaker(bind=test_engine, autoflush=False, autocommit=False, future=True)
    Base.metadata.create_all(bind=test_engine)

    db = TestingSession()
    try:
        seed_demo_data(db)
    finally:
        db.close()

    def _override_db():
        s = TestingSession()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _override_db
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()
        test_engine.dispose()


def _auth_header(client: TestClient, username: str = "admin", password: str = "admin123") -> dict:
    r = client.post("/api/auth/login", json={"username": username, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_full_garage_pos_purchasing_and_inventory_flow(client: TestClient):
    headers = _auth_header(client)

    # PIN login works for cashier
    pin_r = client.post("/api/auth/pin-login", json={"pin_code": "1234"})
    assert pin_r.status_code == 200
    assert pin_r.json()["user"]["username"] == "cashier"

    # Branches & catalog seeded
    branches = client.get("/api/branches", headers=headers).json()
    assert len(branches) == 2
    b1, b2 = branches[0]["id"], branches[1]["id"]

    # Barcode lookup
    oil = client.get(f"/api/catalog/items/lookup?code=629100000101&branch_id={b1}", headers=headers).json()
    assert oil["sku"] == "OIL-5W30-4L"
    initial_oil_qty = oil["stock_qty"]

    items = client.get(f"/api/catalog/items?branch_id={b1}", headers=headers).json()
    srv_pkg = next(i for i in items if i["sku"] == "SRV-OIL-PKG")
    brake_pads = next(i for i in items if i["sku"] == "BRK-PAD-FRT")
    initial_pads_qty = brake_pads["stock_qty"]

    # Open cashier shift
    shift = client.post("/api/pos/shifts/open", headers=headers, json={"branch_id": b1, "opening_cash_fils": 50000}).json()
    assert shift["status"] == "open"

    # Get seeded customer & vehicle
    custs = client.get("/api/customers", headers=headers).json()
    cust = custs[0]
    veh = cust["vehicles"][0]

    # Hold/park a garage job ticket (1x oil change package + 1x front brake pads)
    held = client.post(
        "/api/pos/tickets/hold",
        headers=headers,
        json={
            "branch_id": b1,
            "customer_id": cust["id"],
            "vehicle_id": veh["id"],
            "odometer": 45000,
            "ticket_notes": "Bay 2 - 45k service",
            "lines": [
                {"item_id": srv_pkg["id"], "qty": 1},
                {"item_id": brake_pads["id"], "qty": 1},
            ],
        },
    ).json()
    assert held["status"] == "held"
    assert held["total_fils"] == 18000 + 18500  # 36.500 KWD

    # Checkout held job with split payment: 20 KWD cash + 10 KWD KNET + 6.500 KWD credit
    sale = client.post(
        "/api/pos/checkout",
        headers=headers,
        json={
            "sale_id": held["id"],
            "payments": [
                {"method": "cash", "amount_fils": 20000},
                {"method": "knet", "amount_fils": 10000, "reference": "KN-991"},
                {"method": "credit", "amount_fils": 6500},
            ],
        },
    ).json()
    assert sale["status"] == "completed"
    assert sale["invoice_no"].startswith("INV-")

    # Verify stock deducted for standalone part AND bundled part of service package!
    oil_after = client.get(f"/api/catalog/items/lookup?code=OIL-5W30-4L&branch_id={b1}", headers=headers).json()
    pads_after = client.get(f"/api/catalog/items/lookup?code=BRK-PAD-FRT&branch_id={b1}", headers=headers).json()
    assert oil_after["stock_qty"] == initial_oil_qty - 1
    assert pads_after["stock_qty"] == initial_pads_qty - 1

    # Verify customer credit balance & record payment
    hist = client.get(f"/api/customers/{cust['id']}/history", headers=headers).json()
    assert hist["customer"]["credit_balance_fils"] == 6500
    pay_res = client.post(
        f"/api/customers/{cust['id']}/payments",
        headers=headers,
        json={"amount_fils": 6500, "payment_method": "knet", "branch_id": b1},
    ).json()
    assert pay_res["credit_balance_fils"] == 0

    # Partial return of brake pads with restocking
    pad_line = next(ln for ln in sale["lines"] if ln["sku"] == "BRK-PAD-FRT")
    ret = client.post(
        f"/api/pos/sales/{sale['id']}/return",
        headers=headers,
        json={
            "reason": "Wrong fitment",
            "refund_method": "cash",
            "restock_parts": True,
            "lines": [{"sale_line_id": pad_line["id"], "qty": 1}],
        },
    ).json()
    assert ret["total_refund_fils"] == 18500
    assert ret["sale"]["status"] == "partial_refund"
    pads_restocked = client.get(f"/api/catalog/items/lookup?code=BRK-PAD-FRT&branch_id={b1}", headers=headers).json()
    assert pads_restocked["stock_qty"] == initial_pads_qty

    # Close shift and check expected cash: 50000 opening + 20000 cash sale - 18500 cash refund = 51500
    closed = client.post(
        f"/api/pos/shifts/{shift['id']}/close",
        headers=headers,
        json={"closing_cash_fils": 51500},
    ).json()
    assert closed["status"] == "closed"
    assert closed["expected_cash_fils"] == 51500
    assert closed["variance_fils"] == 0

    # Purchasing: create & receive PO, check stock increase
    sups = client.get("/api/purchasing/suppliers", headers=headers).json()
    po = client.post(
        "/api/purchasing/orders",
        headers=headers,
        json={
            "supplier_id": sups[0]["id"],
            "branch_id": b1,
            "supplier_invoice_no": "SUP-101",
            "receive_immediately": True,
            "lines": [{"item_id": oil["id"], "qty_ordered": 10, "unit_cost_fils": 8000}],
        },
    ).json()
    assert po["status"] == "received"
    oil_after_po = client.get(f"/api/catalog/items/lookup?code=OIL-5W30-4L&branch_id={b1}", headers=headers).json()
    assert oil_after_po["stock_qty"] == initial_oil_qty - 1 + 10

    # Multi-branch stock transfer
    tr = client.post(
        "/api/inventory/transfers",
        headers=headers,
        json={"from_branch_id": b1, "to_branch_id": b2, "lines": [{"item_id": oil["id"], "qty": 3}]},
    )
    assert tr.status_code == 200
    oil_b1_after_tr = client.get(f"/api/catalog/items/lookup?code=OIL-5W30-4L&branch_id={b1}", headers=headers).json()
    assert oil_b1_after_tr["stock_qty"] == initial_oil_qty - 1 + 10 - 3

    # Reports summary
    rep = client.get(f"/api/reports/summary?branch_id={b1}&days=30", headers=headers).json()
    assert rep["sales_count"] == 1
    assert rep["services_sales_fils"] == 18000
    assert rep["total_purchases_fils"] == 80000
    assert rep["stock_valuation_fils"] > 0


def test_automotive_taxonomy_and_bidirectional_fitment(client):
    r = client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    assert r.status_code == 200
    headers = {"Authorization": f"Bearer {r.json()['access_token']}"}

    tax = client.get("/api/catalog/taxonomy", headers=headers).json()
    origin_codes = {o["code"]: o["id"] for o in tax["origins"]}
    sys_codes = {s["code"]: s["id"] for s in tax["part_systems"]}
    assert {"JP", "US", "DE", "KR", "CN"}.issubset(origin_codes.keys())
    assert {"engine", "gear", "chassis", "interior", "exterior"}.issubset(sys_codes.keys())

    toyota = next(m for m in tax["makes"] if m["name_en"] == "Toyota")
    camry = next(md for md in tax["models"] if md["make_id"] == toyota["id"] and md["name_en"] == "Camry")
    gmc = next(m for m in tax["makes"] if m["name_en"] == "GMC")
    yukon = next(md for md in tax["models"] if md["make_id"] == gmc["id"] and md["name_en"] == "Yukon")

    # 1. Origin -> System -> Make -> Year lookup (American -> Chassis -> GMC -> 2024)
    us_chassis = client.get(
        f"/api/catalog/items?item_type=part&origin_id={origin_codes['US']}&part_system_id={sys_codes['chassis']}&make_id={gmc['id']}&year=2024&include_universal=false",
        headers=headers,
    ).json()
    assert any(i["sku"] == "CHS-ARM-GMC" for i in us_chassis)
    assert all(i["sku"] != "FLT-OIL-TOY" for i in us_chassis)

    # 2. Reverse order: Year -> Make -> Model -> System (2023 -> Toyota -> Camry -> Engine)
    jp_engine = client.get(
        f"/api/inventory/stock?year=2023&make_id={toyota['id']}&model_id={camry['id']}&part_system_id={sys_codes['engine']}&include_universal=false",
        headers=headers,
    ).json()
    assert any(i["sku"] == "FLT-OIL-TOY" for i in jp_engine)

    # 3. Create a new part with OEM #, Grade, Shelf Bin, and multi-vehicle fitment, then lookup by OEM #
    created = client.post(
        "/api/catalog/items",
        headers=headers,
        json={
            "sku": "ENG-ALT-2025",
            "name_en": "Alternator 150A",
            "name_ar": "دينمو شحن 150 أمبير",
            "item_type": "part",
            "part_system_id": sys_codes["engine"],
            "oem_number": "27060-25010",
            "part_grade": "oem",
            "shelf_location": "H-02-1",
            "cost_fils": 45000,
            "price_fils": 68000,
            "fitments": [
                {"make_id": toyota["id"], "model_id": camry["id"], "year_from": 2022, "year_to": 2026},
                {"make_id": gmc["id"], "model_id": yukon["id"], "year_from": 2024, "year_to": 2026},
            ],
        },
    )
    assert created.status_code == 200
    body = created.json()
    assert len(body["fitments"]) == 2
    assert body["oem_number"] == "27060-25010"
    assert body["shelf_location"] == "H-02-1"

    looked_up = client.get("/api/catalog/items/lookup?code=27060-25010", headers=headers)
    assert looked_up.status_code == 200
    assert looked_up.json()["sku"] == "ENG-ALT-2025"

    # 4. Origin-wide fitment (All Japanese cars) matches when filtering by Toyota or Toyota Camry, not GMC
    origin_wide = client.post(
        "/api/catalog/items",
        headers=headers,
        json={
            "sku": "ELC-FUSE-JP",
            "name_en": "Japanese Micro Fuse Kit",
            "name_ar": "طقم فيوزات ياباني",
            "item_type": "part",
            "part_system_id": sys_codes["electrical"],
            "cost_fils": 1500,
            "price_fils": 3000,
            "fitments": [{"origin_id": origin_codes["JP"]}],
        },
    )
    assert origin_wide.status_code == 200
    by_toyota = client.get(
        f"/api/catalog/items?item_type=part&make_id={toyota['id']}&model_id={camry['id']}&include_universal=false",
        headers=headers,
    ).json()
    assert any(i["sku"] == "ELC-FUSE-JP" for i in by_toyota)
    by_gmc = client.get(
        f"/api/inventory/stock?make_id={gmc['id']}&include_universal=false",
        headers=headers,
    ).json()
    assert all(i["sku"] != "ELC-FUSE-JP" for i in by_gmc)

    # 5. Interactive Car Structure sub-assemblies (Exterior, Interior, Engine, Chassis)
    subs = tax["part_subsystems"]
    views = {s["diagram_view"] for s in subs}
    assert {"exterior", "interior", "engine", "chassis"}.issubset(views)
    eng_oil = next(s for s in subs if s["code"] == "eng_oil_filters")
    oil_items = client.get(f"/api/catalog/items?item_type=part&part_subsystem_id={eng_oil['id']}", headers=headers).json()
    assert any(i["sku"] == "FLT-OIL-TOY" for i in oil_items)
    assert all(i["part_subsystem_id"] == eng_oil["id"] for i in oil_items)

    ext_head = next(s for s in subs if s["code"] == "ext_headlights")
    ext_stock = client.get(f"/api/inventory/stock?part_subsystem_id={ext_head['id']}", headers=headers).json()
    assert any(i["sku"] == "EXT-HDL-TLC" for i in ext_stock)


def test_car_explorer_zone_stock_status_per_branch(client):
    """The Car Structure parts panel reads stock_qty / is_low_stock / low_stock_threshold per zone and branch."""
    headers = _auth_header(client)
    branches = client.get("/api/branches", headers=headers).json()
    b1, b2 = branches[0]["id"], branches[1]["id"]
    subs = {s["code"]: s for s in client.get("/api/catalog/taxonomy", headers=headers).json()["part_subsystems"]}

    def zone_parts(code: str, branch_id: int) -> dict[str, dict]:
        rows = client.get(
            f"/api/catalog/items?item_type=part&part_subsystem_id={subs[code]['id']}&branch_id={branch_id}",
            headers=headers,
        ).json()
        assert rows, f"zone {code} has no parts"
        assert all(r["part_subsystem_id"] == subs[code]["id"] for r in rows)
        return {r["sku"]: r for r in rows}

    # In stock: front brake pads, 14 at branch 1 (threshold 5), 6 at branch 2
    pads_b1 = zone_parts("chs_brakes_front", b1)["BRK-PAD-FRT"]
    assert pads_b1["stock_qty"] == 14
    assert pads_b1["is_low_stock"] is False
    assert pads_b1["shelf_location"] == "B-01-1"
    assert pads_b1["oem_number"] == "04465-33480"
    assert pads_b1["price_fils"] == 18500
    assert zone_parts("chs_brakes_front", b2)["BRK-PAD-FRT"]["stock_qty"] == 6

    # Low: spark plugs, 4 at branch 1 with threshold 6
    plugs = zone_parts("eng_ignition_fuel", b1)["SPK-IRID-4"]
    assert plugs["stock_qty"] == 4
    assert plugs["low_stock_threshold"] == 6
    assert plugs["is_low_stock"] is True

    # Out of stock: take all spark plugs off the shelf at branch 1; branch 2 keeps its 3
    adj = client.post(
        "/api/inventory/adjust",
        headers=headers,
        json={"branch_id": b1, "item_id": plugs["id"], "qty_delta": -4, "notes": "test: empty shelf"},
    )
    assert adj.status_code == 200, adj.text
    plugs_out = zone_parts("eng_ignition_fuel", b1)["SPK-IRID-4"]
    assert plugs_out["stock_qty"] == 0
    assert plugs_out["is_low_stock"] is True
    assert zone_parts("eng_ignition_fuel", b2)["SPK-IRID-4"]["stock_qty"] == 3


NEW_BODY_ZONES = {
    "front": ["frt_windshield", "frt_hood", "frt_headlight_l", "frt_headlight_r", "frt_grille", "frt_fog_l", "frt_fog_r", "frt_bumper"],
    "rear": ["rer_glass", "rer_trunk", "rer_taillight_l", "rer_taillight_r", "rer_bumper", "rer_exhaust", "rer_cargo_bed"],
    "left": ["lft_mirror", "lft_fender_front", "lft_door_front", "lft_door_rear", "lft_quarter", "bdy_fuel_door"],
    "right": ["rgt_mirror", "rgt_fender_front", "rgt_door_front", "rgt_door_rear", "rgt_quarter"],
}
OLD_EXTERIOR_ZONES = ["ext_headlights", "ext_grille_bumper", "ext_hood_fenders", "ext_mirrors_glass", "ext_rear_tail"]


def test_finer_body_zones_per_view(client):
    headers = _auth_header(client)
    subs = client.get("/api/catalog/taxonomy", headers=headers).json()["part_subsystems"]
    by_code = {s["code"]: s for s in subs}

    # New zones exist in their own views, with both languages and a hotspot key
    for view, codes in NEW_BODY_ZONES.items():
        for code in codes:
            s = by_code[code]
            assert s["diagram_view"] == view
            assert s["hotspot_key"] == code
            assert s["name_en"] and s["name_ar"]
        # API order inside a view = the diagram numbering, so it must follow the seed order
        assert [s["code"] for s in subs if s["diagram_view"] == view] == codes

    assert (by_code["rer_cargo_bed"]["name_en"], by_code["rer_cargo_bed"]["name_ar"]) == ("Cargo Bed", "الحوض")

    # Old coarse zones are untouched, so existing items stay linked
    for code in OLD_EXTERIOR_ZONES:
        assert by_code[code]["diagram_view"] == "exterior"

    # Demo parts in the new zones, with stock per branch (mirror: 1 on shelf, threshold 2 -> low)
    b1 = client.get("/api/branches", headers=headers).json()[0]["id"]
    mirror_zone = by_code["lft_mirror"]["id"]
    rows = client.get(f"/api/catalog/items?part_subsystem_id={mirror_zone}&branch_id={b1}", headers=headers).json()
    mirror = next(r for r in rows if r["sku"] == "EXT-MIR-CAM-L")
    assert mirror["stock_qty"] == 1
    assert mirror["is_low_stock"] is True
    assert mirror["part_subsystem_view"] == "left"

    # New views are accepted when staff add a zone by hand
    sys_id = next(s["part_system_id"] for s in subs if s["code"] == "frt_bumper")
    created = client.post(
        "/api/catalog/taxonomy/part-subsystems",
        headers=headers,
        json={"part_system_id": sys_id, "code": "frt_tow_hook", "name_en": "Tow Hook Cover", "name_ar": "غطاء خطاف السحب", "diagram_view": "front"},
    )
    assert created.status_code == 200, created.text
    assert created.json()["diagram_view"] == "front"


def test_seed_upgrades_an_old_database_without_breaking_links(tmp_path: Path):
    """Simulate the live DB (no demo data) that only has the old zones, then restart = run the seed again."""
    from app.models import Item, PartSubsystem
    from app.seed import seed_automotive_taxonomy

    eng = create_engine(f"sqlite:///{tmp_path / 'old.db'}", future=True)
    Base.metadata.create_all(bind=eng)
    Session = sessionmaker(bind=eng, future=True)
    new_codes = [c for codes in NEW_BODY_ZONES.values() for c in codes]

    with Session() as db:
        seed_automotive_taxonomy(db, backfill_demo_parts=False)
        # Make it look like the database from before this change
        db.query(PartSubsystem).filter(PartSubsystem.code.in_(new_codes)).delete(synchronize_session=False)
        old_zone = db.query(PartSubsystem).filter(PartSubsystem.code == "ext_hood_fenders").one()
        item = Item(sku="REAL-DOOR-1", name_en="Door", name_ar="باب", part_subsystem_id=old_zone.id, part_system_id=old_zone.part_system_id)
        db.add(item)
        db.commit()
        old_ids = {s.code: s.id for s in db.query(PartSubsystem).all()}
        item_id = item.id

    # Restart #1: new zones are added, nothing old changes
    with Session() as db:
        seed_automotive_taxonomy(db, backfill_demo_parts=False)
        after = {s.code: s for s in db.query(PartSubsystem).all()}
        assert set(new_codes) <= after.keys()
        assert {c: after[c].id for c in old_ids} == old_ids
        assert after["ext_hood_fenders"].diagram_view == "exterior"
        assert db.get(Item, item_id).part_subsystem_id == old_ids["ext_hood_fenders"]
        count = len(after)

    # Restart #2: idempotent, no duplicates
    with Session() as db:
        seed_automotive_taxonomy(db, backfill_demo_parts=False)
        assert db.query(PartSubsystem).count() == count
    eng.dispose()


def test_vehicle_model_body_type_for_car_explorer(client):
    headers = _auth_header(client)
    tax = client.get("/api/catalog/taxonomy", headers=headers).json()
    makes = {m["id"]: m["name_en"] for m in tax["makes"]}
    body = {(makes[md["make_id"]], md["name_en"]): md["body_type"] for md in tax["models"]}
    assert body[("Toyota", "Camry")] == "sedan"
    assert body[("Toyota", "Land Cruiser")] == "suv"
    assert body[("Toyota", "Hilux")] == "pickup"

    toyota_id = next(i for i, n in makes.items() if n == "Toyota")
    r = client.post(
        "/api/catalog/taxonomy/models",
        json={"make_id": toyota_id, "name_en": "Hiace", "name_ar": "هايس", "body_type": "Van"},
        headers=headers,
    )
    assert r.status_code == 200, r.text
    assert r.json()["body_type"] == "van"
    model_id = r.json()["id"]

    # Unknown values are stored as empty (the explorer then uses the sedan drawing)
    r = client.post(
        "/api/catalog/taxonomy/models",
        json={"make_id": toyota_id, "name_en": "Odd", "name_ar": "غريب", "body_type": "boat"},
        headers=headers,
    )
    assert r.json()["body_type"] is None

    r = client.patch(f"/api/catalog/taxonomy/models/{model_id}", json={"body_type": "hatchback"}, headers=headers)
    assert r.status_code == 200 and r.json()["body_type"] == "hatchback"
    assert client.patch("/api/catalog/taxonomy/models/999999", json={"body_type": "van"}, headers=headers).status_code == 404

    cashier = _auth_header(client, "cashier", "cashier123")
    assert client.patch(f"/api/catalog/taxonomy/models/{model_id}", json={"body_type": "van"}, headers=cashier).status_code == 403


def test_change_body_type_of_an_existing_model_from_the_catalog_screen(client):
    """Catalog > taxonomy > Model: the list of existing models saves each change with PATCH, then reloads the taxonomy."""
    headers = _auth_header(client)
    storekeeper = _auth_header(client, "storekeeper", "store123")
    tax = client.get("/api/catalog/taxonomy", headers=headers).json()
    nissan_id = next(m["id"] for m in tax["makes"] if m["name_en"] == "Nissan")
    created = client.post(
        "/api/catalog/taxonomy/models",
        json={"make_id": nissan_id, "name_en": "Navara", "name_ar": "نافارا"},
        headers=headers,
    ).json()
    assert created["body_type"] is None  # added earlier without a body type: the explorer shows the sedan

    def body_in_list() -> str | None:
        models = client.get("/api/catalog/taxonomy", headers=storekeeper).json()["models"]
        return next(md["body_type"] for md in models if md["id"] == created["id"])

    # Storekeepers manage the catalog too, so they may set it
    r = client.patch(f"/api/catalog/taxonomy/models/{created['id']}", json={"body_type": "pickup"}, headers=storekeeper)
    assert r.status_code == 200, r.text
    assert body_in_list() == "pickup"

    # "Not set" in the screen sends null: back to the sedan drawings
    r = client.patch(f"/api/catalog/taxonomy/models/{created['id']}", json={"body_type": None}, headers=storekeeper)
    assert r.status_code == 200 and r.json()["body_type"] is None
    assert body_in_list() is None


def test_body_type_column_is_added_to_an_old_database_and_never_overwritten(tmp_path: Path):
    """Live DB from before this change has no body_type column. Restart = add column + run the seed."""
    from sqlalchemy import text

    from app.main import _ensure_item_taxonomy_columns
    from app.models import VehicleMake, VehicleModel
    from app.seed import seed_automotive_taxonomy

    eng = create_engine(f"sqlite:///{tmp_path / 'old.db'}", future=True)
    Base.metadata.create_all(bind=eng)
    Session = sessionmaker(bind=eng, future=True)
    with Session() as db:
        seed_automotive_taxonomy(db, backfill_demo_parts=False)
        model_count = db.query(VehicleModel).count()
    with eng.begin() as conn:
        conn.execute(text("ALTER TABLE vehicle_models DROP COLUMN body_type"))

    # Restart #1: the column comes back and built-in models get their body type
    _ensure_item_taxonomy_columns(eng)
    _ensure_item_taxonomy_columns(eng)  # running it twice is harmless
    with Session() as db:
        seed_automotive_taxonomy(db, backfill_demo_parts=False)

    def camry(db):
        return (
            db.query(VehicleModel)
            .join(VehicleMake, VehicleMake.id == VehicleModel.make_id)
            .filter(VehicleMake.name_en == "Toyota", VehicleModel.name_en == "Camry")
            .one()
        )

    with Session() as db:
        assert db.query(VehicleModel).count() == model_count
        assert camry(db).body_type == "sedan"
        # A garage changes it by hand
        camry(db).body_type = "hatchback"
        db.commit()

    # Restart #2: the garage's choice is kept (both changed and cleared to None)
    with Session() as db:
        seed_automotive_taxonomy(db, backfill_demo_parts=False)
    with Session() as db:
        assert camry(db).body_type == "hatchback"
        camry(db).body_type = None
        db.commit()
    with Session() as db:
        seed_automotive_taxonomy(db, backfill_demo_parts=False)
    with Session() as db:
        assert camry(db).body_type is None
        assert db.query(VehicleModel).count() == model_count
    eng.dispose()


def test_demo_login_accounts_only_when_demo_mode_is_on(client, monkeypatch):
    import importlib

    from app import config

    # Off by default: no DEMO_MODE setting means no demo accounts
    monkeypatch.delenv("DEMO_MODE", raising=False)
    importlib.reload(config)
    assert config.DEMO_MODE is False
    assert client.get("/api/auth/demo-accounts").status_code == 404

    # On a demo system the login screen gets the 4 demo accounts, and each one signs in
    monkeypatch.setattr(config, "DEMO_MODE", True)
    r = client.get("/api/auth/demo-accounts")
    assert r.status_code == 200
    accounts = r.json()
    assert {a["role"] for a in accounts} == {"admin", "manager", "cashier", "storekeeper"}
    for a in accounts:
        assert client.post("/api/auth/login", json={"username": a["username"], "password": a["password"]}).status_code == 200


def test_cashier_cannot_see_reports_purchase_orders_or_costs(client):
    cashier = _auth_header(client, "cashier", "cashier123")
    manager = _auth_header(client, "manager", "manager123")
    b1 = client.get("/api/branches", headers=manager).json()[0]["id"]
    cost_keys = {"cost_fils", "unit_cost_fils", "valuation_fils"}

    # Dashboard / Reports and purchase orders: blocked for cashiers, open for managers
    assert client.get(f"/api/reports/summary?branch_id={b1}", headers=cashier).status_code == 403
    assert client.get(f"/api/reports/summary?branch_id={b1}", headers=manager).status_code == 200
    assert client.get("/api/purchasing/orders", headers=cashier).status_code == 403
    assert client.get("/api/purchasing/orders", headers=manager).status_code == 200

    # Parts list, barcode lookup, stock and stock history: no cost for cashiers
    items_c = client.get(f"/api/catalog/items?branch_id={b1}", headers=cashier).json()
    items_m = client.get(f"/api/catalog/items?branch_id={b1}", headers=manager).json()
    assert items_c and all(not (cost_keys & set(i)) for i in items_c)
    assert all("cost_fils" in i for i in items_m)
    oil_c = client.get(f"/api/catalog/items/lookup?code=OIL-5W30-4L&branch_id={b1}", headers=cashier).json()
    assert oil_c["sku"] == "OIL-5W30-4L" and "cost_fils" not in oil_c
    stock_c = client.get(f"/api/inventory/stock?branch_id={b1}", headers=cashier).json()
    assert stock_c and all(not (cost_keys & set(r)) for r in stock_c)
    assert "valuation_fils" in client.get(f"/api/inventory/stock?branch_id={b1}", headers=manager).json()[0]
    moves_c = client.get(f"/api/inventory/movements?branch_id={b1}", headers=cashier).json()
    assert moves_c and all("unit_cost_fils" not in m for m in moves_c)

    # A cashier sale: the invoice and the sales list show no unit cost; the manager still sees it
    sale = client.post(
        "/api/pos/checkout",
        headers=cashier,
        json={"branch_id": b1, "lines": [{"item_id": oil_c["id"], "qty": 1}], "payments": [{"method": "cash", "amount_fils": 11500}]},
    )
    assert sale.status_code == 200, sale.text
    assert all("unit_cost_fils" not in ln for ln in sale.json()["lines"])
    sale_id = sale.json()["id"]
    assert all("unit_cost_fils" not in ln for ln in client.get(f"/api/pos/sales/{sale_id}", headers=cashier).json()["lines"])
    assert all("unit_cost_fils" in ln for ln in client.get(f"/api/pos/sales/{sale_id}", headers=manager).json()["lines"])
    for s in client.get("/api/pos/sales", headers=cashier).json():
        assert all("unit_cost_fils" not in ln for ln in s.get("lines", []))


def test_selling_more_than_in_stock_is_allowed_by_default_and_a_manager_can_block_it(client):
    admin = _auth_header(client)
    manager = _auth_header(client, "manager", "manager123")
    cashier = _auth_header(client, "cashier", "cashier123")
    b1 = client.get("/api/branches", headers=admin).json()[0]["id"]

    def lookup(code: str) -> dict:
        return client.get(f"/api/catalog/items/lookup?code={code}&branch_id={b1}", headers=admin).json()

    def sell(headers: dict, item_id: int, qty: float, price: int):
        return client.post(
            "/api/pos/checkout",
            headers=headers,
            json={"branch_id": b1, "lines": [{"item_id": item_id, "qty": qty}], "payments": [{"method": "cash", "amount_fils": int(price * qty)}]},
        )

    plugs = lookup("SPK-IRID-4")  # 4 sets in the main branch
    assert plugs["stock_qty"] == 4

    # Default (no row saved yet): allowed, as before. The sale goes through and stock goes below zero
    assert client.get("/api/settings", headers=cashier).json() == {"allow_sell_beyond_stock": True}
    assert sell(cashier, plugs["id"], 5, plugs["price_fils"]).status_code == 200
    assert lookup("SPK-IRID-4")["stock_qty"] == -1

    # Only an admin or manager can change the setting
    assert client.patch("/api/settings", headers=cashier, json={"allow_sell_beyond_stock": False}).status_code == 403
    r = client.patch("/api/settings", headers=manager, json={"allow_sell_beyond_stock": False})
    assert r.status_code == 200 and r.json() == {"allow_sell_beyond_stock": False}

    # Blocked: clear message, no sale saved, stock unchanged
    sales_before = len(client.get("/api/pos/sales?limit=200", headers=admin).json())
    r = sell(cashier, plugs["id"], 1, plugs["price_fils"])
    assert r.status_code == 400
    assert "Not enough stock" in r.json()["detail"] and "SPK-IRID-4" in r.json()["detail"]
    assert lookup("SPK-IRID-4")["stock_qty"] == -1
    assert len(client.get("/api/pos/sales?limit=200", headers=admin).json()) == sales_before

    # Selling exactly what is on the shelf is still fine
    pads = lookup("BRK-PAD-FRT")
    assert sell(cashier, pads["id"], pads["stock_qty"], pads["price_fils"]).status_code == 200
    assert lookup("BRK-PAD-FRT")["stock_qty"] == 0

    # Parts inside a service package count too (oil change package uses 1 oil + 1 filter)
    pkg = lookup("SRV-OIL-PKG")
    oil_qty = lookup("OIL-5W30-4L")["stock_qty"]
    r = sell(cashier, pkg["id"], oil_qty + 1, pkg["price_fils"])
    assert r.status_code == 400 and "OIL-5W30-4L" in r.json()["detail"]

    # Turned back on by the admin: allowed again
    client.patch("/api/settings", headers=admin, json={"allow_sell_beyond_stock": True})
    assert sell(cashier, plugs["id"], 1, plugs["price_fils"]).status_code == 200


def test_admin_edits_a_users_password_pin_and_active_without_seeing_the_old_ones(client):
    admin = _auth_header(client)
    users = client.get("/api/users", headers=admin).json()
    cashier = next(u for u in users if u["username"] == "cashier")
    me = next(u for u in users if u["username"] == "admin")
    # The user list never carries a password, hash or PIN
    for u in users:
        assert not {"password", "password_hash", "pin_code", "pin"} & set(u)

    # Only an admin may edit users
    mgr = _auth_header(client, "manager", "manager123")
    assert client.patch(f"/api/users/{cashier['id']}", headers=mgr, json={"password": "x" * 8}).status_code == 403

    # New password and PIN: the old ones stop working, the new ones work
    r = client.patch(f"/api/users/{cashier['id']}", headers=admin, json={"password": "new-pass-77", "pin_code": " 5678 "})
    assert r.status_code == 200 and r.json()["has_pin"] is True
    assert not {"password", "password_hash", "pin_code"} & set(r.json())
    assert client.post("/api/auth/login", json={"username": "cashier", "password": "cashier123"}).status_code == 401
    assert client.post("/api/auth/login", json={"username": "cashier", "password": "new-pass-77"}).status_code == 200
    assert client.post("/api/auth/pin-login", json={"pin_code": "1234"}).status_code == 401
    assert client.post("/api/auth/pin-login", json={"pin_code": "5678"}).json()["user"]["username"] == "cashier"

    # A PIN must be digits and not used by another user; a password at least 6 characters
    assert client.patch(f"/api/users/{cashier['id']}", headers=admin, json={"pin_code": "1111"}).status_code == 400
    assert client.patch(f"/api/users/{cashier['id']}", headers=admin, json={"pin_code": "12a4"}).status_code == 400
    assert client.patch(f"/api/users/{cashier['id']}", headers=admin, json={"password": "abc"}).status_code == 400
    # Saving the same PIN again for the same user is fine
    assert client.patch(f"/api/users/{cashier['id']}", headers=admin, json={"pin_code": "5678"}).status_code == 200

    # Turned off: can't log in any more, and an open session stops working
    cashier_token = _auth_header(client, "cashier", "new-pass-77")
    r = client.patch(f"/api/users/{cashier['id']}", headers=admin, json={"is_active": False})
    assert r.status_code == 200 and r.json()["is_active"] is False
    assert client.post("/api/auth/login", json={"username": "cashier", "password": "new-pass-77"}).status_code == 401
    assert client.post("/api/auth/pin-login", json={"pin_code": "5678"}).status_code == 401
    assert client.get("/api/branches", headers=cashier_token).status_code == 401
    # Turned back on
    assert client.patch(f"/api/users/{cashier['id']}", headers=admin, json={"is_active": True}).json()["is_active"] is True
    assert client.post("/api/auth/login", json={"username": "cashier", "password": "new-pass-77"}).status_code == 200

    # The admin can't lock themself out
    assert client.patch(f"/api/users/{me['id']}", headers=admin, json={"is_active": False}).status_code == 400


def _read_csv(resp) -> list[list[str]]:
    assert resp.status_code == 200, resp.text
    assert resp.headers["content-type"].startswith("text/csv")
    assert "attachment" in resp.headers["content-disposition"]
    raw = resp.content
    assert raw.startswith(b"\xef\xbb\xbf")  # UTF-8 BOM, so Excel shows Arabic correctly
    return list(csv.reader(io.StringIO(raw[3:].decode("utf-8"))))


def test_csv_export_never_gives_cashiers_costs_and_sales_reports_are_admin_manager_only(client):
    admin = _auth_header(client)
    manager = _auth_header(client, "manager", "manager123")
    cashier = _auth_header(client, "cashier", "cashier123")
    store = _auth_header(client, "storekeeper", "store123")
    b1 = client.get("/api/branches", headers=admin).json()[0]["id"]
    cost_headers = {"Cost (KWD)", "Avg cost (KWD)", "Valuation (KWD)", "التكلفة (د.ك)", "متوسط التكلفة (د.ك)", "قيمة المخزون (د.ك)"}

    # Parts list: the cashier gets no cost column (both languages), the manager does
    for lang in ("en", "ar"):
        rows = _read_csv(client.get(f"/api/export/parts.csv?branch_id={b1}&lang={lang}", headers=cashier))
        assert not cost_headers & set(rows[0])
        assert all(len(r) == len(rows[0]) for r in rows) and len(rows) > 10
    rows = _read_csv(client.get(f"/api/export/parts.csv?branch_id={b1}", headers=manager))
    assert "Cost (KWD)" in rows[0]

    # Stock per branch: no average cost or valuation for the cashier; the storekeeper sees them
    rows = _read_csv(client.get(f"/api/export/stock.csv?branch_id={b1}", headers=cashier))
    assert not cost_headers & set(rows[0])
    assert all(len(r) == len(rows[0]) for r in rows)
    rows = _read_csv(client.get(f"/api/export/stock.csv?branch_id={b1}", headers=store))
    assert {"Avg cost (KWD)", "Valuation (KWD)"} <= set(rows[0])
    # One quantity column per branch
    branches = client.get("/api/branches", headers=admin).json()
    assert sum(1 for h in rows[0] if h.startswith("Qty: ")) == len(branches) + 1  # + all branches
    plugs = next(r for r in rows if r[0] == "SPK-IRID-4")
    assert plugs[rows[0].index(f"Qty: {branches[0]['name_en']}")] == "4"
    assert plugs[rows[0].index("Qty: All branches")] == str(
        sum(int(float(plugs[rows[0].index(f"Qty: {b['name_en']}")])) for b in branches)
    )

    # Sales and reports: admin and manager only
    today = date.today().isoformat()
    for path in (f"/api/export/sales.csv?date_from={today}&date_to={today}", "/api/export/report.csv?days=30"):
        assert client.get(path, headers=cashier).status_code == 403
        assert client.get(path, headers=store).status_code == 403
        assert client.get(path).status_code == 401
        assert client.get(path, headers=manager).status_code == 200
        assert client.get(path, headers=admin).status_code == 200


def test_csv_export_keeps_arabic_text_and_filters_sales_by_date(client):
    admin = _auth_header(client)
    cashier = _auth_header(client, "cashier", "cashier123")
    b1 = client.get("/api/branches", headers=admin).json()[0]["id"]
    plugs = client.get(f"/api/catalog/items/lookup?code=SPK-IRID-4&branch_id={b1}", headers=admin).json()
    assert any("\u0600" <= ch <= "\u06ff" for ch in plugs["name_ar"])  # the demo part has an Arabic name

    # Parts list in Arabic: Arabic headers and the exact Arabic part name
    rows = _read_csv(client.get(f"/api/export/parts.csv?branch_id={b1}&lang=ar", headers=cashier))
    assert "الاسم (عربي)" in rows[0] and "السعر (د.ك)" in rows[0]
    row = next(r for r in rows if r[0] == "SPK-IRID-4")
    assert row[rows[0].index("الاسم (عربي)")] == plugs["name_ar"]
    assert row[rows[0].index("المخزون")] == "4"

    # A part name typed as a formula is written as text, never as an Excel formula
    r = client.post("/api/catalog/items", headers=admin, json={"sku": "CSV-TEST-1", "name_en": "=1+2", "name_ar": "قطعة اختبار", "price_fils": 1500})
    assert r.status_code == 200, r.text
    row = next(r for r in _read_csv(client.get("/api/export/parts.csv?q=CSV-TEST", headers=admin)) if r[0] == "CSV-TEST-1")
    assert row[2] == "'=1+2" and row[3] == "قطعة اختبار"

    # A sale today shows in today's invoices, in Arabic, with KWD amounts
    sale = client.post(
        "/api/pos/checkout",
        headers=cashier,
        json={"branch_id": b1, "lines": [{"item_id": plugs["id"], "qty": 1}], "payments": [{"method": "cash", "amount_fils": plugs["price_fils"]}]},
    )
    assert sale.status_code == 200, sale.text
    inv = sale.json()["invoice_no"]
    today = date.today()
    rng = f"date_from={(today - timedelta(days=1)).isoformat()}&date_to={(today + timedelta(days=1)).isoformat()}"
    rows = _read_csv(client.get(f"/api/export/sales.csv?{rng}&lang=ar", headers=admin))
    assert rows[0][0] == "رقم الفاتورة"
    row = next(r for r in rows if r[0] == inv)
    assert row[rows[0].index("الحالة")] == "مكتمل"
    assert row[rows[0].index("الإجمالي (د.ك)")] == f"{plugs['price_fils'] / 1000:.3f}"
    assert "نقدي" in row[rows[0].index("طرق الدفع")]

    # Invoice lines: the Arabic part name, cost and margin (admin/manager file)
    rows = _read_csv(client.get(f"/api/export/sales.csv?{rng}&lines=true", headers=admin))
    line = next(r for r in rows if r[0] == inv and r[4] == "SPK-IRID-4")
    assert line[rows[0].index("Name (AR)")] == plugs["name_ar"]
    assert "Unit cost (KWD)" in rows[0] and "Margin (KWD)" in rows[0]

    # A date range in the past does not include today's sale; a reversed range is refused
    old = (today - timedelta(days=30)).isoformat()
    older = (today - timedelta(days=40)).isoformat()
    rows = _read_csv(client.get(f"/api/export/sales.csv?date_from={older}&date_to={old}", headers=admin))
    assert not any(r[0] == inv for r in rows[1:])
    assert client.get(f"/api/export/sales.csv?date_from={old}&date_to={older}", headers=admin).status_code == 400

    # Report in Arabic: the sale is counted and the Arabic part name is in the top items
    rows = _read_csv(client.get(f"/api/export/report.csv?days=30&branch_id={b1}&lang=ar", headers=admin))
    flat = [c for r in rows for c in r]
    assert "صافي المبيعات (د.ك)" in flat and plugs["name_ar"] in flat


def test_catalog_export_of_the_parts_on_screen_keeps_the_cost_rule(client):
    # The Catalog's Spare Parts board filters in the browser, so the button sends the ids on screen
    admin = _auth_header(client)
    manager = _auth_header(client, "manager", "manager123")
    cashier = _auth_header(client, "cashier", "cashier123")
    b1 = client.get("/api/branches", headers=admin).json()[0]["id"]
    items = client.get(f"/api/catalog/items?branch_id={b1}", headers=admin).json()
    picked = [items[3]["id"], items[0]["id"], items[3]["id"], 999999]  # order kept, duplicate and unknown id dropped

    rows = _read_csv(client.post(f"/api/export/parts.csv?branch_id={b1}&lang=ar", headers=cashier, json={"ids": picked}))
    assert [r[0] for r in rows[1:]] == [items[3]["sku"], items[0]["sku"]]
    assert "التكلفة (د.ك)" not in rows[0] and all(len(r) == len(rows[0]) for r in rows)
    assert rows[1][3] == items[3]["name_ar"]

    rows = _read_csv(client.post(f"/api/export/parts.csv?branch_id={b1}", headers=manager, json={"ids": picked}))
    assert "Cost (KWD)" in rows[0] and len(rows) == 3
    assert client.post("/api/export/parts.csv", json={"ids": picked}).status_code == 401


def test_import_parts_from_csv_is_checked_first_and_only_adds_new_parts(client):
    admin = _auth_header(client)
    store = _auth_header(client, "storekeeper", "store123")
    cashier = _auth_header(client, "cashier", "cashier123")

    tpl = _read_csv(client.get("/api/setup/parts-template.csv?lang=ar", headers=store))
    assert tpl[0][:3] == ["رمز الصنف", "الاسم (إنجليزي)", "الاسم (عربي)"] and len(tpl) == 2
    assert client.get("/api/setup/parts-template.csv", headers=cashier).status_code == 403

    before = client.get("/api/catalog/items", headers=admin).json()
    oil = next(i for i in before if i["sku"] == "FLT-OIL-TOY")
    header = "SKU,Name (English),Name (Arabic),Cost (KWD),Price (KWD),Make,Model,Year from,Year to,Unit\r\n"
    good = "NEW-PAD-01,Front pads,فحمات أمامية,6.500,12.000,Toyota,Camry,2018,2024,set\r\n"
    exists = "FLT-OIL-TOY,Changed name,اسم آخر,1,1,,,,,\r\n"
    bad = (
        "NEW-PAD-01,Same SKU again,,1,1,,,,,\r\n"
        "NEW-X-02,Bad price,,1,\"2,5\",,,,,\r\n"
        "NEW-X-03,Unknown make,,1,1,NoSuchMake,,,,\r\n"
        "NEW-X-04,Years swapped,,1,1,Toyota,,2024,2018,\r\n"
    )

    def run(text: str, commit: bool = False, headers=admin, lang: str = "en"):
        return client.post(f"/api/setup/import-parts?commit={str(commit).lower()}&lang={lang}", headers=headers, json={"csv_text": text})

    r = run(header + good + exists + bad)
    assert r.status_code == 200, r.text
    rep = r.json()
    assert rep["counts"] == {"new": 1, "exists": 1, "error": 4} and rep["imported"] == 0
    errs = {x["sku"] + str(x["row"]): " ".join(x["errors"]) for x in rep["rows"] if x["status"] == "error"}
    assert "row 2" in errs["NEW-PAD-014"] and "dot" in errs["NEW-X-025"]
    assert "NoSuchMake" in errs["NEW-X-036"] and "after" in errs["NEW-X-047"]
    # A file with errors adds nothing, and checking alone adds nothing
    assert run(header + good + exists + bad, commit=True).status_code == 400
    assert run(header + good, commit=True, headers=cashier).status_code == 403
    assert client.post("/api/setup/import-parts", json={"csv_text": header + good}).status_code == 401
    assert len(client.get("/api/catalog/items", headers=admin).json()) == len(before)

    rep = run(header + good + exists, commit=True, headers=store).json()
    assert rep["imported"] == 1 and rep["counts"] == {"new": 1, "exists": 1, "error": 0}
    after = client.get("/api/catalog/items", headers=admin).json()
    assert len(after) == len(before) + 1
    new = next(i for i in after if i["sku"] == "NEW-PAD-01")
    assert (new["cost_fils"], new["price_fils"], new["unit"], new["name_ar"]) == (6500, 12000, "set", "فحمات أمامية")
    fit = new["fitments"][0]
    assert (fit["make_name_en"], fit["model_name_en"], fit["year_from"], fit["year_to"]) == ("Toyota", "Camry", 2018, 2024)
    # The existing part was not touched
    oil_after = next(i for i in after if i["sku"] == "FLT-OIL-TOY")
    assert (oil_after["name_en"], oil_after["price_fils"]) == (oil["name_en"], oil["price_fils"])
    # The same file again adds nothing
    assert run(header + good + exists, commit=True).json()["imported"] == 0

    # Arabic headers, ";" as Excel saves it with a European list separator, BOM, and our export's '= mark
    ar_file = "\ufeffرمز الصنف;الاسم (عربي);الدرجة;الوحدة;السعر (د.ك)\r\n'=AR-01;شمعات احتراق;مستعمل;طقم;3.250\r\n"
    rep = run(ar_file, commit=True, lang="ar").json()
    assert rep["imported"] == 1, rep
    ar = next(i for i in client.get("/api/catalog/items", headers=admin).json() if i["sku"] == "=AR-01")
    assert (ar["name_ar"], ar["name_en"], ar["part_grade"], ar["unit"], ar["price_fils"]) == ("شمعات احتراق", "شمعات احتراق", "used", "set", 3250)
    rep = run("رمز الصنف;الاسم (عربي);السعر (د.ك)\r\nAR-02;قطعة;abc\r\n", lang="ar").json()
    assert rep["counts"]["error"] == 1 and "ليس رقماً" in rep["rows"][0]["errors"][0]


def test_move_many_parts_to_one_car_area_and_never_services(client):
    admin = _auth_header(client)
    cashier = _auth_header(client, "cashier", "cashier123")
    tax = client.get("/api/catalog/taxonomy", headers=admin).json()
    bumper = next(s for s in tax["part_subsystems"] if s["code"] == "frt_bumper")
    items = client.get("/api/catalog/items", headers=admin).json()
    parts = [i for i in items if i["item_type"] == "part" and i["part_subsystem_id"] != bumper["id"]][:2]
    service = next(i for i in items if i["item_type"] == "service")
    ids = [p["id"] for p in parts] + [service["id"], 999999]

    url = "/api/setup/move-parts-zone"
    assert client.post(url, headers=cashier, json={"item_ids": ids, "part_subsystem_id": bumper["id"]}).status_code == 403
    assert client.post(url, headers=admin, json={"item_ids": ids, "part_subsystem_id": 999999}).status_code == 404
    r = client.post(url, headers=admin, json={"item_ids": ids, "part_subsystem_id": bumper["id"]})
    assert r.json() == {"moved": 2, "skipped_services": 1, "not_found": 1}

    by_id = {i["id"]: i for i in client.get("/api/catalog/items", headers=admin).json()}
    for p in parts:
        assert by_id[p["id"]]["part_subsystem_id"] == bumper["id"]
        assert by_id[p["id"]]["part_system_id"] == bumper["part_system_id"]
    assert by_id[service["id"]]["part_subsystem_id"] == service["part_subsystem_id"]

    r = client.post(url, headers=admin, json={"item_ids": [parts[0]["id"]], "part_subsystem_id": None})
    assert r.json()["moved"] == 1
    assert client.get("/api/catalog/items", headers=admin).json() and next(
        i for i in client.get("/api/catalog/items", headers=admin).json() if i["id"] == parts[0]["id"]
    )["part_subsystem_id"] is None


def test_opening_stock_from_a_count_file_sets_quantities_once_and_checks_every_row_first(client):
    admin = _auth_header(client)
    store = _auth_header(client, "storekeeper", "store123")
    cashier = _auth_header(client, "cashier", "cashier123")
    branches = client.get("/api/branches", headers=admin).json()
    bid = branches[0]["id"]

    def qty(sku: str, branch_id: int = bid) -> float:
        rows = client.get(f"/api/inventory/stock?branch_id={branch_id}", headers=admin).json()
        return next(r["qty"] for r in rows if r["sku"] == sku)

    # The count sheet lists every part with the quantity in the system now, and an empty counted column
    sheet = _read_csv(client.get(f"/api/setup/stock-sheet.csv?branch_id={bid}&lang=ar", headers=store))
    assert sheet[0] == ["رمز الصنف", "الاسم", "موقع الرف", "الوحدة", "الكمية في النظام الآن", "الكمية المعدودة"]
    by_sku = {r[0]: r for r in sheet[1:]}
    oil_before, pads_before, plugs_before = qty("FLT-OIL-TOY"), qty("BRK-PAD-FRT"), qty("SPK-IRID-4")
    assert float(by_sku["FLT-OIL-TOY"][4]) == oil_before and by_sku["FLT-OIL-TOY"][5] == ""
    assert "SRV-BRK-LAB" not in by_sku  # services have no stock
    assert client.get(f"/api/setup/stock-sheet.csv?branch_id={bid}", headers=cashier).status_code == 403
    assert client.get("/api/setup/stock-sheet.csv?branch_id=99999", headers=admin).status_code == 404

    def run(text: str, commit: bool = False, headers=admin, lang: str = "en", branch_id: int = bid):
        return client.post(
            f"/api/setup/import-stock?commit={str(commit).lower()}&lang={lang}",
            headers=headers,
            json={"csv_text": text, "branch_id": branch_id},
        )

    header = "SKU,Name,Counted quantity\r\n"
    good = f"FLT-OIL-TOY,x,{oil_before + 5:g}\r\nBRK-PAD-FRT,x,{pads_before:g}\r\nSPK-IRID-4,x,\r\n"
    bad = (
        "FLT-OIL-TOY,again,3\r\n"
        "NO-SUCH-SKU,x,1\r\n"
        "SRV-BRK-LAB,x,1\r\n"
        "BRK-PAD-RER,x,\"2,5\"\r\n"
        "OIL-5W30-4L,x,-1\r\n"
    )
    rep = run(header + good + bad).json()
    assert rep["counts"] == {"change": 1, "same": 1, "skip": 1, "error": 5}, rep
    errs = {x["sku"] + str(x["row"]): " ".join(x["errors"]) for x in rep["rows"] if x["status"] == "error"}
    assert "row 2" in errs["FLT-OIL-TOY5"] and "Add the part first" in errs["NO-SUCH-SKU6"]
    assert "service" in errs["SRV-BRK-LAB7"] and "dot" in errs["BRK-PAD-RER8"] and "below 0" in errs["OIL-5W30-4L9"]
    # Checking changes nothing; a file with errors changes nothing; only stock roles may post
    assert run(header + good + bad, commit=True).status_code == 400
    assert run(header + good, commit=True, headers=cashier).status_code == 403
    assert client.post("/api/setup/import-stock", json={"csv_text": header + good, "branch_id": bid}).status_code == 401
    assert run(header + good, branch_id=99999).status_code == 404
    assert run(header + "FLT-OIL-TOY,x,\r\n", commit=True).status_code == 400  # nothing counted
    assert qty("FLT-OIL-TOY") == oil_before

    rep = run(header + good, commit=True, headers=store).json()
    assert rep["adjusted"] == 1 and rep["count_no"].startswith("CNT-")
    assert (qty("FLT-OIL-TOY"), qty("BRK-PAD-FRT"), qty("SPK-IRID-4")) == (oil_before + 5, pads_before, plugs_before)
    other = branches[1]["id"]
    moves = client.get(f"/api/inventory/movements?branch_id={bid}", headers=admin).json()
    assert any(m["sku"] == "FLT-OIL-TOY" and m["movement_type"] == "count_variance" and m["qty_delta"] == 5 for m in moves)

    # The same file again: everything is already right, nothing changes (no double stock)
    rep = run(header + good, commit=True).json()
    assert rep["counts"]["change"] == 0 and rep["adjusted"] == 0
    assert qty("FLT-OIL-TOY") == oil_before + 5

    # Arabic headers with ";" from Excel; only the chosen branch changes
    other_before = qty("FLT-OIL-TOY", other)
    rep = run("رمز الصنف;الكمية المعدودة\r\nFLT-OIL-TOY;2.5\r\n", commit=True, lang="ar").json()
    assert rep["adjusted"] == 1 and qty("FLT-OIL-TOY") == 2.5 and qty("FLT-OIL-TOY", other) == other_before
    r = run("رمز الصنف;الكمية\r\nFLT-OIL-TOY;abc\r\n", lang="ar").json()
    assert r["counts"]["error"] == 1 and "ليست رقماً" in r["rows"][0]["errors"][0]
    assert run("SKU,Name\r\nFLT-OIL-TOY,x\r\n").status_code == 400  # no quantity column

