from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Branch(Base):
    __tablename__ = "branches"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(32), unique=True, nullable=False)
    name_en = Column(String(120), nullable=False)
    name_ar = Column(String(120), nullable=False)
    phone = Column(String(40), default="")
    address = Column(String(255), default="")
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(64), unique=True, nullable=False, index=True)
    full_name = Column(String(120), nullable=False)
    role = Column(String(32), nullable=False, default="cashier")  # admin, manager, cashier, storekeeper
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=True)
    pin_code = Column(String(16), nullable=True)
    password_hash = Column(String(255), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    branch = relationship("Branch")


class Category(Base):
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, index=True)
    name_en = Column(String(120), nullable=False)
    name_ar = Column(String(120), nullable=False)
    item_type = Column(String(16), nullable=False, default="part")  # part | service
    sort_order = Column(Integer, default=0, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)


class VehicleOrigin(Base):
    __tablename__ = "vehicle_origins"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(16), unique=True, nullable=False, index=True)
    name_en = Column(String(80), nullable=False)
    name_ar = Column(String(80), nullable=False)
    sort_order = Column(Integer, default=0)
    is_active = Column(Boolean, default=True, nullable=False)

    makes = relationship("VehicleMake", back_populates="origin")


class VehicleMake(Base):
    __tablename__ = "vehicle_makes"

    id = Column(Integer, primary_key=True, index=True)
    origin_id = Column(Integer, ForeignKey("vehicle_origins.id"), nullable=False, index=True)
    name_en = Column(String(80), nullable=False)
    name_ar = Column(String(80), nullable=False)
    sort_order = Column(Integer, default=0)
    is_active = Column(Boolean, default=True, nullable=False)

    origin = relationship("VehicleOrigin", back_populates="makes")
    models = relationship("VehicleModel", back_populates="make")


class VehicleModel(Base):
    __tablename__ = "vehicle_models"

    id = Column(Integer, primary_key=True, index=True)
    make_id = Column(Integer, ForeignKey("vehicle_makes.id"), nullable=False, index=True)
    name_en = Column(String(80), nullable=False)
    name_ar = Column(String(80), nullable=False)
    # Car Structure explorer drawing: sedan | suv | pickup | hatchback | van (NULL = not set, explorer uses sedan)
    body_type = Column(String(16), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)

    make = relationship("VehicleMake", back_populates="models")


class PartSystem(Base):
    __tablename__ = "part_systems"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(32), unique=True, nullable=False, index=True)
    name_en = Column(String(80), nullable=False)
    name_ar = Column(String(80), nullable=False)
    sort_order = Column(Integer, default=0)
    is_active = Column(Boolean, default=True, nullable=False)

    subsystems = relationship("PartSubsystem", back_populates="part_system")


class PartSubsystem(Base):
    __tablename__ = "part_subsystems"

    id = Column(Integer, primary_key=True, index=True)
    part_system_id = Column(Integer, ForeignKey("part_systems.id"), nullable=False, index=True)
    code = Column(String(48), unique=True, nullable=False, index=True)
    name_en = Column(String(100), nullable=False)
    name_ar = Column(String(100), nullable=False)
    diagram_view = Column(String(24), nullable=False, default="engine", index=True)  # front | rear | left | right | exterior | interior | engine | chassis
    hotspot_key = Column(String(48), nullable=False, default="")
    sort_order = Column(Integer, default=0)
    is_active = Column(Boolean, default=True, nullable=False)

    part_system = relationship("PartSystem", back_populates="subsystems")


