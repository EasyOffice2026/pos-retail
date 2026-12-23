import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  Banknote,
  Barcode,
  Car,
  CheckCircle2,
  Clock,
  CreditCard,
  Layers,
  Link2,
  Minus,
  Package,
  PauseCircle,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  UserPlus,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { api, formatKwd, kwdToFils } from '../lib/api';
import { t, tr, trUnit } from '../lib/i18n';
import { CatalogItem, Category, Customer, Lang, Sale, Shift, TaxonomyData } from '../types';
import { ReceiptModal } from '../components/ReceiptModal';
import { CarStructureExplorer } from '../components/CarStructureExplorer';
import { SparePartsBoard } from '../components/SparePartsBoard';
import { PartIllustration } from '../components/PartIllustration';
import {
  SparePartCategoryKey,
  classifySparePartType,
  detectPartVisualKind,
} from '../lib/sparePartType';
import {
  EMPTY_FITMENT_FILTER,
  FitmentFilterBar,
  FitmentFilterState,
  formatFitmentBadge,
  matchesFitmentFilter,
} from '../components/FitmentFilterBar';

interface CartLine {
  item: CatalogItem;
  qty: number;
  unit_price_fils: number;
}

interface PayRow {
  method: string;
  amount_kwd: string;
  reference: string;
}

interface Props {
  lang: Lang;
  branchId: number | null;
}

