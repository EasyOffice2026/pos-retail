import os

from sqlalchemy.orm import Session

from app.auth import hash_password
from app.models import (
    Branch,
    Category,
    Customer,
    Item,
    ServiceBundleItem,
    Supplier,
    User,
    Vehicle,
)
from app.stock_service import adjust_stock


def bootstrap_admin_from_env(db: Session) -> None:
    if db.query(User).count() > 0:
        return
    admin_password = os.getenv("ADMIN_PASSWORD", "").strip()
    if not admin_password:
        return
    admin_username = os.getenv("ADMIN_USERNAME", "admin").strip() or "admin"
    branch = db.query(Branch).first()
    if not branch:
        branch = Branch(code="MAIN-01", name_en="Main Branch", name_ar="الفرع الرئيسي")
        db.add(branch)
        db.flush()
    db.add(
        User(
            username=admin_username,
            full_name="Administrator",
            password_hash=hash_password(admin_password),
            role="admin",
            branch_id=branch.id,
        )
    )
    db.commit()


def seed_demo_data(db: Session) -> None:
    if db.query(Branch).count() > 0:
        return

    b1 = Branch(
        code="SHW-01",
        name_en="Shuwaikh Main Garage",
        name_ar="كراج الشويخ الرئيسي",
        phone="+965 2481 1001",
        address="Shuwaikh Industrial Area, Block 2, St 14",
    )
    b2 = Branch(
        code="RAI-02",
        name_en="Al-Rai Spare Parts & Express",
        name_ar="فرع الري لقطع الغيار والخدمة السريعة",
        phone="+965 2472 2002",
        address="Al-Rai Industrial, Block 1, St 8",
    )
    db.add_all([b1, b2])
    db.flush()

    users = [
        User(
            username="admin",
            full_name="System Admin",
            role="admin",
            branch_id=b1.id,
            pin_code="1111",
            password_hash=hash_password("admin123"),
        ),
        User(
            username="manager",
            full_name="Khalid Al-Mutairi",
            role="manager",
            branch_id=b1.id,
            pin_code="2222",
            password_hash=hash_password("manager123"),
        ),
        User(
            username="cashier",
            full_name="Ahmad Hassan",
            role="cashier",
            branch_id=b1.id,
            pin_code="1234",
            password_hash=hash_password("cashier123"),
        ),
        User(
            username="storekeeper",
            full_name="Sami Al-Harbi",
            role="storekeeper",
            branch_id=b1.id,
            pin_code="3333",
            password_hash=hash_password("store123"),
        ),
    ]
    db.add_all(users)
    db.flush()
    admin = users[0]

    cats = [
        Category(name_en="Engine Oils & Fluids", name_ar="زيوت وسوائل المحرك", item_type="part", sort_order=1),
        Category(name_en="Filters", name_ar="فلاتر", item_type="part", sort_order=2),
        Category(name_en="Brakes & Suspension", name_ar="الفرامل والتعليق", item_type="part", sort_order=3),
        Category(name_en="Batteries & Electrical", name_ar="البطاريات والكهرباء", item_type="part", sort_order=4),
        Category(name_en="Maintenance Services", name_ar="خدمات الصيانة", item_type="service", sort_order=5),
        Category(name_en="AC & Diagnostics", name_ar="التكييف والفحص بالكمبيوتر", item_type="service", sort_order=6),
    ]
    db.add_all(cats)
    db.flush()
    c_oil, c_flt, c_brk, c_bat, c_srv, c_ac = cats

    parts_data = [
        ("OIL-5W30-4L", "629100000101", "Mobil 1 Synthetic Oil 5W-30 (4L)", "زيت موبيل 1 تخليقي 5W-30 (4 لتر)", c_oil.id, "Mobil 1", "5W-30 4L", "pcs", 7500, 11500, 10, 35, 18),
        ("OIL-5W40-4L", "629100000102", "Castrol Edge 5W-40 (4L)", "زيت كاسترول إيدج 5W-40 (4 لتر)", c_oil.id, "Castrol", "5W-40 4L", "pcs", 8200, 12500, 8, 24, 12),
        ("FLD-COOL-4L", "629100000103", "Toyota Super Long Life Coolant (4L)", "ماء راديتر تويوتا أصلي (4 لتر)", c_oil.id, "Toyota", "Pink 4L", "pcs", 4500, 7500, 6, 20, 10),
        ("FLT-OIL-TOY", "629100000201", "Oil Filter - Toyota / Lexus", "فلتر زيت تويوتا / لكزس", c_flt.id, "Toyota Genuine", "90915-YZZD2", "pcs", 1400, 2750, 15, 60, 30),
        ("FLT-AIR-TOY", "629100000202", "Air Filter - Camry / Land Cruiser", "فلتر هواء كامري / لاندكروزر", c_flt.id, "Denso", "Standard", "pcs", 3200, 5500, 8, 22, 14),
        ("FLT-AC-UNI", "629100000203", "Cabin AC Filter - Carbon", "فلتر مكيف كربوني", c_flt.id, "Bosch", "Carbon", "pcs", 2500, 4500, 10, 18, 9),
        ("BRK-PAD-FRT", "629100000301", "Front Brake Pads Set (Ceramic)", "سفايف فرامل أمامية سيراميك", c_brk.id, "Akebono", "Front Set", "set", 11000, 18500, 5, 14, 6),
        ("BRK-PAD-RER", "629100000302", "Rear Brake Pads Set", "سفايف فرامل خلفية", c_brk.id, "Akebono", "Rear Set", "set", 9000, 15000, 5, 11, 5),
        ("BAT-70AH", "629100000401", "ACDelco Battery 70Ah", "بطارية إيه سي ديلكو 70 أمبير", c_bat.id, "ACDelco", "70Ah MF", "pcs", 18500, 28000, 4, 9, 4),
        ("SPK-IRID-4", "629100000402", "NGK Iridium Spark Plugs (Set of 4)", "بواجي NGK إيريديوم (طقم 4)", c_bat.id, "NGK", "Iridium", "set", 8000, 13500, 6, 4, 3),  # intentionally low stock at b1
    ]

    part_map: dict[str, Item] = {}
    for sku, bc, en, ar, cid, brand, var, unit, cost, price, thresh, q1, q2 in parts_data:
        item = Item(
            sku=sku,
            barcode=bc,
            name_en=en,
            name_ar=ar,
            item_type="part",
            category_id=cid,
            brand=brand,
            variant=var,
            unit=unit,
            cost_fils=cost,
            price_fils=price,
            low_stock_threshold=thresh,
        )
        db.add(item)
        db.flush()
        part_map[sku] = item
        adjust_stock(
            db,
            branch_id=b1.id,
            item=item,
            qty_delta=q1,
            movement_type="purchase_in",
            unit_cost_fils=cost,
            notes="Opening stock",
            user_id=admin.id,
        )
        adjust_stock(
            db,
            branch_id=b2.id,
            item=item,
            qty_delta=q2,
            movement_type="purchase_in",
            unit_cost_fils=cost,
            notes="Opening stock",
            user_id=admin.id,
        )

    # Services (including a package with bundled parts!)
    srv_oil_pkg = Item(
        sku="SRV-OIL-PKG",
        barcode="SRV0001",
        name_en="Full Synthetic Oil Change Package",
        name_ar="باقة تبديل زيت تخليقي كامل مع الفلتر",
        item_type="service",
        category_id=c_srv.id,
        brand="Workshop",
        variant="Includes 5W-30 4L + Oil Filter + Labor",
        unit="job",
        cost_fils=8900,
        price_fils=18000,
        low_stock_threshold=0,
    )
    srv_brake = Item(
        sku="SRV-BRK-LAB",
        barcode="SRV0002",
        name_en="Brake Pads Replacement (Labor)",
        name_ar="أجور تبديل سفايف الفرامل",
        item_type="service",
        category_id=c_srv.id,
        brand="Workshop",
        variant="Per Axle",
        unit="job",
        cost_fils=0,
        price_fils=8000,
        low_stock_threshold=0,
    )
    srv_diag = Item(
        sku="SRV-OBD-DIAG",
        barcode="SRV0003",
        name_en="Computer OBD-II Full Diagnostics",
        name_ar="فحص كمبيوتر شامل للسيارة",
        item_type="service",
        category_id=c_ac.id,
        brand="Workshop",
        variant="Full Scan + Report",
        unit="job",
        cost_fils=0,
        price_fils=10000,
        low_stock_threshold=0,
    )
    srv_ac_gas = Item(
        sku="SRV-AC-REF",
        barcode="SRV0004",
        name_en="AC Gas Recharge & Leak Check",
        name_ar="تعبئة غاز المكيف وفحص التسريب",
        item_type="service",
        category_id=c_ac.id,
        brand="Workshop",
        variant="R134a",
        unit="job",
        cost_fils=2500,
        price_fils=12000,
        low_stock_threshold=0,
    )
    srv_hourly = Item(
        sku="SRV-MECH-HR",
        barcode="SRV0005",
        name_en="General Mechanical Labor (Hourly)",
        name_ar="أجور ميكانيكا عامة (بالساعة)",
        item_type="service",
        category_id=c_srv.id,
        brand="Workshop",
        variant="1 Hour",
        unit="hr",
        cost_fils=0,
        price_fils=12000,
        low_stock_threshold=0,
    )
    db.add_all([srv_oil_pkg, srv_brake, srv_diag, srv_ac_gas, srv_hourly])
    db.flush()

    db.add_all([
        ServiceBundleItem(service_item_id=srv_oil_pkg.id, part_item_id=part_map["OIL-5W30-4L"].id, qty=1.0),
        ServiceBundleItem(service_item_id=srv_oil_pkg.id, part_item_id=part_map["FLT-OIL-TOY"].id, qty=1.0),
    ])

    # Suppliers
    sup1 = Supplier(
        name="Al-Sayer Auto Parts Wholesale",
        phone="+965 2483 5500",
        email="orders@alsayer-parts.kw",
        address="Shuwaikh Auto Zone",
        notes="Toyota/Lexus genuine & oils",
    )
    sup2 = Supplier(
        name="Gulf Auto Supply Co.",
        phone="+965 2475 8800",
        email="sales@gulfautosupply.kw",
        address="Al-Rai Block 2",
        notes="Batteries, brakes, NGK & Bosch",
    )
    db.add_all([sup1, sup2])

    # Customers & Vehicles
    cust1 = Customer(
        name="Fahad Al-Rashidi",
        phone="+965 9911 2233",
        email="fahad@example.kw",
        loyalty_points=45,
        notes="Regular fleet customer",
    )
    cust2 = Customer(
        name="Nasser Al-Sabah",
        phone="+965 9944 5566",
        email="nasser@example.kw",
        loyalty_points=20,
    )
    db.add_all([cust1, cust2])
    db.flush()

    db.add_all([
        Vehicle(customer_id=cust1.id, plate_number="KW-14-88291", make="Toyota", model="Land Cruiser", year=2023, last_odometer=42500),
        Vehicle(customer_id=cust1.id, plate_number="KW-11-33410", make="Toyota", model="Camry", year=2021, last_odometer=78200),
        Vehicle(customer_id=cust2.id, plate_number="KW-19-50922", make="Nissan", model="Patrol", year=2022, last_odometer=51000),
    ])

    db.commit()