class Item(Base):
    __tablename__ = "items"

    id = Column(Integer, primary_key=True, index=True)
    sku = Column(String(64), unique=True, nullable=False, index=True)
    barcode = Column(String(64), unique=True, nullable=True, index=True)
    name_en = Column(String(160), nullable=False)
    name_ar = Column(String(160), nullable=False)
    item_type = Column(String(16), nullable=False, default="part")  # part | service
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=True)
    part_system_id = Column(Integer, ForeignKey("part_systems.id"), nullable=True, index=True)
    part_subsystem_id = Column(Integer, ForeignKey("part_subsystems.id"), nullable=True, index=True)
    brand = Column(String(80), default="")
    variant = Column(String(120), default="")  # e.g. "5W-30 4L", "Front - Toyota Camry"
    oem_number = Column(String(80), default="", index=True)
    part_grade = Column(String(24), default="oem")  # oem | aftermarket | used | universal
    shelf_location = Column(String(64), default="")
    is_universal = Column(Boolean, default=False, nullable=False)
    unit = Column(String(24), default="pcs")  # pcs, ltr, set, job, hr
    cost_fils = Column(Integer, default=0, nullable=False)
    price_fils = Column(Integer, default=0, nullable=False)
    low_stock_threshold = Column(Float, default=5.0, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    category = relationship("Category")
    part_system = relationship("PartSystem")
    part_subsystem = relationship("PartSubsystem")
    fitments = relationship("ItemFitment", back_populates="item", cascade="all, delete-orphan")
    bundle_parts = relationship(
        "ServiceBundleItem",
        foreign_keys="ServiceBundleItem.service_item_id",
        back_populates="service_item",
        cascade="all, delete-orphan",
    )


class ItemFitment(Base):
    __tablename__ = "item_fitments"

    id = Column(Integer, primary_key=True, index=True)
    item_id = Column(Integer, ForeignKey("items.id", ondelete="CASCADE"), nullable=False, index=True)
    origin_id = Column(Integer, ForeignKey("vehicle_origins.id"), nullable=True, index=True)
    make_id = Column(Integer, ForeignKey("vehicle_makes.id"), nullable=True, index=True)
    model_id = Column(Integer, ForeignKey("vehicle_models.id"), nullable=True, index=True)
    year_from = Column(Integer, nullable=True, index=True)
    year_to = Column(Integer, nullable=True, index=True)
    notes = Column(String(120), default="")

    item = relationship("Item", back_populates="fitments")
    origin = relationship("VehicleOrigin")
    make = relationship("VehicleMake")
    model = relationship("VehicleModel")


class ServiceBundleItem(Base):
    __tablename__ = "service_bundle_items"

    id = Column(Integer, primary_key=True, index=True)
    service_item_id = Column(Integer, ForeignKey("items.id", ondelete="CASCADE"), nullable=False)
    part_item_id = Column(Integer, ForeignKey("items.id", ondelete="RESTRICT"), nullable=False)
    qty = Column(Float, nullable=False, default=1.0)

    service_item = relationship("Item", foreign_keys=[service_item_id], back_populates="bundle_parts")
    part_item = relationship("Item", foreign_keys=[part_item_id])


class BranchStock(Base):
    __tablename__ = "branch_stock"
    __table_args__ = (UniqueConstraint("branch_id", "item_id", name="uq_branch_item"),)

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, index=True)
    item_id = Column(Integer, ForeignKey("items.id"), nullable=False, index=True)
    qty = Column(Float, default=0.0, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    branch = relationship("Branch")
    item = relationship("Item")


class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(140), nullable=False)
    phone = Column(String(40), unique=True, nullable=False, index=True)
    email = Column(String(120), default="")
    notes = Column(Text, default="")
    credit_balance_fils = Column(Integer, default=0, nullable=False)  # positive = customer owes us
    loyalty_points = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    vehicles = relationship("Vehicle", back_populates="customer", cascade="all, delete-orphan")


class Vehicle(Base):
    __tablename__ = "vehicles"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="CASCADE"), nullable=False, index=True)
    plate_number = Column(String(40), nullable=False, index=True)
    make = Column(String(60), default="")
    model = Column(String(60), default="")
    year = Column(Integer, nullable=True)
    vin = Column(String(64), default="")
    last_odometer = Column(Integer, nullable=True)
    notes = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    customer = relationship("Customer", back_populates="vehicles")


class CustomerLedger(Base):
    __tablename__ = "customer_ledger"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=True)
    entry_type = Column(String(24), nullable=False)  # charge | payment | refund | adjustment
    amount_fils = Column(Integer, nullable=False)  # + increases balance owed, - reduces balance owed
    payment_method = Column(String(24), default="")
    reference = Column(String(64), default="")
    notes = Column(Text, default="")
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    customer = relationship("Customer")
    user = relationship("User")


class Shift(Base):
    __tablename__ = "shifts"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    status = Column(String(16), nullable=False, default="open")  # open | closed
    opening_cash_fils = Column(Integer, default=0, nullable=False)
    closing_cash_fils = Column(Integer, nullable=True)
    expected_cash_fils = Column(Integer, nullable=True)
    variance_fils = Column(Integer, nullable=True)
    notes = Column(Text, default="")
    opened_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    closed_at = Column(DateTime(timezone=True), nullable=True)

    branch = relationship("Branch")
    user = relationship("User")