export function PosTerminalPage({ lang, branchId }: Props) {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [taxonomy, setTaxonomy] = useState<TaxonomyData | null>(null);
  const [fitFilter, setFitFilter] = useState<FitmentFilterState>(EMPTY_FITMENT_FILTER);
  const [partType, setPartType] = useState<SparePartCategoryKey | null>(null);
  const [showSpareBoard, setShowSpareBoard] = useState(true);
  const [showCarStructure, setShowCarStructure] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [heldJobs, setHeldJobs] = useState<Sale[]>([]);
  const [shift, setShift] = useState<Shift | null>(null);

  const [typeFilter, setTypeFilter] = useState<'all' | 'part' | 'service'>('all');
  const [catFilter, setCatFilter] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  // Cart & ticket state
  const [activeSaleId, setActiveSaleId] = useState<number | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerId, setCustomerId] = useState<number | ''>('');
  const [vehicleId, setVehicleId] = useState<number | ''>('');
  const [odometer, setOdometer] = useState('');
  const [ticketNotes, setTicketNotes] = useState('');
  const [discountKwd, setDiscountKwd] = useState('');

  // Modals
  const [showHeld, setShowHeld] = useState(false);
  const [showPay, setShowPay] = useState(false);
  const [payRows, setPayRows] = useState<PayRow[]>([{ method: 'cash', amount_kwd: '', reference: '' }]);
  const [showShiftModal, setShowShiftModal] = useState<'open' | 'close' | null>(null);
  const [shiftCashKwd, setShiftCashKwd] = useState('50.000');
  const [shiftNotes, setShiftNotes] = useState('');
  const [receiptSale, setReceiptSale] = useState<Sale | null>(null);
  const [showQuickCust, setShowQuickCust] = useState(false);
  const [qcName, setQcName] = useState('');
  const [qcPhone, setQcPhone] = useState('');
  const [qcPlate, setQcPlate] = useState('');
  const [qcMake, setQcMake] = useState('');
  const [qcModel, setQcModel] = useState('');
  const [toast, setToast] = useState<{ text: string; tone?: 'ok' | 'err' } | null>(null);

  const flash = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 3000);
  };

  async function loadAll() {
    const bq = branchId ? `?branch_id=${branchId}` : '';
    const [it, cats, tax, custs, held, curShift] = await Promise.all([
      api<CatalogItem[]>(`/api/catalog/items${bq}`),
      api<Category[]>('/api/catalog/categories'),
      api<TaxonomyData>('/api/catalog/taxonomy'),
      api<Customer[]>('/api/customers'),
      api<Sale[]>(`/api/pos/sales?status=held${branchId ? `&branch_id=${branchId}` : ''}`),
      api<Shift | null>(`/api/pos/shifts/current${bq}`),
    ]);
    setItems(it);
    setCategories(cats);
    setTaxonomy(tax);
    setCustomers(custs);
    setHeldJobs(held);
    setShift(curShift);
  }

  useEffect(() => {
    loadAll().catch(() => {});
  }, [branchId]);

  // Keyboard shortcut: F2 or '/' focuses barcode/search bar when no modal is open
  useEffect(() => {
    const anyModalOpen = showPay || showHeld || showShiftModal !== null || showQuickCust || receiptSale !== null;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setShowHeld(false);
        setShowPay(false);
        setShowShiftModal(null);
        setShowQuickCust(false);
        return;
      }
      if (anyModalOpen) return;
      if (e.key === 'F2' || (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'SELECT')) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showPay, showHeld, showShiftModal, showQuickCust, receiptSale]);

  const selectedCustomer = customers.find((c) => c.id === customerId) ?? null;

  const subtotalFils = cart.reduce((s, l) => s + Math.round(l.unit_price_fils * l.qty), 0);
  const discountFils = Math.min(subtotalFils, Math.max(0, kwdToFils(discountKwd)));
  const totalFils = subtotalFils - discountFils;
  const totalUnits = cart.reduce((s, l) => s + l.qty, 0);

  const cartQtyMap = new Map<number, number>();
  for (const ln of cart) {
    cartQtyMap.set(ln.item.id, (cartQtyMap.get(ln.item.id) ?? 0) + ln.qty);
  }

  function addItemToCart(item: CatalogItem) {
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.item.id === item.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1 };
        return copy;
      }
      return [...prev, { item, qty: 1, unit_price_fils: item.price_fils }];
    });
  }

  async function handleBarcodeEnter(e: FormEvent) {
    e.preventDefault();
    const q = search.trim();
    if (!q) return;
    const qLower = q.toLowerCase();
    const exactCode = items.find(
      (i) => i.barcode?.toLowerCase() === qLower || i.sku.toLowerCase() === qLower
    );
    if (exactCode) {
      addItemToCart(exactCode);
      setSearch('');
      flash(t(lang, `Added ${exactCode.sku}`, `تمت إضافة ${exactCode.sku}`));
      return;
    }
    const oemMatchesInView = filteredItems.filter(
      (i) => i.oem_number && i.oem_number.toLowerCase() === qLower
    );
    if (oemMatchesInView.length === 1) {
      addItemToCart(oemMatchesInView[0]);
      setSearch('');
      flash(t(lang, `Added ${oemMatchesInView[0].sku}`, `تمت إضافة ${oemMatchesInView[0].sku}`));
      return;
    }
    if (oemMatchesInView.length > 1) {
      flash(
        t(
          lang,
          `${oemMatchesInView.length} parts share OEM ${q} — select one below`,
          `${oemMatchesInView.length} قطع تشترك في رقم الوكالة ${q} — اختر واحدة من القائمة`
        )
      );
      return;
    }
    const anyOemMatch = items.some((i) => i.oem_number && i.oem_number.toLowerCase() === qLower);
    if (anyOemMatch) {
      flash(
        t(
          lang,
          `OEM ${q} is hidden by the active vehicle filter`,
          `رقم الوكالة ${q} مخفي بسبب فلتر المركبة النشط`
        )
      );
      return;
    }
    try {
      const found = await api<CatalogItem>(
        `/api/catalog/items/lookup?code=${encodeURIComponent(q)}${branchId ? `&branch_id=${branchId}` : ''}`
      );
      addItemToCart(found);
      setSearch('');
      flash(t(lang, `Added ${found.sku}`, `تمت إضافة ${found.sku}`));
    } catch {
      // keep search text as filter
    }
  }

  function clearTicket() {
    setActiveSaleId(null);
    setCart([]);
    setCustomerId('');
    setVehicleId('');
    setOdometer('');
    setTicketNotes('');
    setDiscountKwd('');
  }

  function resumeHeld(sale: Sale) {
    setActiveSaleId(sale.id);
    setCustomerId(sale.customer_id ?? '');
    setVehicleId(sale.vehicle_id ?? '');
    setOdometer(sale.odometer != null ? String(sale.odometer) : '');
    setTicketNotes(sale.ticket_notes ?? '');
    setDiscountKwd(sale.discount_fils ? (sale.discount_fils / 1000).toFixed(3) : '');
    const restored: CartLine[] = [];
    for (const ln of sale.lines) {
      const item = items.find((i) => i.id === ln.item_id) ?? {
        id: ln.item_id,
        sku: ln.sku,
        barcode: null,
        name_en: ln.item_name_en,
        name_ar: ln.item_name_ar,
        item_type: ln.item_type,
        category_id: null,
        category_name_en: null,
        category_name_ar: null,
        part_system_id: null,
        part_system_code: null,
        part_system_name_en: null,
        part_system_name_ar: null,
        part_subsystem_id: null,
        part_subsystem_code: null,
        part_subsystem_name_en: null,
        part_subsystem_name_ar: null,
        part_subsystem_view: null,
        oem_number: '',
        part_grade: 'oem',
        shelf_location: '',
        is_universal: false,
        fitments: [],
        brand: '',
        variant: '',
        unit: 'pcs',
        cost_fils: ln.unit_cost_fils,
        price_fils: ln.unit_price_fils,
        low_stock_threshold: 0,
        is_active: true,
        stock_qty: null,
        is_low_stock: false,
        bundle_parts: [],
      };
      restored.push({ item, qty: ln.qty, unit_price_fils: ln.unit_price_fils });
    }
    setCart(restored);
    setShowHeld(false);
    flash(t(lang, `Resumed ${sale.invoice_no}`, `تم استئناف ${sale.invoice_no}`));
  }

  async function handleHoldJob() {
    if (cart.length === 0) return;
    const payload = {
      branch_id: branchId,
      customer_id: customerId || null,
      vehicle_id: vehicleId || null,
      odometer: odometer !== '' ? parseInt(odometer, 10) : null,
      ticket_notes: ticketNotes,
      discount_fils: discountFils,
      lines: cart.map((l) => ({ item_id: l.item.id, qty: l.qty, unit_price_fils: l.unit_price_fils })),
    };
    try {
      if (activeSaleId) {
        await api(`/api/pos/tickets/${activeSaleId}`, { method: 'PUT', body: JSON.stringify(payload) });
        flash(t(lang, 'Held job updated', 'تم تحديث أمر العمل المعلق'));
      } else {
        await api('/api/pos/tickets/hold', { method: 'POST', body: JSON.stringify(payload) });
        flash(t(lang, 'Job ticket parked / held', 'تم تعليق أمر العمل بنجاح'));
      }
      clearTicket();
      await loadAll();
    } catch (err) {
      flash(err instanceof Error ? err.message : t(lang, 'Failed to hold job', 'تعذر تعليق أمر العمل'), 'err');
    }
  }

  async function handleVoidHeld(id: number) {
    await api(`/api/pos/tickets/${id}/void`, { method: 'POST' });
    if (activeSaleId === id) clearTicket();
    flash(t(lang, 'Held ticket voided', 'تم إلغاء التذكرة المعلقة'));
    await loadAll();
  }

  function openCheckout() {
    if (cart.length === 0) return;
    setPayRows([{ method: 'cash', amount_kwd: (totalFils / 1000).toFixed(3), reference: '' }]);
    setShowPay(true);
  }

  const paidFils = payRows.reduce((s, r) => s + kwdToFils(r.amount_kwd), 0);
  const remainingFils = Math.max(0, totalFils - paidFils);
  const changeFils = Math.max(0, paidFils - totalFils);

  async function handleCompleteSale() {
    const payments = payRows
      .filter((r) => kwdToFils(r.amount_kwd) > 0)
      .map((r) => ({ method: r.method, amount_fils: kwdToFils(r.amount_kwd), reference: r.reference }));
    if (payments.length === 0) return;
    try {
      const completed = await api<Sale>('/api/pos/checkout', {
        method: 'POST',
        body: JSON.stringify({
          sale_id: activeSaleId,
          branch_id: branchId,
          customer_id: customerId || null,
          vehicle_id: vehicleId || null,
          odometer: odometer !== '' ? parseInt(odometer, 10) : null,
          ticket_notes: ticketNotes,
          discount_fils: discountFils,
          lines: cart.map((l) => ({ item_id: l.item.id, qty: l.qty, unit_price_fils: l.unit_price_fils })),
          payments,
        }),
      });
      setShowPay(false);
      clearTicket();
      setReceiptSale(completed);
      await loadAll();
    } catch (err) {
      flash(err instanceof Error ? err.message : t(lang, 'Checkout failed', 'فشل إتمام البيع'), 'err');
    }
  }

  async function handleShiftSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      if (showShiftModal === 'open') {
        await api('/api/pos/shifts/open', {
          method: 'POST',
          body: JSON.stringify({ branch_id: branchId, opening_cash_fils: kwdToFils(shiftCashKwd), notes: shiftNotes }),
        });
        flash(t(lang, 'Shift opened', 'تم فتح الوردية'));
      } else if (showShiftModal === 'close' && shift) {
        await api(`/api/pos/shifts/${shift.id}/close`, {
          method: 'POST',
          body: JSON.stringify({ closing_cash_fils: kwdToFils(shiftCashKwd), notes: shiftNotes }),
        });
        flash(t(lang, 'Shift closed', 'تم إغلاق الوردية'));
      }
      setShowShiftModal(null);
      setShiftNotes('');
      await loadAll();
    } catch (err) {
      flash(err instanceof Error ? err.message : t(lang, 'Shift action failed', 'فشلت عملية الوردية'), 'err');
    }
  }

  async function handleQuickCustomer(e: FormEvent) {
    e.preventDefault();
    try {
      const c = await api<Customer>('/api/customers', {
        method: 'POST',
        body: JSON.stringify({ name: qcName, phone: qcPhone }),
      });
      let vid: number | '' = '';
      if (qcPlate.trim()) {
        const v = await api<{ id: number }>(`/api/customers/${c.id}/vehicles`, {
          method: 'POST',
          body: JSON.stringify({ plate_number: qcPlate, make: qcMake, model: qcModel }),
        });
        vid = v.id;
      }
      await loadAll();
      setCustomerId(c.id);
      setVehicleId(vid);
      setShowQuickCust(false);
      setQcName('');
      setQcPhone('');
      setQcPlate('');
      setQcMake('');
      setQcModel('');
      flash(t(lang, 'Customer added', 'تمت إضافة العميل'));
    } catch (err) {
      flash(err instanceof Error ? err.message : t(lang, 'Could not add customer', 'تعذر إضافة العميل'), 'err');
    }
  }

  const selectedVehicle = selectedCustomer?.vehicles.find((v) => v.id === vehicleId) ?? null;

  function applyVehicleToFitment() {
    if (!selectedVehicle || !taxonomy) return;
    const makeText = selectedVehicle.make.trim();
    const modelText = selectedVehicle.model.trim();
    const mk = taxonomy.makes.find(
      (m) => m.name_en.toLowerCase() === makeText.toLowerCase() || m.name_ar === makeText
    );
    if (!mk) {
      setFitFilter(EMPTY_FITMENT_FILTER);
      flash(
        t(
          lang,
          `Make "${makeText}" is not in Car Data yet — cleared vehicle filter; add it in Catalog`,
          `الشركة "${makeText}" غير مضافة في بيانات السيارات بعد — تم مسح الفلتر؛ أضفها في الكتالوج`
        )
      );
      return;
    }
    const md = modelText
      ? taxonomy.models.find(
          (m) =>
            m.make_id === mk.id &&
            (m.name_en.toLowerCase() === modelText.toLowerCase() || m.name_ar === modelText)
        )
      : undefined;
    if (modelText && !md) {
      setFitFilter(EMPTY_FITMENT_FILTER);
      flash(
        t(
          lang,
          `Model "${makeText} ${modelText}" is not in Car Data yet — cleared vehicle filter; add it in Catalog`,
          `الموديل "${makeText} ${modelText}" غير مضاف في بيانات السيارات بعد — تم مسح الفلتر؛ أضفه في الكتالوج`
        )
      );
      return;
    }
    setFitFilter({
      ...EMPTY_FITMENT_FILTER,
      originId: mk.origin_id,
      makeId: mk.id,
      modelId: md ? md.id : null,
      year: selectedVehicle.year ?? null,
      includeUniversal: true,
    });
    flash(
      t(
        lang,
        `Filtered parts for ${makeText} ${modelText} ${selectedVehicle.year ?? ''}`.trim(),
        `تمت تصفية القطع لمركبة ${makeText} ${modelText} ${selectedVehicle.year ?? ''}`.trim()
      )
    );
  }

  const matchesSearch = (it: CatalogItem) => {
    if (!search.trim()) return true;
    const n = search.trim().toLowerCase();
    return (
      it.sku.toLowerCase().includes(n) ||
      (it.barcode ?? '').toLowerCase().includes(n) ||
      (it.oem_number ?? '').toLowerCase().includes(n) ||
      (it.shelf_location ?? '').toLowerCase().includes(n) ||
      it.name_en.toLowerCase().includes(n) ||
      it.name_ar.toLowerCase().includes(n) ||
      it.brand.toLowerCase().includes(n) ||
      it.variant.toLowerCase().includes(n)
    );
  };

  const boardItems = items.filter((it) => {
    if (catFilter && it.category_id !== catFilter) return false;
    return matchesSearch(it);
  });

  const filteredItems = items.filter((it) => {
    if (typeFilter !== 'all' && it.item_type !== typeFilter) return false;
    if (catFilter && it.category_id !== catFilter) return false;
    if (typeFilter !== 'service' && partType && (it.item_type !== 'part' || classifySparePartType(it) !== partType)) return false;
    if (typeFilter !== 'service' && !matchesFitmentFilter(it, fitFilter, taxonomy)) return false;
    return matchesSearch(it);
  });

  const payMethodOptions = [
    { id: 'cash', label: tr('cash', lang), icon: Banknote },
    { id: 'knet', label: tr('knet', lang), icon: CreditCard },
    { id: 'link', label: tr('link', lang), icon: Link2 },
    { id: 'card', label: tr('card', lang), icon: CreditCard },
    { id: 'credit', label: tr('credit', lang), icon: Wallet, disabled: !customerId },
  ];

  return (
    <div className="space-y-4">
      {toast && (
        <div
          className={`fixed bottom-5 end-5 z-50 flex items-center gap-2 text-xs font-semibold px-4 py-3 rounded-2xl shadow-xl border transition-all ${
            toast.tone === 'err'
              ? 'bg-red-600 text-white border-red-500'
              : 'bg-slate-900 text-white border-slate-800'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast.text}</span>
        </div>
      )}

      {/* Top Shift & Held Jobs Bar */}
      <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {shift ? (
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 ring-1 ring-emerald-200/70 px-3 py-1.5 rounded-full">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span>{tr('shiftOpen', lang)}</span>
              <span className="text-emerald-400">·</span>
              <span className="tabular-nums">
                {shift.sales_count} {t(lang, 'sales', 'مبيعات')} ({formatKwd(shift.total_sales_fils)})
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-amber-50 ring-1 ring-amber-200/70 px-3 py-1.5 rounded-full">
              <Clock className="w-3.5 h-3.5" />
              {tr('noShift', lang)}
            </span>
          )}
          <button
            onClick={() => {
              setShiftCashKwd(shift ? (shift.expected_cash_fils / 1000).toFixed(3) : '50.000');
              setShowShiftModal(shift ? 'close' : 'open');
            }}
            className="text-xs font-semibold px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:border-slate-300 transition"
          >
            {shift ? tr('closeShift', lang) : tr('openShift', lang)}
          </button>
        </div>

        <button
          onClick={() => setShowHeld(true)}
          className="inline-flex items-center gap-2 text-xs font-semibold px-3.5 py-1.5 rounded-xl bg-violet-50 text-violet-700 ring-1 ring-violet-200/80 hover:bg-violet-100 transition"
        >
          <PauseCircle className="w-4 h-4" />
          <span>{tr('heldJobs', lang)}</span>
          <span className="px-1.5 py-0.5 rounded-full bg-violet-600 text-white text-[10px] font-bold tabular-nums">
            {heldJobs.length}
          </span>
        </button>
      </div>

      {/* Main Split POS Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Search, Categories & Item Tiles */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-3.5">
          <form onSubmit={handleBarcodeEnter} className="relative">
            <Barcode className="w-4 h-4 text-slate-400 absolute start-4 top-3.5" />
            <input
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('searchBarcode', lang)}
              className="w-full ps-11 pe-16 py-3 rounded-2xl bg-white ring-1 ring-slate-200/90 shadow-2xs text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute end-3.5 top-3 p-0.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <kbd className="hidden sm:inline-flex items-center absolute end-3.5 top-3 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-mono text-slate-500">
                F2
              </kbd>
            )}
          </form>

          {/* Filter Strip */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex p-1 rounded-xl bg-white ring-1 ring-slate-200/80 shadow-2xs">
              {(['all', 'part', 'service'] as const).map((tp) => (
                <button
                  key={tp}
                  onClick={() => {
                    setTypeFilter(tp);
                    setCatFilter(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    typeFilter === tp
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tp === 'all' ? tr('all', lang) : tp === 'part' ? tr('parts', lang) : tr('services', lang)}
                </button>
              ))}
            </div>
            <span className="w-px h-5 bg-slate-200 mx-1 hidden sm:block" />
            {categories
              .filter((c) => typeFilter === 'all' || c.item_type === typeFilter)
              .map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCatFilter(catFilter === c.id ? null : c.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    catFilter === c.id
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-white ring-1 ring-slate-200/80 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  {lang === 'ar' ? c.name_ar : c.name_en}
                </button>
              ))}
            {typeFilter !== 'service' && (
              <div className="ms-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowSpareBoard((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                    showSpareBoard || partType
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {t(lang, 'Spare Parts', 'قطع الغيار')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCarStructure((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                    showCarStructure || fitFilter.partSubsystemId
                      ? 'bg-slate-900 text-white shadow-xs ring-1 ring-blue-500/40'
                      : 'bg-blue-50 text-blue-700 ring-1 ring-blue-200 hover:bg-blue-100'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  {t(lang, 'Car Structure', 'هيكل السيارة')}
                </button>
              </div>
            )}
          </div>

          {/* 3-Row Visual Spare Parts Layout (Part Types -> Origin -> Brand Trademarks with availability) */}
          {typeFilter !== 'service' && showSpareBoard && (
            <SparePartsBoard
              lang={lang}
              taxonomy={taxonomy}
              items={boardItems}
              partType={partType}
              onChangePartType={setPartType}
              fitFilter={fitFilter}
              onChangeFilter={setFitFilter}
            />
          )}

          {/* Interactive Visual Car Structure Explorer */}
          {typeFilter !== 'service' && showCarStructure && (
            <CarStructureExplorer
              lang={lang}
              taxonomy={taxonomy}
              items={items}
              fitFilter={fitFilter}
              onChangeFilter={setFitFilter}
              onClose={() => setShowCarStructure(false)}
              onAddToSale={addItemToCart}
            />
          )}

          {/* Bidirectional Automotive Fitment Filter Bar */}
          {typeFilter !== 'service' && (
            <FitmentFilterBar
              lang={lang}
              taxonomy={taxonomy}
              value={fitFilter}
              onChange={setFitFilter}
              compact
            />
          )}

          {/* Item Tiles Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 max-h-[67vh] overflow-y-auto pe-1 pb-1">
            {filteredItems.length === 0 ? (
              <div className="col-span-full bg-white rounded-2xl ring-1 ring-slate-200/80 py-14 text-center text-xs text-slate-400">
                {t(lang, 'No matching parts or services found.', 'لم يتم العثور على قطع أو خدمات مطابقة.')}
              </div>
            ) : (
              filteredItems.map((it) => {
                const inCartQty = cartQtyMap.get(it.id) ?? 0;
                const isBundle = it.item_type === 'service' && it.bundle_parts.length > 0;
                const accentTop = isBundle
                  ? 'border-t-violet-500'
                  : it.item_type === 'service'
                    ? 'border-t-emerald-500'
                    : 'border-t-blue-500';
                return (
                  <button
                    key={it.id}
                    onClick={() => addItemToCart(it)}
                    className={`group relative text-start bg-white rounded-2xl border border-slate-200/90 border-t-[3px] ${accentTop} p-3.5 hover:border-blue-400 hover:shadow-md active:scale-[0.98] transition-all flex flex-col justify-between min-h-[132px] ${
                      inCartQty > 0 ? 'ring-2 ring-blue-500/40 bg-blue-50/20' : ''
                    }`}
                  >
                    {inCartQty > 0 && (
                      <span className="absolute -top-2 -end-2 min-w-6 h-6 px-1.5 rounded-full bg-blue-600 text-white text-[11px] font-extrabold flex items-center justify-center shadow-md tabular-nums">
                        {inCartQty}
                      </span>
                    )}
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-2">
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md inline-flex items-center gap-1 ${
                            isBundle
                              ? 'bg-violet-50 text-violet-700'
                              : it.item_type === 'service'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-blue-50 text-blue-700'
                          }`}
                        >
                          {it.item_type === 'service' ? (
                            <Wrench className="w-2.5 h-2.5" />
                          ) : (
                            <Package className="w-2.5 h-2.5" />
                          )}
                          {isBundle
                            ? tr('bundle', lang)
                            : it.item_type === 'service'
                              ? t(lang, 'SRV', 'خدمة')
                              : t(lang, 'PART', 'قطعة')}
                        </span>
                        {it.item_type === 'part' ? (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md tabular-nums ${
                              it.is_low_stock
                                ? 'bg-red-50 text-red-700 ring-1 ring-red-200'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {it.stock_qty ?? 0} {trUnit(it.unit, lang)}
                          </span>
                        ) : isBundle ? (
                          <span className="text-[10px] font-semibold text-violet-600">
                            {it.bundle_parts.length} {t(lang, 'pts', 'قطع')}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-start gap-2">
                        {it.item_type === 'part' && (
                          <PartIllustration kind={detectPartVisualKind(it)} size={36} className="shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug">
                            {lang === 'ar' ? it.name_ar : it.name_en}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
                            {it.sku} {it.oem_number ? `· ${it.oem_number}` : it.variant ? `· ${it.variant}` : ''}
                          </div>
                        </div>
                      </div>
                      {it.item_type === 'part' && (it.part_system_name_en || it.shelf_location || it.fitments.length > 0) && (
                        <div className="flex flex-wrap items-center gap-1 mt-1.5">
                          {it.part_system_name_en && (
                            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              {lang === 'ar' ? it.part_system_name_ar : it.part_system_name_en}
                            </span>
                          )}
                          {it.shelf_location && (
                            <span className="text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700">
                              {it.shelf_location}
                            </span>
                          )}
                          {it.fitments.length > 0 && (
                            <span className="text-[9px] font-medium text-blue-700 truncate max-w-full">
                              {formatFitmentBadge(it.fitments[0], lang)}
                              {it.fitments.length > 1 ? ` +${it.fitments.length - 1}` : ''}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                        {formatKwd(it.price_fils)}
                      </span>
                      <span className="w-6 h-6 rounded-lg bg-slate-100 group-hover:bg-blue-600 group-hover:text-white text-slate-600 flex items-center justify-center transition">
                        <Plus className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Garage Job Ticket & Cart */}
        <div className="lg:col-span-5 xl:col-span-4 bg-white rounded-2xl ring-1 ring-slate-200/90 shadow-sm flex flex-col overflow-hidden sticky top-18">
          <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-900 text-white">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-blue-500/20 text-blue-300 flex items-center justify-center">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <div className="font-bold text-sm leading-tight">
                  {tr('cart', lang)} {activeSaleId ? `#${activeSaleId}` : ''}
                </div>
                <div className="text-[10px] text-slate-400 tabular-nums">
                  {cart.length} {t(lang, 'lines', 'سطر')} · {totalUnits} {t(lang, 'qty', 'وحدة')}
                </div>
              </div>
            </div>
            {cart.length > 0 && (
              <button
                onClick={clearTicket}
                className="text-[11px] px-2.5 py-1 rounded-lg bg-white/10 hover:bg-red-500/80 text-slate-200 hover:text-white font-semibold transition"
              >
                {tr('clear', lang)}
              </button>
            )}
          </div>

          {/* Customer & Vehicle Selector */}
          <div className="p-3.5 border-b border-slate-100 bg-slate-50/80 space-y-2">
            <div className="flex items-center gap-1.5">
              <select
                value={customerId}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : '';
                  setCustomerId(val);
                  const c = customers.find((x) => x.id === val);
                  setVehicleId(c && c.vehicles.length === 1 ? c.vehicles[0].id : '');
                }}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              >
                <option value="">{tr('walkIn', lang)}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowQuickCust(true)}
                title={t(lang, 'Add Customer & Vehicle', 'إضافة عميل ومركبة')}
                className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-200 hover:text-blue-600 text-slate-600 transition"
              >
                <UserPlus className="w-4 h-4" />
              </button>
            </div>

            {selectedCustomer && (
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={vehicleId}
                  onChange={(e) => setVehicleId(e.target.value ? Number(e.target.value) : '')}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium"
                >
                  <option value="">{tr('vehicle', lang)} (—)</option>
                  {selectedCustomer.vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plate_number} · {v.make} {v.model}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  placeholder={tr('odometer', lang)}
                  value={odometer}
                  onChange={(e) => setOdometer(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs tabular-nums"
                />
                {selectedVehicle && (
                  <button
                    type="button"
                    onClick={applyVehicleToFitment}
                    className="col-span-2 py-1.5 px-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 ring-1 ring-blue-200/80 text-[11px] font-semibold transition flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {t(
                        lang,
                        `Filter Compatible Parts (${selectedVehicle.make} ${selectedVehicle.model} ${selectedVehicle.year ?? ''})`,
                        `تصفية القطع المتوافقة (${selectedVehicle.make} ${selectedVehicle.model} ${selectedVehicle.year ?? ''})`
                      )}
                    </span>
                  </button>
                )}
              </div>
            )}

            <input
              type="text"
              placeholder={tr('notes', lang)}
              value={ticketNotes}
              onChange={(e) => setTicketNotes(e.target.value)}
              className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs placeholder:text-slate-400"
            />
          </div>

          {/* Cart Lines */}
          <div className="px-3.5 py-2 divide-y divide-slate-100 max-h-[34vh] overflow-y-auto min-h-[168px]">
            {cart.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center text-center gap-2 text-slate-400">
                <ShoppingBag className="w-8 h-8 text-slate-200" />
                <div className="text-xs font-medium">{tr('emptyCart', lang)}</div>
              </div>
            ) : (
              cart.map((ln, idx) => (
                <div key={ln.item.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {lang === 'ar' ? ln.item.name_ar : ln.item.name_en}
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                      {formatKwd(ln.unit_price_fils)} × {ln.qty}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 bg-slate-50 rounded-xl p-0.5 border border-slate-200/70">
                    <button
                      onClick={() =>
                        setCart((prev) =>
                          prev
                            .map((x, i) => (i === idx ? { ...x, qty: x.qty - 1 } : x))
                            .filter((x) => x.qty > 0)
                        )
                      }
                      className="w-6 h-6 rounded-lg flex items-center justify-center hover:bg-white hover:shadow-2xs text-slate-600 transition"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-6 text-center text-xs font-bold tabular-nums">{ln.qty}</span>
                    <button
                      onClick={() =>
                        setCart((prev) => prev.map((x, i) => (i === idx ? { ...x, qty: x.qty + 1 } : x)))
                      }
                      className="w-6 h-6 rounded-lg flex items-center justify-center hover:bg-white hover:shadow-2xs text-slate-600 transition"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="w-20 text-end text-xs font-extrabold text-slate-900 tabular-nums">
                    {formatKwd(Math.round(ln.unit_price_fils * ln.qty))}
                  </div>
                  <button
                    onClick={() => setCart((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1 rounded-lg text-slate-300 hover:text-red-600 hover:bg-red-50 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Totals & Actions */}
          <div className="p-4 border-t border-slate-100 bg-slate-50/90 space-y-3">
            <div className="flex justify-between text-xs text-slate-600">
              <span>{tr('subtotal', lang)}</span>
              <span className="font-semibold tabular-nums">{formatKwd(subtotalFils)}</span>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span>{tr('discount', lang)}</span>
                {subtotalFils > 0 &&
                  [5, 10].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setDiscountKwd(((subtotalFils * pct) / 100 / 1000).toFixed(3))}
                      className="px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold text-slate-600 hover:border-blue-400 hover:text-blue-600 transition"
                    >
                      -{pct}%
                    </button>
                  ))}
              </div>
              <input
                type="number"
                step="0.250"
                min="0"
                value={discountKwd}
                onChange={(e) => setDiscountKwd(e.target.value)}
                placeholder="0.000"
                className="w-24 px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-end text-xs font-mono tabular-nums"
              />
            </div>

            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-900 text-white">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-300">{tr('total', lang)}</span>
              <span className="text-lg font-extrabold tabular-nums">{formatKwd(totalFils)}</span>
            </div>

            <div className="grid grid-cols-5 gap-2">
              <button
                disabled={cart.length === 0}
                onClick={handleHoldJob}
                className="col-span-2 py-3 rounded-xl border border-violet-200 bg-violet-50 text-violet-800 text-xs font-bold hover:bg-violet-100 disabled:opacity-40 inline-flex items-center justify-center gap-1.5 transition"
              >
                <PauseCircle className="w-4 h-4" />
                {tr('holdJob', lang)}
              </button>
              <button
                disabled={cart.length === 0}
                onClick={openCheckout}
                className="col-span-3 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold shadow-md shadow-blue-600/20 hover:shadow-lg hover:brightness-105 disabled:opacity-40 inline-flex items-center justify-center gap-1.5 transition"
              >
                <CreditCard className="w-4 h-4" />
                <span>{tr('checkout', lang)}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Held Jobs Modal */}
      {showHeld && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl ring-1 ring-slate-200 w-full max-w-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base text-slate-900">{tr('heldJobs', lang)}</h3>
              <button onClick={() => setShowHeld(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            {heldJobs.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400">
                {t(lang, 'No parked / held jobs.', 'لا توجد أوامر عمل معلقة.')}
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[60vh] overflow-y-auto">
                {heldJobs.map((j) => (
                  <div key={j.id} className="border border-slate-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 hover:border-blue-300 transition">
                    <div>
                      <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                        <span className="font-mono">{j.invoice_no}</span>
                        {j.vehicle_plate && (
                          <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-mono">
                            <Car className="w-3 h-3" />
                            {j.vehicle_plate}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 tabular-nums">
                        {j.customer_name ?? tr('walkIn', lang)} · {j.lines.length} {t(lang, 'items', 'أصناف')} ·{' '}
                        <span className="font-bold text-slate-800">{formatKwd(j.total_fils)}</span>
                      </div>
                      {j.ticket_notes && <div className="text-xs text-slate-400 mt-0.5">{j.ticket_notes}</div>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => resumeHeld(j)}
                        className="px-3.5 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition"
                      >
                        {t(lang, 'Resume', 'استئناف')}
                      </button>
                      <button
                        onClick={() => handleVoidHeld(j.id)}
                        className="px-2.5 py-1.5 rounded-xl border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50 transition"
                      >
                        {t(lang, 'Void', 'إلغاء')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Split Payment Checkout Modal */}
      {showPay && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl ring-1 ring-slate-200 w-full max-w-lg max-h-[90vh] overflow-y-auto my-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-600" />
                <h3 className="font-bold text-base text-slate-900">{tr('checkout', lang)}</h3>
              </div>
              <button onClick={() => setShowPay(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white rounded-2xl p-4 flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider text-slate-300 font-semibold">{tr('total', lang)}</span>
              <span className="text-2xl font-extrabold tabular-nums">{formatKwd(totalFils)}</span>
            </div>

            {/* Quick single-method selector for primary payment */}
            {payRows.length === 1 && (
              <div className="space-y-2">
                <div className="grid grid-cols-5 gap-1.5">
                  {payMethodOptions.map((m) => {
                    const Icon = m.icon;
                    const active = payRows[0].method === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        disabled={m.disabled}
                        onClick={() =>
                          setPayRows((prev) => [{ ...prev[0], method: m.id }])
                        }
                        className={`flex flex-col items-center gap-1 py-2 px-1 rounded-xl border text-[11px] font-semibold transition disabled:opacity-35 ${
                          active
                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span className="truncate max-w-full">{m.label}</span>
                      </button>
                    );
                  })}
                </div>
                {payRows[0].method === 'cash' && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] text-slate-500 font-medium me-1">
                      {t(lang, 'Quick Cash:', 'نقد سريع:')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPayRows([{ ...payRows[0], amount_kwd: (totalFils / 1000).toFixed(3) }])}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold hover:bg-emerald-100"
                    >
                      {t(lang, 'Exact', 'المبلغ بالضبط')}
                    </button>
                    {[5, 10, 20, 50].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setPayRows([{ ...payRows[0], amount_kwd: amt.toFixed(3) }])}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-bold tabular-nums hover:bg-slate-200"
                      >
                        {amt} {t(lang, 'KWD', 'د.ك')}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              {payRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    value={row.method}
                    onChange={(e) =>
                      setPayRows((prev) => prev.map((r, i) => (i === idx ? { ...r, method: e.target.value } : r)))
                    }
                    className="col-span-4 px-2.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
                  >
                    <option value="cash">{tr('cash', lang)}</option>
                    <option value="knet">{tr('knet', lang)}</option>
                    <option value="link">{tr('link', lang)}</option>
                    <option value="card">{tr('card', lang)}</option>
                    <option value="credit" disabled={!customerId}>
                      {tr('credit', lang)} {!customerId ? t(lang, '(Select customer)', '(اختر عميلاً)') : ''}
                    </option>
                  </select>
                  <input
                    type="number"
                    step="0.001"
                    value={row.amount_kwd}
                    onChange={(e) =>
                      setPayRows((prev) => prev.map((r, i) => (i === idx ? { ...r, amount_kwd: e.target.value } : r)))
                    }
                    placeholder="0.000"
                    className="col-span-4 px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold text-end tabular-nums"
                  />
                  <input
                    type="text"
                    value={row.reference}
                    onChange={(e) =>
                      setPayRows((prev) => prev.map((r, i) => (i === idx ? { ...r, reference: e.target.value } : r)))
                    }
                    placeholder={t(lang, 'Ref #', 'المرجع')}
                    className="col-span-3 px-2.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                  />
                  {payRows.length > 1 && (
                    <button
                      onClick={() => setPayRows((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-1 text-red-500 flex justify-center hover:bg-red-50 rounded-lg py-1.5"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setPayRows((prev) => [
                    ...prev,
                    { method: 'knet', amount_kwd: (remainingFils / 1000).toFixed(3), reference: '' },
                  ])
                }
                className="text-xs font-semibold text-blue-600 hover:underline pt-1"
              >
                {t(lang, '+ Add Split Payment', '+ إضافة دفعة مجزأة')}
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200/70 rounded-xl p-3.5 text-xs space-y-1.5 tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-600">{tr('paid', lang)}</span>
                <span className="font-bold text-slate-900">{formatKwd(paidFils)}</span>
              </div>
              {remainingFils > 0 && (
                <div className="flex justify-between text-red-600 font-bold">
                  <span>{tr('remaining', lang)}</span>
                  <span>{formatKwd(remainingFils)}</span>
                </div>
              )}
              {changeFils > 0 && (
                <div className="flex justify-between text-emerald-700 font-extrabold text-sm border-t border-slate-200 pt-1.5">
                  <span>{tr('change', lang)}</span>
                  <span>{formatKwd(changeFils)}</span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setShowPay(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50"
              >
                {tr('cancel', lang)}
              </button>
              <button
                disabled={paidFils < totalFils}
                onClick={handleCompleteSale}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-600/20 hover:brightness-105 disabled:opacity-40 transition"
              >
                {tr('completeSale', lang)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shift Modal */}
      {showShiftModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleShiftSubmit} className="bg-white rounded-2xl shadow-2xl ring-1 ring-slate-200 w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900">
                {showShiftModal === 'open' ? tr('openShift', lang) : tr('closeShift', lang)}
              </h3>
              <button type="button" onClick={() => setShowShiftModal(null)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            {showShiftModal === 'close' && shift && (
              <div className="bg-slate-50 border border-slate-200/70 rounded-xl p-3.5 text-xs space-y-1.5 tabular-nums">
                <div className="flex justify-between"><span>{t(lang, 'Opening Cash', 'النقد الافتتاحي')}</span><span>{formatKwd(shift.opening_cash_fils)}</span></div>
                <div className="flex justify-between"><span>{t(lang, `Total Sales (${shift.sales_count})`, `إجمالي المبيعات (${shift.sales_count})`)}</span><span>{formatKwd(shift.total_sales_fils)}</span></div>
                <div className="flex justify-between"><span>{t(lang, 'Cash Sales', 'المبيعات النقدية')}</span><span>{formatKwd(shift.payments_by_method.cash ?? 0)}</span></div>
                <div className="flex justify-between"><span>{t(lang, 'KNET / Card / Link', 'كي نت / بطاقة / رابط')}</span><span>{formatKwd((shift.payments_by_method.knet ?? 0) + (shift.payments_by_method.card ?? 0) + (shift.payments_by_method.link ?? 0))}</span></div>
                <div className="flex justify-between font-bold text-slate-900 border-t border-slate-200 pt-1.5"><span>{t(lang, 'Expected Drawer Cash', 'النقد المتوقع بالدرج')}</span><span>{formatKwd(shift.expected_cash_fils)}</span></div>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {showShiftModal === 'open' ? t(lang, 'Opening Cash (KWD)', 'النقد الافتتاحي (د.ك)') : t(lang, 'Counted Closing Cash (KWD)', 'النقد المعدود عند الإغلاق (د.ك)')}
              </label>
              <input
                type="number"
                step="0.001"
                value={shiftCashKwd}
                onChange={(e) => setShiftCashKwd(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t(lang, 'Notes', 'ملاحظات')}</label>
              <input
                type="text"
                value={shiftNotes}
                onChange={(e) => setShiftNotes(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setShowShiftModal(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
                {tr('cancel', lang)}
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700">
                {tr('save', lang)}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quick Customer + Vehicle Modal */}
      {showQuickCust && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleQuickCustomer} className="bg-white rounded-2xl shadow-2xl ring-1 ring-slate-200 w-full max-w-md p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900">{t(lang, 'Quick Add Customer & Vehicle', 'إضافة سريعة لعميل ومركبة')}</h3>
              <button type="button" onClick={() => setShowQuickCust(false)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <input required placeholder={t(lang, 'Customer Name', 'اسم العميل')} value={qcName} onChange={(e) => setQcName(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
            <input required placeholder={t(lang, 'Phone (+965 ...)', 'الهاتف (+965 ...)')} value={qcPhone} onChange={(e) => setQcPhone(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
            <div className="pt-2 border-t border-slate-100 text-xs font-semibold text-slate-500">{t(lang, 'Optional Vehicle', 'بيانات المركبة (اختياري)')}</div>
            <input placeholder={t(lang, 'Plate Number (e.g. KW-12-45678)', 'رقم اللوحة (مثال KW-12-45678)')} value={qcPlate} onChange={(e) => setQcPlate(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder={t(lang, 'Make (Toyota)', 'الشركة (تويوتا)')} value={qcMake} onChange={(e) => setQcMake(e.target.value)} className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
              <input placeholder={t(lang, 'Model (Camry)', 'الموديل (كامري)')} value={qcModel} onChange={(e) => setQcModel(e.target.value)} className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowQuickCust(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">{tr('cancel', lang)}</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700">{tr('save', lang)}</button>
            </div>
          </form>
        </div>
      )}

      {receiptSale && <ReceiptModal sale={receiptSale} lang={lang} onClose={() => setReceiptSale(null)} />}
    </div>
  );
}
