import { Lang } from '../types';

const dict: Record<string, { en: string; ar: string }> = {
  appName: { en: 'Nexera POS Retail', ar: 'نكسيرا نقاط البيع والورش' },
  appSub: { en: 'Garage & Spare Parts', ar: 'الكراج وقطع الغيار' },
  dashboard: { en: 'Dashboard', ar: 'لوحة التحكم' },
  posTerminal: { en: 'POS Terminal', ar: 'نقطة البيع' },
  salesHistory: { en: 'Sales & Returns', ar: 'المبيعات والمرتجعات' },
  catalog: { en: 'Parts & Services', ar: 'القطع والخدمات' },
  inventory: { en: 'Inventory', ar: 'المخزون' },
  purchasing: { en: 'Purchasing', ar: 'المشتريات' },
  customers: { en: 'Customers & Vehicles', ar: 'العملاء والمركبات' },
  reports: { en: 'Reports', ar: 'التقارير' },
  settings: { en: 'Branches & Users', ar: 'الفروع والمستخدمين' },
  logout: { en: 'Sign Out', ar: 'تسجيل الخروج' },
  loginTitle: { en: 'Sign in to POS Retail', ar: 'تسجيل الدخول إلى نقطة البيع' },
  username: { en: 'Username', ar: 'اسم المستخدم' },
  password: { en: 'Password', ar: 'كلمة المرور' },
  pinLogin: { en: 'Cashier PIN', ar: 'رمز الكاشير' },
  passwordLogin: { en: 'Username & Password', ar: 'اسم المستخدم وكلمة المرور' },
  signIn: { en: 'Sign In', ar: 'دخول' },
  branch: { en: 'Branch', ar: 'الفرع' },
  allBranches: { en: 'All Branches', ar: 'كل الفروع' },
  searchBarcode: { en: 'Scan barcode or search SKU / part / service...', ar: 'امسح الباركود أو ابحث بالرمز أو الاسم...' },
  all: { en: 'All', ar: 'الكل' },
  parts: { en: 'Parts', ar: 'قطع غيار' },
  services: { en: 'Services', ar: 'خدمات' },
  cart: { en: 'Current Ticket', ar: 'الفاتورة الحالية' },
  emptyCart: { en: 'Scan a barcode or tap an item to start', ar: 'امسح الباركود أو اختر صنفاً للبدء' },
  customer: { en: 'Customer', ar: 'العميل' },
  walkIn: { en: 'Walk-in Customer', ar: 'عميل عابر' },
  vehicle: { en: 'Vehicle', ar: 'المركبة' },
  odometer: { en: 'Odometer (km)', ar: 'العداد (كم)' },
  notes: { en: 'Job / Ticket Notes', ar: 'ملاحظات العمل / الفاتورة' },
  subtotal: { en: 'Subtotal', ar: 'المجموع الفرعي' },
  discount: { en: 'Discount', ar: 'الخصم' },
  total: { en: 'Total', ar: 'الإجمالي' },
  holdJob: { en: 'Hold / Park Job', ar: 'تعليق أمر العمل' },
  heldJobs: { en: 'Held Jobs', ar: 'أوامر العمل المعلقة' },
  checkout: { en: 'Pay / Checkout', ar: 'الدفع وإصدار الفاتورة' },
  clear: { en: 'Clear', ar: 'مسح' },
  shiftOpen: { en: 'Shift Open', ar: 'الوردية مفتوحة' },
  noShift: { en: 'No Open Shift', ar: 'لا توجد وردية مفتوحة' },
  openShift: { en: 'Open Shift', ar: 'فتح وردية' },
  closeShift: { en: 'Close Shift', ar: 'إغلاق الوردية' },
  cash: { en: 'Cash', ar: 'نقدي' },
  knet: { en: 'KNET', ar: 'كي نت' },
  link: { en: 'Payment Link', ar: 'رابط دفع' },
  card: { en: 'Card', ar: 'بطاقة' },
  credit: { en: 'Customer Credit', ar: 'آجل على العميل' },
  paid: { en: 'Paid', ar: 'المدفوع' },
  change: { en: 'Change', ar: 'الباقي' },
  remaining: { en: 'Remaining', ar: 'المتبقي' },
  completeSale: { en: 'Complete Sale', ar: 'إتمام البيع' },
  cancel: { en: 'Cancel', ar: 'إلغاء' },
  save: { en: 'Save', ar: 'حفظ' },
  printReceipt: { en: '80mm Receipt', ar: 'إيصال 80مم' },
  printA4: { en: 'A4 Invoice', ar: 'فاتورة A4' },
  print: { en: 'Print', ar: 'طباعة' },
  close: { en: 'Close', ar: 'إغلاق' },
  returnItems: { en: 'Return / Refund', ar: 'مرتجع / استرداد' },
  lowStock: { en: 'Low Stock', ar: 'مخزون منخفض' },
  inStock: { en: 'In Stock', ar: 'متوفر' },
  bundle: { en: 'Bundle', ar: 'باقة' },
  netSales: { en: 'Net Sales', ar: 'صافي المبيعات' },
  partsSales: { en: 'Parts Sales', ar: 'مبيعات القطع' },
  servicesSales: { en: 'Services Revenue', ar: 'إيرادات الخدمات' },
  grossProfit: { en: 'Gross Profit', ar: 'إجمالي الربح' },
  stockValuation: { en: 'Stock Valuation', ar: 'قيمة المخزون' },
  receivables: { en: 'Customer Receivables', ar: 'ذمم العملاء' },
  purchases: { en: 'Purchases Received', ar: 'المشتريات المستلمة' },
};