class Sale(Base):
    __tablename__ = "sales"

    id = Column(Integer, primary_key=True, index=True)
    invoice_no = Column(String(48), unique=True, nullable=False, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, index=True)
    shift_id = Column(Integer, ForeignKey("shifts.id"), nullable=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    vehicle_id = Column(Integer, ForeignKey("vehicles.id"), nullable=True)
    odometer = Column(Integer, nullable=True)
    status = Column(String(24), nullable=False, default="held")  # held | completed | partial_refund | refunded | void
    ticket_notes = Column(Text, default="")
    subtotal_fils = Column(Integer, default=0, nullable=False)
    discount_fils = Column(Integer, default=0, nullable=False)
    total_fils = Column(Integer, default=0, nullable=False)
    paid_fils = Column(Integer, default=0, nullable=False)
    change_fils = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    branch = relationship("Branch")
    user = relationship("User")
    customer = relationship("Customer")
    vehicle = relationship("Vehicle")
    lines = relationship("SaleLine", back_populates="sale", cascade="all, delete-orphan")
    payments = relationship("SalePayment", back_populates="sale", cascade="all, delete-orphan")
    returns = relationship("SaleReturn", back_populates="sale")


class SaleLine(Base):
    __tablename__ = "sale_lines"

    id = Column(Integer, primary_key=True, index=True)
    sale_id = Column(Integer, ForeignKey("sales.id", ondelete="CASCADE"), nullable=False, index=True)
    item_id = Column(Integer, ForeignKey("items.id"), nullable=False)
    item_name_en = Column(String(160), nullable=False)
    item_name_ar = Column(String(160), nullable=False)
    item_type = Column(String(16), nullable=False)  # part | service
    sku = Column(String(64), nullable=False)
    qty = Column(Float, nullable=False, default=1.0)
    unit_price_fils = Column(Integer, nullable=False)
    unit_cost_fils = Column(Integer, nullable=False, default=0)
    discount_fils = Column(Integer, nullable=False, default=0)
    line_total_fils = Column(Integer, nullable=False)
    returned_qty = Column(Float, nullable=False, default=0.0)

    sale = relationship("Sale", back_populates="lines")
    item = relationship("Item")


class SalePayment(Base):
    __tablename__ = "sale_payments"

    id = Column(Integer, primary_key=True, index=True)
    sale_id = Column(Integer, ForeignKey("sales.id", ondelete="CASCADE"), nullable=False, index=True)
    method = Column(String(24), nullable=False)  # cash | knet | link | card | credit
    amount_fils = Column(Integer, nullable=False)
    reference = Column(String(64), default="")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    sale = relationship("Sale", back_populates="payments")


class SaleReturn(Base):
    __tablename__ = "sale_returns"

    id = Column(Integer, primary_key=True, index=True)
    return_no = Column(String(48), unique=True, nullable=False)
    sale_id = Column(Integer, ForeignKey("sales.id"), nullable=False, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    reason = Column(Text, default="")
    total_refund_fils = Column(Integer, nullable=False)
    refund_method = Column(String(24), nullable=False, default="cash")  # cash | knet | card | credit
    restock_parts = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    sale = relationship("Sale", back_populates="returns")
    user = relationship("User")
    lines = relationship("SaleReturnLine", back_populates="sale_return", cascade="all, delete-orphan")


class SaleReturnLine(Base):
    __tablename__ = "sale_return_lines"

    id = Column(Integer, primary_key=True, index=True)
    sale_return_id = Column(Integer, ForeignKey("sale_returns.id", ondelete="CASCADE"), nullable=False)
    sale_line_id = Column(Integer, ForeignKey("sale_lines.id"), nullable=False)
    item_id = Column(Integer, ForeignKey("items.id"), nullable=False)
    qty = Column(Float, nullable=False)
    refund_fils = Column(Integer, nullable=False)

    sale_return = relationship("SaleReturn", back_populates="lines")
    item = relationship("Item")


class Supplier(Base):
    __tablename__ = "suppliers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(140), nullable=False)
    phone = Column(String(40), default="")
    email = Column(String(120), default="")
    address = Column(String(255), default="")
    notes = Column(Text, default="")
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"

    id = Column(Integer, primary_key=True, index=True)
    po_number = Column(String(48), unique=True, nullable=False, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=False)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    status = Column(String(24), nullable=False, default="draft")  # draft | ordered | received | cancelled
    supplier_invoice_no = Column(String(64), default="")
    notes = Column(Text, default="")
    total_fils = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    received_at = Column(DateTime(timezone=True), nullable=True)

    supplier = relationship("Supplier")
    branch = relationship("Branch")
    user = relationship("User")
    lines = relationship("PurchaseOrderLine", back_populates="purchase_order", cascade="all, delete-orphan")


class PurchaseOrderLine(Base):
    __tablename__ = "purchase_order_lines"

    id = Column(Integer, primary_key=True, index=True)
    purchase_order_id = Column(Integer, ForeignKey("purchase_orders.id", ondelete="CASCADE"), nullable=False)
    item_id = Column(Integer, ForeignKey("items.id"), nullable=False)
    qty_ordered = Column(Float, nullable=False)
    qty_received = Column(Float, default=0.0, nullable=False)
    unit_cost_fils = Column(Integer, nullable=False)
    line_total_fils = Column(Integer, nullable=False)

    purchase_order = relationship("PurchaseOrder", back_populates="lines")
    item = relationship("Item")


class StockMovement(Base):
    __tablename__ = "stock_movements"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, index=True)
    item_id = Column(Integer, ForeignKey("items.id"), nullable=False, index=True)
    movement_type = Column(String(32), nullable=False)
    qty_delta = Column(Float, nullable=False)
    qty_after = Column(Float, nullable=False)
    unit_cost_fils = Column(Integer, default=0, nullable=False)
    reference_type = Column(String(32), default="")
    reference_id = Column(Integer, nullable=True)
    notes = Column(Text, default="")
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    branch = relationship("Branch")
    item = relationship("Item")
    user = relationship("User")


class StockTransfer(Base):
    __tablename__ = "stock_transfers"

    id = Column(Integer, primary_key=True, index=True)
    transfer_no = Column(String(48), unique=True, nullable=False)
    from_branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False)
    to_branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False)
    status = Column(String(24), nullable=False, default="completed")
    notes = Column(Text, default="")
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    completed_at = Column(DateTime(timezone=True), default=utcnow, nullable=True)

    from_branch = relationship("Branch", foreign_keys=[from_branch_id])
    to_branch = relationship("Branch", foreign_keys=[to_branch_id])
    user = relationship("User")
    lines = relationship("StockTransferLine", back_populates="transfer", cascade="all, delete-orphan")


