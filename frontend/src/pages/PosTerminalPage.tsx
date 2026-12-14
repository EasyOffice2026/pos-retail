import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  Barcode,
  Car,
  Clock,
  CreditCard,
  Minus,
  PauseCircle,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  UserPlus,
  Wrench,
  X,
} from 'lucide-react';
import { api, formatKwd, kwdToFils } from '../lib/api';
import { t, tr, trUnit } from '../lib/i18n';
import { CatalogItem, Category, Customer, Lang, Sale, Shift } from '../types';
import { ReceiptModal } from '../components/ReceiptModal';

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
  const [toast, setToast] = useState('');

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  async function loadAll() {
    const bq = branchId ? `?branch_id=${branchId}` : '';
    const [it, cats, custs, held, curShift] = await Promise.all([
      api<CatalogItem[]>(`/api/catalog/items${bq}`),
      api<Category[]>('/api/catalog/categories'),
      api<Customer[]>('/api/customers'),
      api<Sale[]>(`/api/pos/sales?status=held${branchId ? `&branch_id=${branchId}` : ''}`),
      api<Shift | null>(`/api/pos/shifts/current${bq}`),
    ]);
    setItems(it);
    setCategories(cats);
    setCustomers(custs);
    setHeldJobs(held);
    setShift(curShift);
  }

  useEffect(() => {
    loadAll().catch(() => {});
  }, [branchId]);

  const selectedCustomer = customers.find((c) => c.id === customerId) ?? null;

  const subtotalFils = cart.reduce((s, l) => s + Math.round(l.unit_price_fils * l.qty), 0);
  const discountFils = Math.min(subtotalFils, Math.max(0, kwdToFils(discountKwd)));
  const totalFils = subtotalFils - discountFils;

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
    // Try exact barcode/SKU match first
    const exact = items.find(
      (i) => i.barcode?.toLowerCase() === q.toLowerCase() || i.sku.toLowerCase() === q.toLowerCase()
    );
    if (exact) {
      addItemToCart(exact);
      setSearch('');
      flash(`Added ${exact.sku}`);
      return;
    }
    try {
      const found = await api<CatalogItem>(
        `/api/catalog/items/lookup?code=${encodeURIComponent(q)}${branchId ? `&branch_id=${branchId}` : ''}`
      );
      addItemToCart(found);
      setSearch('');
      flash(`Added ${found.sku}`);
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
  }

  async function handleHoldJob() {
    if (cart.length === 0) return;
    const payload = {
      branch_id: branchId,
      customer_id: customerId || null,
      vehicle_id: vehicleId || null,
      odometer: odometer ? parseInt(odometer, 10) : null,
      ticket_notes: ticketNotes,
      discount_fils: discountFils,
      lines: cart.map((l) => ({ item_id: l.item.id, qty: l.qty, unit_price_fils: l.unit_price_fils })),
    };
    try {
      if (activeSaleId) {
        await api(`/api/pos/tickets/${activeSaleId}`, { method: 'PUT', body: JSON.stringify(payload) });
        flash('Held job updated');
      } else {
        await api('/api/pos/tickets/hold', { method: 'POST', body: JSON.stringify(payload) });
        flash('Job ticket parked / held');
      }
      clearTicket();
      await loadAll();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to hold job');
    }
  }

  async function handleVoidHeld(id: number) {
    await api(`/api/pos/tickets/${id}/void`, { method: 'POST' });
    if (activeSaleId === id) clearTicket();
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
          odometer: odometer ? parseInt(odometer, 10) : null,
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
      flash(err instanceof Error ? err.message : 'Checkout failed');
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
        flash('Shift opened');
      } else if (showShiftModal === 'close' && shift) {
        await api(`/api/pos/shifts/${shift.id}/close`, {
          method: 'POST',
          body: JSON.stringify({ closing_cash_fils: kwdToFils(shiftCashKwd), notes: shiftNotes }),
        });
        flash('Shift closed');
      }
      setShowShiftModal(null);
      setShiftNotes('');
      await loadAll();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Shift action failed');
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
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not add customer');
    }
  }

  const filteredItems = items.filter((it) => {
    if (typeFilter !== 'all' && it.item_type !== typeFilter) return false;
    if (catFilter && it.category_id !== catFilter) return false;
    if (search.trim()) {
      const n = search.trim().toLowerCase();
      return (
        it.sku.toLowerCase().includes(n) ||
        (it.barcode ?? '').toLowerCase().includes(n) ||
        it.name_en.toLowerCase().includes(n) ||
        it.name_ar.toLowerCase().includes(n) ||
        it.brand.toLowerCase().includes(n) ||
        it.variant.toLowerCase().includes(n)
      );
    }
    return true;
  });

  return (
    <div className="space-y-3">
      {toast && (
        <div className="fixed bottom-4 end-4 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg">
          {toast}
        </div>
      )}

      {/* Top Shift & Held Jobs Bar */}
      <div className="bg-white rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          {shift ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              {tr('shiftOpen', lang)} · {shift.sales_count} {t(lang, 'sales', 'مبيعات')} ({formatKwd(shift.total_sales_fils)})
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full">
              <Clock className="w-3.5 h-3.5" />
              {tr('noShift', lang)}
            </span>
          )}
          <button
            onClick={() => {
              setShiftCashKwd(shift ? (shift.expected_cash_fils / 1000).toFixed(3) : '50.000');
              setShowShiftModal(shift ? 'close' : 'open');
            }}
            className="text-xs font-semibold px-3 py-1 rounded-lg border hover:bg-slate-50"
          >
            {shift ? tr('closeShift', lang) : tr('openShift', lang)}
          </button>
        </div>

        <button
          onClick={() => setShowHeld(true)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-100"
        >
          <PauseCircle className="w-4 h-4" />
          {tr('heldJobs', lang)} ({heldJobs.length})
        </button>
      </div>

      {/* Main Split POS Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Search, Categories & Item Tiles */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-3">
          <form onSubmit={handleBarcodeEnter} className="relative">
            <Barcode className="w-4 h-4 text-slate-400 absolute start-3.5 top-3" />
            <input
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('searchBarcode', lang)}
              className="w-full ps-10 pe-10 py-2.5 rounded-xl bg-white border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute end-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'part', 'service'] as const).map((t) => (
              <button
                key={t}
                onClick={() => {
                  setTypeFilter(t);
                  setCatFilter(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  typeFilter === t ? 'bg-slate-900 text-white' : 'bg-white border text-slate-700 hover:bg-slate-50'
                }`}
              >
                {t === 'all' ? tr('all', lang) : t === 'part' ? tr('parts', lang) : tr('services', lang)}
              </button>
            ))}
            <span className="w-px h-5 bg-slate-200 mx-1" />
            {categories
              .filter((c) => typeFilter === 'all' || c.item_type === typeFilter)
              .map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCatFilter(catFilter === c.id ? null : c.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium ${
                    catFilter === c.id ? 'bg-blue-600 text-white' : 'bg-white border text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {lang === 'ar' ? c.name_ar : c.name_en}
                </button>
              ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 max-h-[68vh] overflow-y-auto pe-1">
            {filteredItems.map((it) => (
              <button
                key={it.id}
                onClick={() => addItemToCart(it)}
                className="text-start bg-white rounded-xl border p-3 hover:border-blue-500 hover:shadow-sm transition flex flex-col justify-between min-h-[118px]"
              >
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span
                      className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                        it.item_type === 'service'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-blue-50 text-blue-700'
                      }`}
                    >
                      {it.item_type === 'service' ? (
                        <span className="inline-flex items-center gap-0.5"><Wrench className="w-2.5 h-2.5" />{t(lang, 'SRV', 'خدمة')}</span>
                      ) : (
                        t(lang, 'PART', 'قطعة')
                      )}
                    </span>
                    {it.item_type === 'part' ? (
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                          it.is_low_stock ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {it.stock_qty ?? 0} {trUnit(it.unit, lang)}
                      </span>
                    ) : it.bundle_parts.length > 0 ? (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-purple-50 text-purple-700">
                        {tr('bundle', lang)} ({it.bundle_parts.length})
                      </span>
                    ) : null}
                  </div>
                  <div className="text-xs font-semibold text-slate-900 line-clamp-2">
                    {lang === 'ar' ? it.name_ar : it.name_en}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
                    {it.sku} {it.variant ? `· ${it.variant}` : ''}
                  </div>
                </div>
                <div className="mt-2 pt-1.5 border-t flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">{formatKwd(it.price_fils)}</span>
                  <Plus className="w-4 h-4 text-blue-600" />
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Garage Job Ticket & Cart */}
        <div className="lg:col-span-5 xl:col-span-4 bg-white rounded-xl border shadow-sm flex flex-col">
          <div className="px-4 py-3 border-b flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-blue-600" />
              <span className="font-bold text-sm text-slate-900">
                {tr('cart', lang)} {activeSaleId ? `#${activeSaleId}` : ''}
              </span>
            </div>
            {cart.length > 0 && (
              <button onClick={clearTicket} className="text-xs text-red-600 hover:underline font-medium">
                {tr('clear', lang)}
              </button>
            )}
          </div>

          {/* Customer & Vehicle Selector */}
          <div className="p-3 border-b bg-slate-50/70 space-y-2">
            <div className="flex items-center gap-1.5">
              <select
                value={customerId}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : '';
                  setCustomerId(val);
                  const c = customers.find((x) => x.id === val);
                  setVehicleId(c && c.vehicles.length === 1 ? c.vehicles[0].id : '');
                }}
                className="flex-1 px-2.5 py-1.5 rounded-lg border bg-white text-xs"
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
                className="p-1.5 rounded-lg border bg-white hover:bg-slate-100 text-slate-700"
              >
                <UserPlus className="w-4 h-4" />
              </button>
            </div>

            {selectedCustomer && (
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={vehicleId}
                  onChange={(e) => setVehicleId(e.target.value ? Number(e.target.value) : '')}
                  className="px-2.5 py-1.5 rounded-lg border bg-white text-xs"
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
                  className="px-2.5 py-1.5 rounded-lg border bg-white text-xs"
                />
              </div>
            )}

            <input
              type="text"
              placeholder={tr('notes', lang)}
              value={ticketNotes}
              onChange={(e) => setTicketNotes(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border bg-white text-xs"
            />
          </div>

          {/* Cart Lines */}
          <div className="p-3 divide-y max-h-[34vh] overflow-y-auto min-h-[160px]">
            {cart.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">{tr('emptyCart', lang)}</div>
            ) : (
              cart.map((ln, idx) => (
                <div key={ln.item.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {lang === 'ar' ? ln.item.name_ar : ln.item.name_en}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {formatKwd(ln.unit_price_fils)} × {ln.qty}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() =>
                        setCart((prev) =>
                          prev
                            .map((x, i) => (i === idx ? { ...x, qty: x.qty - 1 } : x))
                            .filter((x) => x.qty > 0)
                        )
                      }
                      className="w-6 h-6 rounded border flex items-center justify-center hover:bg-slate-100"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-7 text-center text-xs font-semibold">{ln.qty}</span>
                    <button
                      onClick={() =>
                        setCart((prev) => prev.map((x, i) => (i === idx ? { ...x, qty: x.qty + 1 } : x)))
                      }
                      className="w-6 h-6 rounded border flex items-center justify-center hover:bg-slate-100"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="w-20 text-end text-xs font-bold text-slate-900">
                    {formatKwd(Math.round(ln.unit_price_fils * ln.qty))}
                  </div>
                  <button
                    onClick={() => setCart((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Totals & Actions */}
          <div className="p-4 border-t bg-slate-50 space-y-2.5 rounded-b-xl">
            <div className="flex justify-between text-xs text-slate-600">
              <span>{tr('subtotal', lang)}</span>
              <span>{formatKwd(subtotalFils)}</span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>{tr('discount', lang)} ({t(lang, 'KWD', 'د.ك')})</span>
              <input
                type="number"
                step="0.250"
                min="0"
                value={discountKwd}
                onChange={(e) => setDiscountKwd(e.target.value)}
                placeholder="0.000"
                className="w-24 px-2 py-1 rounded border bg-white text-end text-xs"
              />
            </div>
            <div className="flex justify-between text-base font-bold text-slate-900 border-t pt-2">
              <span>{tr('total', lang)}</span>
              <span>{formatKwd(totalFils)}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                disabled={cart.length === 0}
                onClick={handleHoldJob}
                className="py-2.5 rounded-xl border border-purple-300 bg-purple-50 text-purple-800 text-xs font-semibold hover:bg-purple-100 disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
              >
                <PauseCircle className="w-4 h-4" />
                {tr('holdJob', lang)}
              </button>
              <button
                disabled={cart.length === 0}
                onClick={openCheckout}
                className="py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
              >
                <CreditCard className="w-4 h-4" />
                {tr('checkout', lang)}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Held Jobs Modal */}
      {showHeld && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-900">{tr('heldJobs', lang)}</h3>
              <button onClick={() => setShowHeld(false)}><X className="w-5 h-5 text-slate-500" /></button>
            </div>
            {heldJobs.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-400">{t(lang, 'No parked / held jobs.', 'لا توجد أوامر عمل معلقة.')}</div>
            ) : (
              <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                {heldJobs.map((j) => (
                  <div key={j.id} className="border rounded-xl p-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                        <span>{j.invoice_no}</span>
                        {j.vehicle_plate && (
                          <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            <Car className="w-3 h-3" />
                            {j.vehicle_plate}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        {j.customer_name ?? tr('walkIn', lang)} · {j.lines.length} {t(lang, 'items', 'أصناف')} · {formatKwd(j.total_fils)}
                      </div>
                      {j.ticket_notes && <div className="text-xs text-slate-400">{j.ticket_notes}</div>}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => resumeHeld(j)}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                      >
                        {t(lang, 'Resume', 'استئناف')}
                      </button>
                      <button
                        onClick={() => handleVoidHeld(j.id)}
                        className="px-2.5 py-1.5 rounded-lg border text-red-600 text-xs hover:bg-red-50"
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
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">{tr('checkout', lang)}</h3>
              <button onClick={() => setShowPay(false)}><X className="w-5 h-5 text-slate-500" /></button>
            </div>

            <div className="bg-slate-900 text-white rounded-xl p-4 flex items-center justify-between">
              <span className="text-xs uppercase tracking-wide text-slate-300">{tr('total', lang)}</span>
              <span className="text-2xl font-bold">{formatKwd(totalFils)}</span>
            </div>

            <div className="space-y-2">
              {payRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    value={row.method}
                    onChange={(e) =>
                      setPayRows((prev) => prev.map((r, i) => (i === idx ? { ...r, method: e.target.value } : r)))
                    }
                    className="col-span-4 px-2.5 py-2 rounded-lg border text-xs font-semibold"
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
                    className="col-span-4 px-2.5 py-2 rounded-lg border text-xs font-mono text-end"
                  />
                  <input
                    type="text"
                    value={row.reference}
                    onChange={(e) =>
                      setPayRows((prev) => prev.map((r, i) => (i === idx ? { ...r, reference: e.target.value } : r)))
                    }
                    placeholder={t(lang, 'Ref #', 'المرجع')}
                    className="col-span-3 px-2 py-2 rounded-lg border text-xs"
                  />
                  {payRows.length > 1 && (
                    <button
                      onClick={() => setPayRows((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-1 text-red-500 flex justify-center"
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
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                {t(lang, '+ Add Split Payment', '+ إضافة دفعة مجزأة')}
              </button>
            </div>

            <div className="bg-slate-50 rounded-lg p-3 text-xs space-y-1">
              <div className="flex justify-between"><span>{tr('paid', lang)}</span><span className="font-semibold">{formatKwd(paidFils)}</span></div>
              {remainingFils > 0 && (
                <div className="flex justify-between text-red-600 font-semibold"><span>{tr('remaining', lang)}</span><span>{formatKwd(remainingFils)}</span></div>
              )}
              {changeFils > 0 && (
                <div className="flex justify-between text-emerald-700 font-bold"><span>{tr('change', lang)}</span><span>{formatKwd(changeFils)}</span></div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button onClick={() => setShowPay(false)} className="px-4 py-2 rounded-lg border text-xs font-semibold">
                {tr('cancel', lang)}
              </button>
              <button
                disabled={paidFils < totalFils}
                onClick={handleCompleteSale}
                className="px-5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-40"
              >
                {tr('completeSale', lang)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shift Modal */}
      {showShiftModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleShiftSubmit} className="bg-white rounded-xl shadow-xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">
                {showShiftModal === 'open' ? tr('openShift', lang) : tr('closeShift', lang)}
              </h3>
              <button type="button" onClick={() => setShowShiftModal(null)}><X className="w-5 h-5" /></button>
            </div>
            {showShiftModal === 'close' && shift && (
              <div className="bg-slate-50 rounded-lg p-3 text-xs space-y-1">
                <div className="flex justify-between"><span>{t(lang, 'Opening Cash', 'النقد الافتتاحي')}</span><span>{formatKwd(shift.opening_cash_fils)}</span></div>
                <div className="flex justify-between"><span>{t(lang, `Total Sales (${shift.sales_count})`, `إجمالي المبيعات (${shift.sales_count})`)}</span><span>{formatKwd(shift.total_sales_fils)}</span></div>
                <div className="flex justify-between"><span>{t(lang, 'Cash Sales', 'المبيعات النقدية')}</span><span>{formatKwd(shift.payments_by_method.cash ?? 0)}</span></div>
                <div className="flex justify-between"><span>{t(lang, 'KNET / Card / Link', 'كي نت / بطاقة / رابط')}</span><span>{formatKwd((shift.payments_by_method.knet ?? 0) + (shift.payments_by_method.card ?? 0) + (shift.payments_by_method.link ?? 0))}</span></div>
                <div className="flex justify-between font-bold border-t pt-1"><span>{t(lang, 'Expected Drawer Cash', 'النقد المتوقع بالدرج')}</span><span>{formatKwd(shift.expected_cash_fils)}</span></div>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">
                {showShiftModal === 'open' ? t(lang, 'Opening Cash (KWD)', 'النقد الافتتاحي (د.ك)') : t(lang, 'Counted Closing Cash (KWD)', 'النقد المعدود عند الإغلاق (د.ك)')}
              </label>
              <input
                type="number"
                step="0.001"
                value={shiftCashKwd}
                onChange={(e) => setShiftCashKwd(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t(lang, 'Notes', 'ملاحظات')}</label>
              <input
                type="text"
                value={shiftNotes}
                onChange={(e) => setShiftNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowShiftModal(null)} className="px-4 py-2 rounded-lg border text-xs font-semibold">
                {tr('cancel', lang)}
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                {tr('save', lang)}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quick Customer + Vehicle Modal */}
      {showQuickCust && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleQuickCustomer} className="bg-white rounded-xl shadow-xl w-full max-w-md p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">{t(lang, 'Quick Add Customer & Vehicle', 'إضافة سريعة لعميل ومركبة')}</h3>
              <button type="button" onClick={() => setShowQuickCust(false)}><X className="w-5 h-5" /></button>
            </div>
            <input required placeholder={t(lang, 'Customer Name', 'اسم العميل')} value={qcName} onChange={(e) => setQcName(e.target.value)} className="w-full px-3 py-2 rounded-lg border text-sm" />
            <input required placeholder={t(lang, 'Phone (+965 ...)', 'الهاتف (+965 ...)')} value={qcPhone} onChange={(e) => setQcPhone(e.target.value)} className="w-full px-3 py-2 rounded-lg border text-sm" />
            <div className="pt-2 border-t text-xs font-semibold text-slate-500">{t(lang, 'Optional Vehicle', 'بيانات المركبة (اختياري)')}</div>
            <input placeholder={t(lang, 'Plate Number (e.g. KW-12-45678)', 'رقم اللوحة (مثال KW-12-45678)')} value={qcPlate} onChange={(e) => setQcPlate(e.target.value)} className="w-full px-3 py-2 rounded-lg border text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder={t(lang, 'Make (Toyota)', 'الشركة (تويوتا)')} value={qcMake} onChange={(e) => setQcMake(e.target.value)} className="px-3 py-2 rounded-lg border text-sm" />
              <input placeholder={t(lang, 'Model (Camry)', 'الموديل (كامري)')} value={qcModel} onChange={(e) => setQcModel(e.target.value)} className="px-3 py-2 rounded-lg border text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowQuickCust(false)} className="px-4 py-2 rounded-lg border text-xs font-semibold">{tr('cancel', lang)}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">{tr('save', lang)}</button>
            </div>
          </form>
        </div>
      )}

      {receiptSale && <ReceiptModal sale={receiptSale} lang={lang} onClose={() => setReceiptSale(null)} />}
    </div>
  );
}
