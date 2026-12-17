export type Lang = 'en' | 'ar';

export interface User {
  id: number;
  username: string;
  full_name: string;
  role: 'admin' | 'manager' | 'cashier' | 'storekeeper';
  branch_id: number | null;
  branch_name_en: string | null;
  branch_name_ar: string | null;
  has_pin: boolean;
  is_active: boolean;
}

export interface Branch {
  id: number;
  code: string;
  name_en: string;
  name_ar: string;
  phone: string;
  address: string;
  is_active: boolean;
}

export interface Category {
  id: number;
  name_en: string;
  name_ar: string;
  item_type: 'part' | 'service';
  sort_order: number;
}

export interface BundlePart {
  part_item_id: number;
  part_sku: string;
  part_name_en: string;
  part_name_ar: string;
  qty: number;
}

export interface VehicleOrigin {
  id: number;
  code: string;
  name_en: string;
  name_ar: string;
}

export interface VehicleMake {
  id: number;
  origin_id: number;
  name_en: string;
  name_ar: string;
}

/** Car Structure explorer drawing set for a vehicle model */
export type BodyType = 'sedan' | 'suv' | 'pickup' | 'hatchback' | 'van';

export interface VehicleModel {
  id: number;
  make_id: number;
  name_en: string;
  name_ar: string;
  /** Empty = not set; the explorer then uses the sedan drawings */
  body_type?: BodyType | null;
}

export interface PartSystem {
  id: number;
  code: string;
  name_en: string;
  name_ar: string;
}

// 'exterior' = the older general body view; front/rear/left/right hold the finer body zones
export type DiagramView = 'front' | 'rear' | 'left' | 'right' | 'exterior' | 'interior' | 'engine' | 'chassis';

export interface PartSubsystem {
  id: number;
  part_system_id: number;
  code: string;
  name_en: string;
  name_ar: string;
  diagram_view: DiagramView;
  hotspot_key: string;
}

export interface TaxonomyData {
  origins: VehicleOrigin[];
  makes: VehicleMake[];
  models: VehicleModel[];
  part_systems: PartSystem[];
  part_subsystems: PartSubsystem[];
  years: number[];
}

export interface ItemFitment {
  id?: number;
  origin_id: number | null;
  origin_name_en?: string | null;
  origin_name_ar?: string | null;
  make_id: number | null;
  make_name_en?: string | null;
  make_name_ar?: string | null;
  model_id: number | null;
  model_name_en?: string | null;
  model_name_ar?: string | null;
  year_from: number | null;
  year_to: number | null;
  notes?: string;
}

export interface CatalogItem {
  id: number;
  sku: string;
  barcode: string | null;
  name_en: string;
  name_ar: string;
  item_type: 'part' | 'service';
  category_id: number | null;
  category_name_en: string | null;
  category_name_ar: string | null;
  part_system_id: number | null;
  part_system_code: string | null;
  part_system_name_en: string | null;
  part_system_name_ar: string | null;
  part_subsystem_id: number | null;
  part_subsystem_code: string | null;
  part_subsystem_name_en: string | null;
  part_subsystem_name_ar: string | null;
  part_subsystem_view: DiagramView | null;
  brand: string;
  variant: string;
  oem_number: string;
  part_grade: string;
  shelf_location: string;
  is_universal: boolean;
  unit: string;
  cost_fils: number;
  price_fils: number;
  low_stock_threshold: number;
  is_active: boolean;
  stock_qty: number | null;
  is_low_stock: boolean;
  fitments: ItemFitment[];
  bundle_parts: BundlePart[];
}

export interface Vehicle {
  id: number;
  customer_id: number;
  plate_number: string;
  make: string;
  model: string;
  year: number | null;
  vin: string;
  last_odometer: number | null;
  notes: string;
}

export interface Customer {
  id: number;
  name: string;
  phone: string;
  email: string;
  notes: string;
  credit_balance_fils: number;
  loyalty_points: number;
  vehicles: Vehicle[];
}

export interface Shift {
  id: number;
  branch_id: number;
  branch_name_en: string;
  branch_name_ar: string;
  user_id: number;
  user_name: string;
  status: 'open' | 'closed';
  opening_cash_fils: number;
  closing_cash_fils: number | null;
  expected_cash_fils: number;
  variance_fils: number | null;
  sales_count: number;
  total_sales_fils: number;
  total_refunds_fils: number;
  cash_refunds_fils: number;
  payments_by_method: Record<string, number>;
  notes: string;
  opened_at: string;
  closed_at: string | null;
}

export interface SaleLine {
  id: number;
  item_id: number;
  item_name_en: string;
  item_name_ar: string;
  item_type: 'part' | 'service';
  sku: string;
  qty: number;
  unit_price_fils: number;
  unit_cost_fils: number;
  discount_fils: number;
  line_total_fils: number;
  returned_qty: number;
}

export interface SalePayment {
  id: number;
  method: string;
  amount_fils: number;
  reference: string;
}

export interface Sale {
  id: number;
  invoice_no: string;
  branch_id: number;
  branch_name_en: string;
  branch_name_ar: string;
  branch_phone: string;
  branch_address: string;
  shift_id: number | null;
  user_id: number;
  cashier_name: string;
  customer_id: number | null;
  customer_name: string | null;
  customer_phone: string | null;
  vehicle_id: number | null;
  vehicle_plate: string | null;
  vehicle_make: string | null;
  vehicle_model: string | null;
  vehicle_year: number | null;
  odometer: number | null;
  status: string;
  ticket_notes: string;
  subtotal_fils: number;
  discount_fils: number;
  total_fils: number;
  paid_fils: number;
  change_fils: number;
  created_at: string;
  completed_at: string | null;
  lines: SaleLine[];
  payments: SalePayment[];
  returns: Array<{
    id: number;
    return_no: string;
    reason: string;
    total_refund_fils: number;
    refund_method: string;
    restock_parts: boolean;
    created_at: string;
  }>;
}

export interface Supplier {
  id: number;
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
}

export interface PurchaseOrder {
  id: number;
  po_number: string;
  supplier_id: number;
  supplier_name: string;
  branch_id: number;
  branch_name_en: string;
  branch_name_ar: string;
  status: string;
  supplier_invoice_no: string;
  notes: string;
  total_fils: number;
  created_at: string;
  received_at: string | null;
  lines: Array<{
    id: number;
    item_id: number;
    sku: string;
    item_name_en: string;
    item_name_ar: string;
    qty_ordered: number;
    qty_received: number;
    unit_cost_fils: number;
    line_total_fils: number;
  }>;
}