class StockTransferLine(Base):
    __tablename__ = "stock_transfer_lines"

    id = Column(Integer, primary_key=True, index=True)
    transfer_id = Column(Integer, ForeignKey("stock_transfers.id", ondelete="CASCADE"), nullable=False)
    item_id = Column(Integer, ForeignKey("items.id"), nullable=False)
    qty = Column(Float, nullable=False)

    transfer = relationship("StockTransfer", back_populates="lines")
    item = relationship("Item")


class StockCount(Base):
    __tablename__ = "stock_counts"

    id = Column(Integer, primary_key=True, index=True)
    count_no = Column(String(48), unique=True, nullable=False)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False)
    status = Column(String(24), nullable=False, default="completed")
    notes = Column(Text, default="")
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    branch = relationship("Branch")
    user = relationship("User")
    lines = relationship("StockCountLine", back_populates="stock_count", cascade="all, delete-orphan")


class StockCountLine(Base):
    __tablename__ = "stock_count_lines"

    id = Column(Integer, primary_key=True, index=True)
    stock_count_id = Column(Integer, ForeignKey("stock_counts.id", ondelete="CASCADE"), nullable=False)
    item_id = Column(Integer, ForeignKey("items.id"), nullable=False)
    system_qty = Column(Float, nullable=False)
    counted_qty = Column(Float, nullable=False)
    variance_qty = Column(Float, nullable=False)

    stock_count = relationship("StockCount", back_populates="lines")
    item = relationship("Item")


class AppSetting(Base):
    """Shop-wide settings set by an admin or manager (new table: create_all adds it to an old database)."""

    __tablename__ = "app_settings"

    key = Column(String(64), primary_key=True)
    value = Column(String(255), nullable=False, default="")
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
