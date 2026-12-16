from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user
from app.database import get_db
from app.models import Customer, CustomerLedger, Sale, User, Vehicle

router = APIRouter(prefix="/api/customers", tags=["customers"])


class CustomerCreate(BaseModel):
    name: str
    phone: str
    email: str = ""
    notes: str = ""


class CustomerUpdate(BaseModel):
    name: str | None = None
    phone: str | None = None
    email: str | None = None
    notes: str | None = None


class VehicleCreate(BaseModel):
    plate_number: str
    make: str = ""
    model: str = ""
    year: int | None = None
    vin: str = ""
    last_odometer: int | None = None
    notes: str = ""


class CreditPaymentIn(BaseModel):
    amount_fils: int
    payment_method: str = "cash"
    reference: str = ""
    notes: str = ""
    branch_id: int | None = None


def _serialize_vehicle(v: Vehicle) -> dict:
    return {
        "id": v.id,
        "customer_id": v.customer_id,
        "plate_number": v.plate_number,
        "make": v.make,
        "model": v.model,
        "year": v.year,
        "vin": v.vin,
        "last_odometer": v.last_odometer,
        "notes": v.notes,
    }


def _serialize_customer(c: Customer) -> dict:
    return {
        "id": c.id,
        "name": c.name,
        "phone": c.phone,
        "email": c.email,
        "notes": c.notes,
        "credit_balance_fils": c.credit_balance_fils,
        "loyalty_points": c.loyalty_points,
        "vehicles": [_serialize_vehicle(v) for v in c.vehicles],
    }


@router.get("")
def list_customers(
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    rows = db.query(Customer).options(joinedload(Customer.vehicles)).order_by(Customer.name).all()
    if q and q.strip():
        needle = q.strip().lower()
        rows = [
            c for c in rows
            if needle in c.name.lower()
            or needle in c.phone.lower()
            or any(needle in v.plate_number.lower() or needle in (v.make + " " + v.model).lower() for v in c.vehicles)
        ]
    return [_serialize_customer(c) for c in rows]


@router.post("")
def create_customer(
    body: CustomerCreate,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    if db.query(Customer).filter(Customer.phone == body.phone.strip()).first():
        raise HTTPException(status_code=400, detail="Customer with this phone already exists")
    c = Customer(name=body.name.strip(), phone=body.phone.strip(), email=body.email.strip(), notes=body.notes.strip())
    db.add(c)
    db.commit()
    db.refresh(c)
    return _serialize_customer(c)


@router.patch("/{customer_id}")
def update_customer(
    customer_id: int,
    body: CustomerUpdate,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    c = db.query(Customer).options(joinedload(Customer.vehicles)).filter(Customer.id == customer_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Customer not found")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(c, k, v)
    db.commit()
    db.refresh(c)
    return _serialize_customer(c)


@router.post("/{customer_id}/vehicles")
def add_vehicle(
    customer_id: int,
    body: VehicleCreate,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    c = db.query(Customer).filter(Customer.id == customer_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Customer not found")
    v = Vehicle(
        customer_id=customer_id,
        plate_number=body.plate_number.strip().upper(),
        make=body.make.strip(),
        model=body.model.strip(),
        year=body.year,
        vin=body.vin.strip(),
        last_odometer=body.last_odometer,
        notes=body.notes.strip(),
    )
    db.add(v)
    db.commit()
    db.refresh(v)
    return _serialize_vehicle(v)


@router.get("/{customer_id}/history")
def customer_history(
    customer_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    c = db.query(Customer).options(joinedload(Customer.vehicles)).filter(Customer.id == customer_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Customer not found")
    sales = (
        db.query(Sale)
        .options(joinedload(Sale.vehicle), joinedload(Sale.lines))
        .filter(Sale.customer_id == customer_id)
        .order_by(Sale.created_at.desc())
        .limit(50)
        .all()
    )
    ledger = (
        db.query(CustomerLedger)
        .filter(CustomerLedger.customer_id == customer_id)
        .order_by(CustomerLedger.created_at.desc())
        .limit(50)
        .all()
    )
    return {
        "customer": _serialize_customer(c),
        "sales": [
            {
                "id": s.id,
                "invoice_no": s.invoice_no,
                "status": s.status,
                "total_fils": s.total_fils,
                "odometer": s.odometer,
                "vehicle_plate": s.vehicle.plate_number if s.vehicle else None,
                "vehicle_label": f"{s.vehicle.make} {s.vehicle.model}".strip() if s.vehicle else None,
                "items_count": len(s.lines),
                "created_at": s.created_at.isoformat(),
            }
            for s in sales
        ],
        "ledger": [
            {
                "id": e.id,
                "entry_type": e.entry_type,
                "amount_fils": e.amount_fils,
                "payment_method": e.payment_method,
                "reference": e.reference,
                "notes": e.notes,
                "created_at": e.created_at.isoformat(),
            }
            for e in ledger
        ],
    }


@router.post("/{customer_id}/payments")
def record_credit_payment(
    customer_id: int,
    body: CreditPaymentIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if body.amount_fils <= 0:
        raise HTTPException(status_code=400, detail="Payment amount must be positive")
    c = db.query(Customer).filter(Customer.id == customer_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Customer not found")
    c.credit_balance_fils -= body.amount_fils
    entry = CustomerLedger(
        customer_id=customer_id,
        branch_id=body.branch_id or user.branch_id,
        entry_type="payment",
        amount_fils=-body.amount_fils,
        payment_method=body.payment_method,
        reference=body.reference.strip(),
        notes=body.notes.strip() or "Account payment",
        user_id=user.id,
    )
    db.add(entry)
    db.commit()
    db.refresh(c)
    return {"credit_balance_fils": c.credit_balance_fils, "ledger_id": entry.id}
