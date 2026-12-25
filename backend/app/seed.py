import os

from sqlalchemy.orm import Session

from app.auth import hash_password
from app.models import (
    Branch,
    Category,
    Customer,
    Item,
    ItemFitment,
    PartSubsystem,
    PartSystem,
    ServiceBundleItem,
    Supplier,
    User,
    Vehicle,
    VehicleMake,
    VehicleModel,
    VehicleOrigin,
)
from app.stock_service import adjust_stock

# Demo staff accounts. They are created only with DEMO_SEED, and shown on the login screen
# only with DEMO_MODE (see /api/auth/demo-accounts). Admin first: the demo seed uses it below.
DEMO_ACCOUNTS = [
    {"username": "admin", "full_name": "System Admin", "role": "admin", "pin": "1111", "password": "admin123"},
    {"username": "manager", "full_name": "Khalid Al-Mutairi", "role": "manager", "pin": "2222", "password": "manager123"},
    {"username": "cashier", "full_name": "Ahmad Hassan", "role": "cashier", "pin": "1234", "password": "cashier123"},
    {"username": "storekeeper", "full_name": "Sami Al-Harbi", "role": "storekeeper", "pin": "3333", "password": "store123"},
]


def bootstrap_admin_from_env(db: Session) -> None:
    if db.query(User).count() > 0:
        return
    admin_password = os.getenv("ADMIN_PASSWORD", "")
    if not admin_password.strip():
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
            username=acc["username"],
            full_name=acc["full_name"],
            role=acc["role"],
            branch_id=b1.id,
            pin_code=acc["pin"],
            password_hash=hash_password(acc["password"]),
        )
        for acc in DEMO_ACCOUNTS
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
        # Neutral sample names (no real product or company names), so demos and videos can be shown publicly
        ("OIL-5W30-4L", "629100000101", "Full Synthetic Oil 5W-30 (4L)", "زيت تخليقي بالكامل 5W-30 (4 لتر)", c_oil.id, "Premium", "5W-30 4L", "pcs", 7500, 11500, 10, 35, 18),
        ("OIL-5W40-4L", "629100000102", "Semi-Synthetic Oil 5W-40 (4L)", "زيت نصف تخليقي 5W-40 (4 لتر)", c_oil.id, "Standard", "5W-40 4L", "pcs", 8200, 12500, 8, 24, 12),
        ("FLD-COOL-4L", "629100000103", "Long Life Coolant, Pink (4L)", "ماء راديتر طويل الأمد وردي (4 لتر)", c_oil.id, "OEM Spec", "Pink 4L", "pcs", 4500, 7500, 6, 20, 10),
        ("FLT-OIL-TOY", "629100000201", "Oil Filter - Toyota / Lexus", "فلتر زيت تويوتا / لكزس", c_flt.id, "OEM Spec", "90915-YZZD2", "pcs", 1400, 2750, 15, 60, 30),
        ("FLT-AIR-TOY", "629100000202", "Air Filter - Camry / Land Cruiser", "فلتر هواء كامري / لاندكروزر", c_flt.id, "Standard", "Standard", "pcs", 3200, 5500, 8, 22, 14),
        ("FLT-AC-UNI", "629100000203", "Cabin AC Filter - Carbon", "فلتر مكيف كربوني", c_flt.id, "Premium", "Carbon", "pcs", 2500, 4500, 10, 18, 9),
        ("BRK-PAD-FRT", "629100000301", "Front Brake Pads Set (Ceramic)", "سفايف فرامل أمامية سيراميك", c_brk.id, "Premium", "Front Set", "set", 11000, 18500, 5, 14, 6),
        ("BRK-PAD-RER", "629100000302", "Rear Brake Pads Set", "سفايف فرامل خلفية", c_brk.id, "Premium", "Rear Set", "set", 9000, 15000, 5, 11, 5),
        ("BAT-70AH", "629100000401", "Car Battery 70Ah (Maintenance Free)", "بطارية سيارة 70 أمبير بدون صيانة", c_bat.id, "Standard", "70Ah MF", "pcs", 18500, 28000, 4, 9, 4),
        ("SPK-IRID-4", "629100000402", "Iridium Spark Plugs (Set of 4)", "بواجي إيريديوم (طقم 4)", c_bat.id, "Premium", "Iridium", "set", 8000, 13500, 6, 4, 3),  # intentionally low stock at b1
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
        name="Sample Parts Wholesale (demo)",
        phone="+965 2483 5500",
        email="orders@parts-wholesale.example",
        address="Shuwaikh Auto Zone",
        notes="Genuine-spec parts & oils",
    )
    sup2 = Supplier(
        name="Sample Auto Supply (demo)",
        phone="+965 2475 8800",
        email="sales@auto-supply.example",
        address="Al-Rai Block 2",
        notes="Batteries, brakes, spark plugs & filters",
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
    seed_automotive_taxonomy(db, backfill_demo_parts=True)


def seed_automotive_taxonomy(db: Session, backfill_demo_parts: bool = False) -> None:
    """Idempotently seed GCC automotive origins, makes, models, part systems, and optional demo fitments."""
    # 1. Origins
    origins_spec = [
        ("JP", "Japanese", "ياباني", 1),
        ("US", "American", "أمريكي", 2),
        ("DE", "German", "ألماني", 3),
        ("KR", "Korean", "كوري", 4),
        ("CN", "Chinese", "صيني", 5),
        ("EU", "European", "أوروبي", 6),
    ]
    origin_map: dict[str, VehicleOrigin] = {o.code: o for o in db.query(VehicleOrigin).all()}
    for code, en, ar, order in origins_spec:
        if code not in origin_map:
            o = VehicleOrigin(code=code, name_en=en, name_ar=ar, sort_order=order)
            db.add(o)
            db.flush()
            origin_map[code] = o

    # 2. Makes & Models (comprehensive GCC lineups)
    makes_spec: list[tuple[str, str, str, list[tuple[str, str]]]] = [
        ("JP", "Toyota", "تويوتا", [
            ("Camry", "كامري"), ("Yaris", "يارس"), ("Corolla", "كورولا"), ("Prado", "برادو"),
            ("Land Cruiser", "لاندكروزر"), ("Hilux", "هايلكس"), ("Fortuner", "فورتشنر"),
            ("RAV4", "راف فور"), ("Avalon", "أفالون"), ("HiAce", "هايس"), ("Tundra", "تندرا"),
        ]),
        ("JP", "Lexus", "لكزس", [
            ("ES350", "ES350"), ("LX600", "LX600"), ("RX350", "RX350"), ("IS300", "IS300"),
            ("GX460", "GX460"), ("LS500", "LS500"),
        ]),
        ("JP", "Nissan", "نيسان", [
            ("Patrol", "باترول"), ("Altima", "ألتيما"), ("Sunny", "صني"), ("X-Trail", "إكس تريل"),
            ("Pathfinder", "باثفايندر"), ("Maxima", "مكسيما"), ("Kicks", "كيكس"), ("Navara", "نافارا"),
        ]),
        ("JP", "Honda", "هوندا", [
            ("Accord", "أكورد"), ("Civic", "سيفيك"), ("CR-V", "CR-V"), ("Pilot", "بايلوت"),
            ("City", "سيتي"), ("HR-V", "HR-V"),
        ]),
        ("JP", "Mitsubishi", "ميتسوبيشي", [
            ("Pajero", "باجيرو"), ("L200", "L200"), ("Outlander", "أوتلاندر"),
            ("Montero Sport", "مونتيرو سبورت"), ("Lancer", "لانسر"), ("ASX", "ASX"), ("Xpander", "إكسباندر"),
        ]),
        ("US", "GMC", "جي إم سي", [
            ("Yukon", "يوكن"), ("Sierra", "سييرا"), ("Terrain", "تيرين"), ("Acadia", "أكاديا"),
        ]),
        ("US", "Chevrolet", "شيفروليه", [
            ("Tahoe", "تاهو"), ("Silverado", "سلفرادو"), ("Suburban", "سوبربان"),
            ("Malibu", "ماليبو"), ("Captiva", "كابتيفا"), ("Traverse", "ترافيرس"),
        ]),
        ("US", "Ford", "فورد", [
            ("Expedition", "إكسبيديشن"), ("F-150", "F-150"), ("Explorer", "إكسبلورر"),
            ("Taurus", "تورس"), ("Mustang", "موستانج"), ("Ranger", "رينجر"), ("Territory", "تيريتوري"),
        ]),
        ("US", "Dodge", "دودج", [
            ("Charger", "تشارجر"), ("Challenger", "تشالنجر"), ("Durango", "دورانجو"), ("Ram 1500", "رام 1500"),
        ]),
        ("DE", "Mercedes-Benz", "مرسيدس بنز", [
            ("C-Class", "الفئة C"), ("E-Class", "الفئة E"), ("S-Class", "الفئة S"),
            ("G-Class", "الفئة G"), ("GLE", "GLE"), ("GLC", "GLC"), ("CLA", "CLA"),
        ]),
        ("DE", "BMW", "بي إم دبليو", [
            ("3 Series", "الفئة الثالثة"), ("5 Series", "الفئة الخامسة"), ("7 Series", "الفئة السابعة"),
            ("X3", "X3"), ("X5", "X5"), ("X6", "X6"),
        ]),
        ("DE", "Audi", "أودي", [
            ("A4", "A4"), ("A6", "A6"), ("Q5", "Q5"), ("Q7", "Q7"), ("Q8", "Q8"),
        ]),
        ("KR", "Hyundai", "هيونداي", [
            ("Sonata", "سوناتا"), ("Elantra", "إلنترا"), ("Accent", "أكسنت"),
            ("Tucson", "توسان"), ("Santa Fe", "سانتافي"), ("Palisade", "باليسيد"), ("Creta", "كريتا"),
        ]),
        ("KR", "Kia", "كيا", [
            ("K5", "K5"), ("Cerato", "سيراتو"), ("Rio", "ريو"), ("Sportage", "سبورتاج"),
            ("Sorento", "سورينتو"), ("Telluride", "تيلورايد"), ("Carnival", "كرنفال"),
        ]),
        ("CN", "Geely", "جيلي", [
            ("Coolray", "كولراي"), ("Monjaro", "مونجارو"), ("Tugella", "توجيلا"),
            ("Emgrand", "إمجراند"), ("Starray", "ستار راي"),
        ]),
        ("CN", "Changan", "شانجان", [
            ("CS75 Plus", "CS75 بلس"), ("CS85", "CS85"), ("CS95", "CS95"),
            ("UNI-K", "يوني-كيه"), ("Alsvin", "ألسفن"), ("Hunter", "هنتر"),
        ]),
        ("CN", "MG", "إم جي", [
            ("MG5", "MG5"), ("MG6", "MG6"), ("GT", "GT"), ("RX5", "RX5"), ("ZS", "ZS"), ("HS", "HS"),
        ]),
        ("CN", "Haval", "هافال", [
            ("H6", "H6"), ("Jolion", "جوليون"), ("Dargo", "دارجو"), ("H9", "H9"),
        ]),
        ("EU", "Land Rover", "لاند روفر", [
            ("Range Rover", "رينج روفر"), ("Range Rover Sport", "رينج روفر سبورت"),
            ("Defender", "ديفندر"), ("Discovery", "ديسكفري"),
        ]),
    ]
    make_map: dict[str, VehicleMake] = {m.name_en: m for m in db.query(VehicleMake).all()}
    model_map: dict[tuple[str, str], VehicleModel] = {}
    for m in db.query(VehicleModel).all():
        mk = db.query(VehicleMake).filter(VehicleMake.id == m.make_id).first()
        if mk:
            model_map[(mk.name_en.lower(), m.name_en.lower())] = m

    newly_created_models: set[tuple[str, str]] = set()
    for idx, (ocode, mk_en, mk_ar, models) in enumerate(makes_spec, start=1):
        mk = make_map.get(mk_en)
        if not mk:
            mk = VehicleMake(origin_id=origin_map[ocode].id, name_en=mk_en, name_ar=mk_ar, sort_order=idx)
            db.add(mk)
            db.flush()
            make_map[mk_en] = mk
        for md_en, md_ar in models:
            norm_key = (mk_en.lower(), md_en.lower())
            if norm_key not in model_map:
                md = VehicleModel(make_id=mk.id, name_en=md_en, name_ar=md_ar)
                db.add(md)
                db.flush()
                model_map[norm_key] = md
                newly_created_models.add(norm_key)

    # Body type for the Car Structure drawings. Only filled on newly created built-in models
    # or during the first backfill of a pre-body_type DB, so explicit "Not set" (None) choices persist across restarts.
    any_body_type_seeded = db.query(VehicleModel).filter(VehicleModel.body_type.isnot(None)).first() is not None
    body_type_by_model: dict[str, list[tuple[str, str]]] = {
        "sedan": [
            ("Toyota", "Camry"), ("Toyota", "Yaris"), ("Toyota", "Corolla"), ("Toyota", "Avalon"),
            ("Lexus", "ES350"), ("Lexus", "IS300"), ("Lexus", "LS500"),
            ("Nissan", "Altima"), ("Nissan", "Sunny"), ("Nissan", "Maxima"),
            ("Honda", "Accord"), ("Honda", "Civic"), ("Honda", "City"),
            ("Mitsubishi", "Lancer"),
            ("Chevrolet", "Malibu"), ("Ford", "Taurus"), ("Ford", "Mustang"),
            ("Dodge", "Charger"), ("Dodge", "Challenger"),
            ("Mercedes-Benz", "C-Class"), ("Mercedes-Benz", "E-Class"), ("Mercedes-Benz", "S-Class"), ("Mercedes-Benz", "CLA"),
            ("BMW", "3 Series"), ("BMW", "5 Series"), ("BMW", "7 Series"),
            ("Audi", "A4"), ("Audi", "A6"),
            ("Hyundai", "Sonata"), ("Hyundai", "Elantra"), ("Hyundai", "Accent"),
            ("Kia", "K5"), ("Kia", "Cerato"), ("Kia", "Rio"),
            ("Geely", "Emgrand"), ("Changan", "Alsvin"),
            ("MG", "MG5"), ("MG", "MG6"), ("MG", "GT"),
        ],
        "suv": [
            ("Toyota", "Land Cruiser"), ("Toyota", "Prado"), ("Toyota", "Fortuner"), ("Toyota", "RAV4"),
            ("Lexus", "LX600"), ("Lexus", "RX350"), ("Lexus", "GX460"),
            ("Nissan", "Patrol"), ("Nissan", "X-Trail"), ("Nissan", "Pathfinder"), ("Nissan", "Kicks"),
            ("Honda", "CR-V"), ("Honda", "Pilot"), ("Honda", "HR-V"),
            ("Mitsubishi", "Pajero"), ("Mitsubishi", "Outlander"), ("Mitsubishi", "Montero Sport"), ("Mitsubishi", "ASX"), ("Mitsubishi", "Xpander"),
            ("GMC", "Yukon"), ("GMC", "Terrain"), ("GMC", "Acadia"),
            ("Chevrolet", "Tahoe"), ("Chevrolet", "Suburban"), ("Chevrolet", "Captiva"), ("Chevrolet", "Traverse"),
            ("Ford", "Expedition"), ("Ford", "Explorer"), ("Ford", "Territory"),
            ("Dodge", "Durango"),
            ("Mercedes-Benz", "G-Class"), ("Mercedes-Benz", "GLE"), ("Mercedes-Benz", "GLC"),
            ("BMW", "X3"), ("BMW", "X5"), ("BMW", "X6"),
            ("Audi", "Q5"), ("Audi", "Q7"), ("Audi", "Q8"),
            ("Hyundai", "Tucson"), ("Hyundai", "Santa Fe"), ("Hyundai", "Palisade"), ("Hyundai", "Creta"),
            ("Kia", "Sorento"), ("Kia", "Sportage"), ("Kia", "Telluride"),
            ("Geely", "Coolray"), ("Geely", "Monjaro"), ("Geely", "Tugella"), ("Geely", "Starray"),
            ("Changan", "CS75 Plus"), ("Changan", "CS85"), ("Changan", "CS95"), ("Changan", "UNI-K"),
            ("MG", "RX5"), ("MG", "ZS"), ("MG", "HS"),
            ("Haval", "H6"), ("Haval", "Jolion"), ("Haval", "Dargo"), ("Haval", "H9"),
            ("Land Rover", "Range Rover"), ("Land Rover", "Range Rover Sport"), ("Land Rover", "Defender"), ("Land Rover", "Discovery"),
        ],
        "pickup": [
            ("Toyota", "Hilux"), ("Toyota", "Tundra"), ("Nissan", "Navara"),
            ("Mitsubishi", "L200"), ("GMC", "Sierra"), ("Chevrolet", "Silverado"),
            ("Ford", "F-150"), ("Ford", "Ranger"), ("Dodge", "Ram 1500"), ("Changan", "Hunter"),
        ],
        "van": [
            ("Toyota", "HiAce"), ("Kia", "Carnival"),
        ],
    }
    for body_type, model_keys in body_type_by_model.items():
        for mk_name, md_name in model_keys:
            norm_key = (mk_name.lower(), md_name.lower())
            md = model_map.get(norm_key)
            if md is not None and not md.body_type and (not any_body_type_seeded or norm_key in newly_created_models):
                md.body_type = body_type

    # 3. Part Systems
    systems_spec = [
        ("engine", "Engine", "المحرك", 1),
        ("gear", "Gear & Transmission", "القير وناقل الحركة", 2),
        ("chassis", "Chassis & Suspension", "الشاصي والتعليق", 3),
        ("brakes", "Brakes", "الفرامل", 4),
        ("electrical", "Electrical & AC", "الكهرباء والتكييف", 5),
        ("interior", "Interior", "الداخلية", 6),
        ("exterior", "Exterior & Body", "الخارجية والبودي", 7),
        ("fluids", "Fluids & Filters", "الزيوت والفلاتر", 8),
    ]
    sys_map: dict[str, PartSystem] = {s.code: s for s in db.query(PartSystem).all()}
    for code, en, ar, order in systems_spec:
        if code not in sys_map:
            ps = PartSystem(code=code, name_en=en, name_ar=ar, sort_order=order)
            db.add(ps)
            db.flush()
            sys_map[code] = ps

    # 3b. Part Sub-Assemblies (mapped to interactive Car Structure diagram views)
    subsystems_spec = [
        # Exterior view
        ("exterior", "ext_headlights", "Headlights & Lamps", "المصابيح الأمامية والإضاءة", "exterior", "ext_headlights", 1),
        ("exterior", "ext_grille_bumper", "Grille & Front Bumper", "الشبك والصدام الأمامي", "exterior", "ext_grille_bumper", 2),
        ("exterior", "ext_hood_fenders", "Hood, Fenders & Doors", "الكبوت والرفارف والأبواب", "exterior", "ext_hood_fenders", 3),
        ("exterior", "ext_mirrors_glass", "Mirrors & Windshield", "المرايا والزجاج", "exterior", "ext_mirrors_glass", 4),
        ("exterior", "ext_rear_tail", "Rear Bumper & Taillights", "الصدام الخلفي والأسطبات", "exterior", "ext_rear_tail", 5),
        # Interior view
        ("interior", "int_dashboard", "Dashboard & Cluster", "الطبلون والعدادات", "interior", "int_dashboard", 1),
        ("electrical", "int_ac_vents", "Cabin AC, Blower & Filter", "مكيف المقصورة والمروحة والفلتر", "interior", "int_ac_vents", 2),
        ("interior", "int_switches", "Window & Door Switches", "مفاتيح النوافذ والأبواب", "interior", "int_switches", 3),
        ("interior", "int_steering", "Steering Wheel & Airbag", "الدركسون والإيرباق", "interior", "int_steering", 4),
        ("interior", "int_seats_trim", "Seats, Console & Trim", "المقاعد والكونسول والديكور", "interior", "int_seats_trim", 5),
        # Engine structure view
        ("engine", "eng_block_head", "Cylinder Head & Gaskets", "رأس المحرك والوجيه", "engine", "eng_block_head", 1),
        ("fluids", "eng_oil_filters", "Engine Oil & Filters", "زيوت المحرك والفلاتر", "engine", "eng_oil_filters", 2),
        ("engine", "eng_cooling", "Cooling, Radiator & Coolant", "التبريد والرديتر ومبرد المحرك", "engine", "eng_cooling", 3),
        ("engine", "eng_belts_timing", "Timing Chain, Belts & Intake", "الجنزير والسيور وفلتر الهواء", "engine", "eng_belts_timing", 4),
        ("electrical", "eng_electrical_start", "Battery, Alternator & Starter", "البطارية والدينمو والسلف", "engine", "eng_electrical_start", 5),
        ("electrical", "eng_ac_compressor", "AC Compressor & Condenser", "كمبروسر المكيف والرديتر", "engine", "eng_ac_compressor", 6),
        ("engine", "eng_ignition_fuel", "Spark Plugs, Coils & Injectors", "البواجي والكويلات والبخاخات", "engine", "eng_ignition_fuel", 7),
        # Chassis, Gear & Brakes view
        ("gear", "chs_transmission", "Gearbox & Transmission", "القير وناقل الحركة", "chassis", "chs_transmission", 1),
        ("chassis", "chs_suspension", "Control Arms, Shocks & Bushings", "المقصات والمساعدات والجلب", "chassis", "chs_suspension", 2),
        ("brakes", "chs_brakes_front", "Front Brake Pads & Rotors", "فحمات وهوبات أمامية", "chassis", "chs_brakes_front", 3),
        ("brakes", "chs_brakes_rear", "Rear Brake Pads & Calipers", "فحمات وكليبرات خلفية", "chassis", "chs_brakes_rear", 4),
        ("chassis", "chs_steering_rack", "Steering Rack & Tie Rods", "دودة الدركسون والأذرعة", "chassis", "chs_steering_rack", 5),
        ("chassis", "chs_axles_wheels", "Axles, Hubs & Wheel Bearings", "العكوس والفلنجات والرمانات", "chassis", "chs_axles_wheels", 6),
        # Finer body zones per side (added 2026-12; LH/RH = as seen from the driver's seat).
        # Additive only: the coarse "exterior" zones above stay, so items already linked to them keep working.
        # Front view
        ("exterior", "frt_windshield", "Windshield & Wipers", "الزجاج الأمامي والمساحات", "front", "frt_windshield", 1),
        ("exterior", "frt_hood", "Hood", "الكبوت", "front", "frt_hood", 2),
        ("exterior", "frt_headlight_l", "Headlight LH", "شمعة أمامية يسار", "front", "frt_headlight_l", 3),
        ("exterior", "frt_headlight_r", "Headlight RH", "شمعة أمامية يمين", "front", "frt_headlight_r", 4),
        ("exterior", "frt_grille", "Front Grille", "الشبك الأمامي", "front", "frt_grille", 5),
        ("exterior", "frt_fog_l", "Fog Lamp LH", "كشاف ضباب يسار", "front", "frt_fog_l", 6),
        ("exterior", "frt_fog_r", "Fog Lamp RH", "كشاف ضباب يمين", "front", "frt_fog_r", 7),
        ("exterior", "frt_bumper", "Front Bumper", "الصدام الأمامي", "front", "frt_bumper", 8),
        # Rear view
        ("exterior", "rer_glass", "Rear Glass & Wiper", "الزجاج الخلفي والمساحة", "rear", "rer_glass", 1),
        ("exterior", "rer_trunk", "Trunk Lid / Tailgate", "غطاء الشنطة / الباب الخلفي", "rear", "rer_trunk", 2),
        ("exterior", "rer_taillight_l", "Tail Light LH", "أسطب خلفي يسار", "rear", "rer_taillight_l", 3),
        ("exterior", "rer_taillight_r", "Tail Light RH", "أسطب خلفي يمين", "rear", "rer_taillight_r", 4),
        ("exterior", "rer_bumper", "Rear Bumper", "الصدام الخلفي", "rear", "rer_bumper", 5),
        ("engine", "rer_exhaust", "Exhaust Tail Pipe", "طرف الشكمان (السلنسر)", "rear", "rer_exhaust", 6),
        # Pickup only: drawn on the pickup rear view (other bodies hide it); last, so the numbering of the others stays
        ("exterior", "rer_cargo_bed", "Cargo Bed", "الحوض", "rear", "rer_cargo_bed", 7),
        # Left side view (LH)
        ("exterior", "lft_mirror", "Side Mirror LH", "مراية جانبية يسار", "left", "lft_mirror", 1),
        ("exterior", "lft_fender_front", "Front Fender LH", "رفرف أمامي يسار", "left", "lft_fender_front", 2),
        ("exterior", "lft_door_front", "Front Door LH", "باب أمامي يسار", "left", "lft_door_front", 3),
        ("exterior", "lft_door_rear", "Rear Door LH", "باب خلفي يسار", "left", "lft_door_rear", 4),
        ("exterior", "lft_quarter", "Rear Fender / Quarter LH", "رفرف خلفي يسار", "left", "lft_quarter", 5),
        # One-side part: drawn on the left view only (never mirrored to the right view)
        ("exterior", "bdy_fuel_door", "Fuel Door & Cap", "باب البنزين والغطاء", "left", "bdy_fuel_door", 6),
        # Right side view (RH)
        ("exterior", "rgt_mirror", "Side Mirror RH", "مراية جانبية يمين", "right", "rgt_mirror", 1),
        ("exterior", "rgt_fender_front", "Front Fender RH", "رفرف أمامي يمين", "right", "rgt_fender_front", 2),
        ("exterior", "rgt_door_front", "Front Door RH", "باب أمامي يمين", "right", "rgt_door_front", 3),
        ("exterior", "rgt_door_rear", "Rear Door RH", "باب خلفي يمين", "right", "rgt_door_rear", 4),
        ("exterior", "rgt_quarter", "Rear Fender / Quarter RH", "رفرف خلفي يمين", "right", "rgt_quarter", 5),
    ]
    sub_map: dict[str, PartSubsystem] = {s.code: s for s in db.query(PartSubsystem).all()}
    for sys_code, code, en, ar, view, hotspot, order in subsystems_spec:
        if code not in sub_map and sys_code in sys_map:
            sub = PartSubsystem(
                part_system_id=sys_map[sys_code].id,
                code=code,
                name_en=en,
                name_ar=ar,
                diagram_view=view,
                hotspot_key=hotspot,
                sort_order=order,
            )
            db.add(sub)
            db.flush()
            sub_map[code] = sub

    db.commit()

    # Map known demo SKUs to their interactive Car Structure sub-assembly (idempotent even on existing DBs)
    demo_subsystem_by_sku = {
        "OIL-5W30-4L": "eng_oil_filters",
        "OIL-5W40-4L": "eng_oil_filters",
        "FLD-COOL-4L": "eng_cooling",
        "FLT-OIL-TOY": "eng_oil_filters",
        "FLT-AIR-TOY": "eng_belts_timing",
        "FLT-AC-UNI": "int_ac_vents",
        "BRK-PAD-FRT": "chs_brakes_front",
        "BRK-PAD-RER": "chs_brakes_rear",
        "BAT-70AH": "eng_electrical_start",
        "SPK-IRID-4": "eng_ignition_fuel",
        "CHS-ARM-GMC": "chs_suspension",
        "GER-KIT-MBZ": "chs_transmission",
        "EXT-GRL-GLY": "ext_grille_bumper",
        "ELC-CMP-HYN": "eng_ac_compressor",
        "INT-SWC-FRD": "int_switches",
        "EXT-HDL-TLC": "ext_headlights",
        "EXT-BMP-CAM": "frt_bumper",
        "EXT-MIR-CAM-L": "lft_mirror",
        "EXT-TL-LC-R": "rer_taillight_r",
        "EXT-DR-PTL-FL": "lft_door_front",
        "RAD-NIS-PTL": "eng_cooling",
        "FLT-OIL-MIT": "eng_oil_filters",
        "FLT-AIR-MIT": "eng_belts_timing",
        "FLT-AC-NIS": "int_ac_vents",
        "BRK-SHOE-NIS": "chs_brakes_rear",
    }

    if not backfill_demo_parts or db.query(ItemFitment).count() > 0:
        if backfill_demo_parts:
            changed = False
            for sku, sub_code in demo_subsystem_by_sku.items():
                if sub_code not in sub_map:
                    continue
                it = db.query(Item).filter(Item.sku == sku).first()
                if it and it.part_subsystem_id is None:
                    it.part_subsystem_id = sub_map[sub_code].id
                    changed = True
            if changed:
                db.commit()
        return

    # 4. Backfill existing demo items with part systems, OEM #, grade, shelf bin, and fitments
    def add_fit(item: Item, mk_name: str, md_name: str | None, y_from: int, y_to: int, notes: str = "") -> None:
        mk = make_map.get(mk_name)
        if not mk:
            return
        md = model_map.get((mk_name.lower(), md_name.lower())) if md_name else None
        db.add(
            ItemFitment(
                item_id=item.id,
                origin_id=mk.origin_id,
                make_id=mk.id,
                model_id=md.id if md else None,
                year_from=y_from,
                year_to=y_to,
                notes=notes,
            )
        )

    existing_meta = {
        "OIL-5W30-4L": ("fluids", "SYN-5W30-4L", "universal", "A-01-1", True, []),
        "OIL-5W40-4L": ("fluids", "SEMI-5W40-4L", "universal", "A-01-2", True, []),
        "FLD-COOL-4L": ("fluids", "08889-80072", "oem", "A-01-3", False, [("Toyota", None, 2015, 2026), ("Lexus", None, 2015, 2026)]),
        "FLT-OIL-TOY": ("engine", "90915-YZZD2", "oem", "A-02-1", False, [("Toyota", "Camry", 2018, 2026), ("Toyota", "Land Cruiser", 2016, 2026), ("Lexus", "ES350", 2019, 2026)]),
        "FLT-AIR-TOY": ("engine", "17801-25020", "oem", "A-02-2", False, [("Toyota", "Camry", 2018, 2025), ("Toyota", "Land Cruiser", 2020, 2026)]),
        "FLT-AC-UNI": ("electrical", "87139-YZZ20", "aftermarket", "A-02-4", True, []),
        "BRK-PAD-FRT": ("brakes", "04465-33480", "oem", "B-01-1", False, [("Toyota", "Camry", 2018, 2026), ("Lexus", "ES350", 2019, 2026)]),
        "BRK-PAD-RER": ("brakes", "04466-60160", "aftermarket", "B-01-2", False, [("Toyota", "Land Cruiser", 2018, 2026), ("Nissan", "Patrol", 2019, 2026)]),
        "BAT-70AH": ("electrical", "BAT-70AH-MF", "universal", "C-01-1", True, []),
        "SPK-IRID-4": ("engine", "90919-01275", "oem", "A-03-1", False, [("Toyota", "Camry", 2018, 2026), ("Honda", "Accord", 2018, 2025), ("Nissan", "Altima", 2019, 2025)]),
    }
    for sku, (sys_code, oem, grade, bin_loc, is_uni, fits) in existing_meta.items():
        it = db.query(Item).filter(Item.sku == sku).first()
        if not it:
            continue
        it.part_system_id = sys_map[sys_code].id
        if sku in demo_subsystem_by_sku and demo_subsystem_by_sku[sku] in sub_map:
            it.part_subsystem_id = sub_map[demo_subsystem_by_sku[sku]].id
        it.oem_number = oem
        it.part_grade = grade
        it.shelf_location = bin_loc
        it.is_universal = is_uni
        for mk_name, md_name, yf, yt in fits:
            add_fit(it, mk_name, md_name, yf, yt)

    # 5. Add multi-origin demo parts (American, German, Korean, Chinese, Japanese body/gear/chassis)
    branches = db.query(Branch).all()
    admin = db.query(User).filter(User.role == "admin").first()
    part_cats = db.query(Category).filter(Category.item_type == "part").all()
    cat_by_name = {c.name_en.lower(): c for c in part_cats}
    cat_default = part_cats[0] if part_cats else None

    def _category_for_part(sku_code: str, sys_code: str):
        if sku_code.startswith("FLT-"):
            return cat_by_name.get("filters") or cat_default
        if sku_code.startswith(("BRK-", "CHS-")) or sys_code in ("brakes", "chassis"):
            return cat_by_name.get("brakes & suspension") or cat_default
        if sku_code.startswith(("ELC-", "BAT-", "SPK-")) or sys_code == "electrical":
            return cat_by_name.get("batteries & electrical") or cat_default
        return cat_default
    extra_parts = [
        (
            "CHS-ARM-GMC", "629100000501",
            "Front Lower Control Arm - Yukon / Tahoe", "مقص سفلي أمامي - يوكن / تاهو",
            "chassis", "84628487", "oem", "D-01-2", "OEM Spec", "Front Left/Right", "pcs", 32000, 48000, 3, 6, 3,
            [("GMC", "Yukon", 2021, 2026), ("Chevrolet", "Tahoe", 2021, 2026), ("GMC", "Sierra", 2020, 2026)],
        ),
        (
            "GER-KIT-MBZ", "629100000502",
            "9G-Tronic Transmission Filter & Pan Kit", "طقم فلتر وكارتير قير 9G-Tronic مرسيدس",
            "gear", "A7252703707", "oem", "E-02-1", "OEM Spec", "9-Speed Auto", "set", 42000, 64000, 2, 5, 2,
            [("Mercedes-Benz", "C-Class", 2020, 2026), ("Mercedes-Benz", "E-Class", 2020, 2026), ("Mercedes-Benz", "G-Class", 2021, 2026)],
        ),
        (
            "EXT-GRL-GLY", "629100000503",
            "Front Bumper Grille - Geely Coolray", "شبك صدام أمامي - جيلي كولراي",
            "exterior", "6010018200", "oem", "F-03-4", "OEM Spec", "Gloss Black", "pcs", 19000, 29500, 2, 4, 2,
            [("Geely", "Coolray", 2022, 2026)],
        ),
        (
            "ELC-CMP-HYN", "629100000504",
            "AC Compressor Assembly - Sonata / K5", "كمبروسر مكيف - سوناتا / كيا K5",
            "electrical", "97701-L1100", "oem", "C-04-2", "OEM Spec", "R134a / R1234yf", "pcs", 68000, 95000, 2, 4, 2,
            [("Hyundai", "Sonata", 2020, 2026), ("Kia", "K5", 2021, 2026)],
        ),
        (
            "INT-SWC-FRD", "629100000505",
            "Master Power Window Switch - F-150 / Expedition", "مفتاح زجاج رئيسي - فورد F-150 / إكسبيديشن",
            "interior", "ML3Z-14529-AA", "oem", "G-01-3", "OEM Spec", "Driver Door", "pcs", 12500, 21000, 3, 7, 3,
            [("Ford", "F-150", 2021, 2026), ("Ford", "Expedition", 2022, 2026)],
        ),
        (
            "EXT-HDL-TLC", "629100000506",
            "LED Headlight Assembly (RH) - Land Cruiser 300", "شمعة أمامية LED يمين - لاندكروزر 300",
            "exterior", "81145-60P90", "oem", "F-01-1", "OEM Spec", "Right Side LED", "pcs", 115000, 155000, 2, 3, 1,
            [("Toyota", "Land Cruiser", 2022, 2026)],
        ),
        # Demo parts for the finer front / side / rear body zones
        (
            "EXT-BMP-CAM", "629100000507",
            "Front Bumper Cover - Camry", "صدام أمامي - كامري",
            "exterior", "52119-06989", "oem", "F-02-1", "OEM Spec", "Primer", "pcs", 38000, 55000, 2, 3, 1,
            [("Toyota", "Camry", 2021, 2024)],
        ),
        (
            "EXT-MIR-CAM-L", "629100000508",
            "Side Mirror Assembly LH - Camry", "مراية جانبية يسار - كامري",
            "exterior", "87940-06J40", "oem", "F-04-2", "OEM Spec", "Heated + Signal", "pcs", 42000, 62000, 2, 1, 2,
            [("Toyota", "Camry", 2018, 2024)],
        ),
        (
            "EXT-TL-LC-R", "629100000509",
            "Tail Light Assembly RH - Land Cruiser 300", "أسطب خلفي يمين - لاندكروزر 300",
            "exterior", "81551-60K80", "oem", "F-05-1", "OEM Spec", "LED", "pcs", 64000, 89000, 2, 4, 2,
            [("Toyota", "Land Cruiser", 2022, 2026)],
        ),
        (
            "EXT-DR-PTL-FL", "629100000510",
            "Front Door Shell LH - Patrol Y62", "هيكل باب أمامي يسار - باترول",
            "exterior", "H010A-1LBMA", "oem", "H-01-1", "OEM Spec", "Primer", "pcs", 120000, 165000, 1, 2, 1,
            [("Nissan", "Patrol", 2019, 2026)],
        ),
        (
            "RAD-NIS-PTL", "629100000511",
            "Aluminum Radiator Assembly - Patrol Y62", "راديتر ألمنيوم كامل - نيسان باترول",
            "engine", "21460-1LB0A", "oem", "C-02-1", "OEM Spec", "V8 Heavy Duty", "pcs", 58000, 82000, 2, 6, 3,
            [("Nissan", "Patrol", 2018, 2026)],
        ),
        (
            "FLT-OIL-MIT", "629100000512",
            "Oil Filter - Pajero / L200", "فلتر زيت - ميتسوبيشي باجيرو / L200",
            "fluids", "MD352626", "oem", "A-02-4", "OEM Spec", "Spin-On", "pcs", 1600, 3000, 10, 32, 16,
            [("Mitsubishi", "Pajero", 2016, 2026), ("Mitsubishi", "L200", 2018, 2026)],
        ),
        (
            "FLT-AIR-MIT", "629100000513",
            "Engine Air Filter - Pajero / L200", "فلتر هواء محرك - ميتسوبيشي باجيرو / L200",
            "engine", "1500A098", "oem", "A-03-2", "OEM Spec", "Panel Filter", "pcs", 3800, 6500, 6, 15, 8,
            [("Mitsubishi", "Pajero", 2016, 2026), ("Mitsubishi", "L200", 2018, 2026)],
        ),
        (
            "FLT-AC-NIS", "629100000514",
            "Cabin A/C Filter - Patrol / Altima", "فلتر مكيف كابينة - نيسان باترول / ألتيما",
            "electrical", "27277-1LA0A", "oem", "A-04-3", "OEM Spec", "Active Carbon", "pcs", 2900, 5000, 8, 19, 10,
            [("Nissan", "Patrol", 2018, 2026), ("Nissan", "Altima", 2019, 2026)],
        ),
        (
            "BRK-SHOE-NIS", "629100000515",
            "Rear Brake Shoes Set - Sunny / Altima", "أقمشة فرامل خلفية (شوز) - نيسان صني / ألتيما",
            "brakes", "44060-1HJ0A", "oem", "B-02-2", "OEM Spec", "Rear Drum Set", "set", 7200, 12500, 5, 12, 6,
            [("Nissan", "Sunny", 2018, 2026), ("Nissan", "Altima", 2019, 2026)],
        ),
    ]
    for sku, bc, en, ar, sys_code, oem, grade, bin_loc, brand, var, unit, cost, price, thresh, q1, q2, fits in extra_parts:
        if db.query(Item).filter(Item.sku == sku).first():
            continue
        cat_obj = _category_for_part(sku, sys_code)
        it = Item(
            sku=sku,
            barcode=bc,
            name_en=en,
            name_ar=ar,
            item_type="part",
            category_id=cat_obj.id if cat_obj else None,
            part_system_id=sys_map[sys_code].id,
            part_subsystem_id=sub_map[demo_subsystem_by_sku[sku]].id if sku in demo_subsystem_by_sku and demo_subsystem_by_sku[sku] in sub_map else None,
            brand=brand,
            variant=var,
            oem_number=oem,
            part_grade=grade,
            shelf_location=bin_loc,
            is_universal=False,
            unit=unit,
            cost_fils=cost,
            price_fils=price,
            low_stock_threshold=thresh,
        )
        db.add(it)
        db.flush()
        for mk_name, md_name, yf, yt in fits:
            add_fit(it, mk_name, md_name, yf, yt)
        if branches:
            adjust_stock(db, branch_id=branches[0].id, item=it, qty_delta=q1, movement_type="purchase_in", unit_cost_fils=cost, notes="Opening stock", user_id=admin.id if admin else None)
            if len(branches) > 1:
                adjust_stock(db, branch_id=branches[1].id, item=it, qty_delta=q2, movement_type="purchase_in", unit_cost_fils=cost, notes="Opening stock", user_id=admin.id if admin else None)

    db.commit()