export function tr(key: string, lang: Lang): string {
  return dict[key]?.[lang] ?? key;
}

export function t(lang: Lang, en: string, ar: string): string {
  return lang === 'ar' ? ar : en;
}

const roleMap: Record<string, string> = {
  admin: 'مدير النظام',
  manager: 'مدير فرع',
  cashier: 'كاشير',
  storekeeper: 'أمين مخزن',
};

const statusMap: Record<string, string> = {
  completed: 'مكتمل',
  held: 'معلق',
  partial_refund: 'استرداد جزئي',
  refunded: 'مسترد',
  voided: 'ملغي',
  open: 'مفتوحة',
  closed: 'مغلقة',
  ordered: 'تم الطلب',
  received: 'تم الاستلام',
  active: 'نشط',
};

const methodMap: Record<string, string> = {
  cash: 'نقدي',
  knet: 'كي نت',
  link: 'رابط دفع',
  card: 'بطاقة',
  credit: 'آجل',
};

const movementMap: Record<string, string> = {
  sale_out: 'صرف بيع',
  purchase_in: 'استلام شراء',
  return_in: 'مرتجع بيع',
  adjustment: 'تعديل مخزون',
  count_adjust: 'جرد مخزون',
  transfer_out: 'تحويل صادر',
  transfer_in: 'تحويل وارد',
  seed_in: 'رصيد افتتاحي',
};

const ledgerMap: Record<string, string> = {
  charge: 'قيد آجل',
  payment: 'دفعة سداد',
  refund: 'استرداد رصيد',
};

const unitMap: Record<string, string> = {
  pcs: 'قطعة',
  set: 'طقم',
  ltr: 'لتر',
  job: 'خدمة',
  hr: 'ساعة',
};

export function trRole(role: string, lang: Lang): string {
  return lang === 'ar' ? roleMap[role] ?? role : role;
}

export function trStatus(status: string, lang: Lang): string {
  return lang === 'ar' ? statusMap[status] ?? status : status.replace('_', ' ');
}

export function trMethod(method: string, lang: Lang): string {
  return lang === 'ar' ? methodMap[method] ?? method : method;
}

export function trMovement(mv: string, lang: Lang): string {
  return lang === 'ar' ? movementMap[mv] ?? mv : mv.replace('_', ' ');
}

export function trLedgerType(et: string, lang: Lang): string {
  return lang === 'ar' ? ledgerMap[et] ?? et : et;
}

export function trUnit(unit: string, lang: Lang): string {
  return lang === 'ar' ? unitMap[unit] ?? unit : unit;
}

export function trItemType(itemType: string, lang: Lang): string {
  if (lang === 'ar') return itemType === 'service' ? 'خدمة' : 'قطعة غيار';
  return itemType === 'service' ? 'service' : 'part';
}
