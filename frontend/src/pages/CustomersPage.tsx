import { FormEvent, useEffect, useState } from 'react';
import { Car, Plus, Wallet, X } from 'lucide-react';
import { api, formatKwd, kwdToFils } from '../lib/api';
import { t, tr, trLedgerType } from '../lib/i18n';
import { Customer, Lang } from '../types';

interface Props {
  lang: Lang;
  branchId: number | null;
}

export function CustomersPage({ lang, branchId }: Props) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<Customer | null>(null);
  const [history, setHistory] = useState<{ sales: Array<{ id: number; invoice_no: string; status: string; total_fils: number; vehicle_plate: string | null; created_at: string }>; ledger: Array<{ id: number; entry_type: string; amount_fils: number; payment_method: string; reference: string; notes: string; created_at: string }> } | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  const [showVeh, setShowVeh] = useState(false);
  const [plate, setPlate] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('2023');

  const [showPay, setShowPay] = useState(false);
  const [payKwd, setPayKwd] = useState('');
  const [payMethod, setPayMethod] = useState('cash');

  async function load() {
    const rows = await api<Customer[]>(`/api/customers${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
    setCustomers(rows);
  }

  useEffect(() => {
    load().catch(() => {});
  }, [q]);

  async function selectCustomer(c: Customer) {
    setSelected(c);
    const h = await api<typeof history>(`/api/customers/${c.id}/history`);
    setHistory(h);
  }

  async function addCustomer(e: FormEvent) {
    e.preventDefault();
    await api('/api/customers', { method: 'POST', body: JSON.stringify({ name, phone, email }) });
    setShowAdd(false);
    setName('');
    setPhone('');
    setEmail('');
    await load();
  }

  async function addVehicle(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    await api(`/api/customers/${selected.id}/vehicles`, {
      method: 'POST',
      body: JSON.stringify({ plate_number: plate, make, model, year: year ? Number(year) : null }),
    });
    setShowVeh(false);
    setPlate('');
    setMake('');
    setModel('');
    await load();
    const updated = (await api<Customer[]>('/api/customers')).find((x) => x.id === selected.id);
    if (updated) selectCustomer(updated);
  }

  async function recordPayment(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    await api(`/api/customers/${selected.id}/payments`, {
      method: 'POST',
      body: JSON.stringify({ amount_fils: kwdToFils(payKwd), payment_method: payMethod, branch_id: branchId }),
    });
    setShowPay(false);
    setPayKwd('');
    await load();
    const updated = (await api<Customer[]>('/api/customers')).find((x) => x.id === selected.id);
    if (updated) selectCustomer(updated);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">{tr('customers', lang)}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {t(lang, 'Customer directory, linked vehicles, service history, and credit accounts', 'دليل العملاء والمركبات وسجل الصيانة والحسابات الآجلة')}
          </p>
        </div>
        <div className="flex gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t(lang, 'Search name, phone, plate...', 'ابحث بالاسم أو الهاتف أو اللوحة...')} className="px-3.5 py-2 rounded-xl ring-1 ring-slate-200 bg-white text-xs w-64 focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <button onClick={() => setShowAdd(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold shadow-md shadow-blue-600/20 hover:brightness-105 transition">
            <Plus className="w-4 h-4" /> {t(lang, 'Add Customer', 'إضافة عميل')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs divide-y divide-slate-100 max-h-[70vh] overflow-y-auto">
          {customers.map((c) => (
            <button
              key={c.id}
              onClick={() => selectCustomer(c)}
              className={`w-full text-start p-4 hover:bg-slate-50/80 flex items-center justify-between gap-3 transition ${selected?.id === c.id ? 'bg-blue-50/70' : ''}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                  {c.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm text-slate-900 truncate">{c.name}</div>
                  <div className="text-xs text-slate-500 truncate">{c.phone} · {c.vehicles.length} {t(lang, 'vehicles', 'مركبات')} · {c.loyalty_points} {t(lang, 'pts', 'نقطة')}</div>
                </div>
              </div>
              <div className="text-end text-xs shrink-0 tabular-nums">
                <div className={`font-extrabold ${c.credit_balance_fils > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                  {formatKwd(c.credit_balance_fils)}
                </div>
                <div className="text-[10px] text-slate-400">{t(lang, 'Balance', 'الرصيد')}</div>
              </div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs p-6">
          {!selected ? (
            <div className="py-16 text-center text-xs text-slate-400">{t(lang, 'Select a customer to view vehicles, service history, and credit ledger.', 'اختر عميلاً لعرض مركباته وسجل الصيانة وكشف الحساب الآجل.')}</div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                <div>
                  <h2 className="font-bold text-base text-slate-900">{selected.name}</h2>
                  <div className="text-xs text-slate-500">{selected.phone} · {t(lang, 'Loyalty:', 'الولاء:')} {selected.loyalty_points} {t(lang, 'pts', 'نقطة')}</div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setShowVeh(true)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-semibold hover:bg-slate-50">
                    <Car className="w-3.5 h-3.5" /> {t(lang, '+ Vehicle', '+ مركبة')}
                  </button>
                  <button onClick={() => setShowPay(true)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700">
                    <Wallet className="w-3.5 h-3.5" /> {t(lang, 'Record Payment', 'تسجيل دفعة')}
                  </button>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-700 mb-2">{t(lang, 'Vehicles', 'المركبات')}</div>
                <div className="flex flex-wrap gap-2">
                  {selected.vehicles.map((v) => (
                    <div key={v.id} className="px-3 py-2 rounded-lg bg-slate-50 border text-xs">
                      <div className="font-bold font-mono">{v.plate_number}</div>
                      <div className="text-slate-500">{v.make} {v.model} {v.year ?? ''} {v.last_odometer ? `· ${v.last_odometer.toLocaleString()} ${t(lang, 'km', 'كم')}` : ''}</div>
                    </div>
                  ))}
                  {selected.vehicles.length === 0 && <div className="text-xs text-slate-400">{t(lang, 'No vehicles linked yet.', 'لا توجد مركبات مرتبطة بعد.')}</div>}
                </div>
              </div>

              {history && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t text-xs">
                  <div>
                    <div className="font-bold text-slate-700 mb-2">{t(lang, 'Service & Purchase History', 'سجل الصيانة والمشتريات')}</div>
                    <div className="divide-y max-h-56 overflow-y-auto">
                      {history.sales.map((s) => (
                        <div key={s.id} className="py-2 flex justify-between">
                          <div>
                            <div className="font-mono font-semibold">{s.invoice_no}</div>
                            <div className="text-slate-400">{s.vehicle_plate ?? '—'} · {new Date(s.created_at).toLocaleDateString()}</div>
                          </div>
                          <div className="font-bold">{formatKwd(s.total_fils)}</div>
                        </div>
                      ))}
                      {history.sales.length === 0 && <div className="text-slate-400 py-4">{t(lang, 'No invoices yet.', 'لا توجد فواتير بعد.')}</div>}
                    </div>
                  </div>
                  <div>
                    <div className="font-bold text-slate-700 mb-2">{t(lang, 'Credit Ledger', 'كشف الحساب الآجل')} ({t(lang, 'Balance:', 'الرصيد:')} {formatKwd(selected.credit_balance_fils)})</div>
                    <div className="divide-y max-h-56 overflow-y-auto">
                      {history.ledger.map((e) => (
                        <div key={e.id} className="py-2 flex justify-between">
                          <div>
                            <div className="font-semibold uppercase">{trLedgerType(e.entry_type, lang)}</div>
                            <div className="text-slate-400">{e.notes || e.reference}</div>
                          </div>
                          <div className={`font-bold ${e.amount_fils > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                            {e.amount_fils > 0 ? `+${formatKwd(e.amount_fils)}` : formatKwd(e.amount_fils)}
                          </div>
                        </div>
                      ))}
                      {history.ledger.length === 0 && <div className="text-slate-400 py-4">{t(lang, 'No credit entries.', 'لا توجد قيود آجلة.')}</div>}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={addCustomer} className="bg-white rounded-2xl shadow-2xl ring-1 ring-slate-200 w-full max-w-md p-6 space-y-3 text-xs">
            <div className="flex justify-between"><h3 className="font-bold text-sm">{t(lang, 'Add Customer', 'إضافة عميل')}</h3><button type="button" onClick={() => setShowAdd(false)}><X className="w-5 h-5" /></button></div>
            <input required placeholder={t(lang, 'Full Name', 'الاسم الكامل')} value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
            <input required placeholder={t(lang, 'Phone (+965 ...)', 'الهاتف (+965 ...)')} value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
            <input placeholder={t(lang, 'Email', 'البريد الإلكتروني')} value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-lg border">{tr('cancel', lang)}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">{tr('save', lang)}</button>
            </div>
          </form>
        </div>
      )}

      {showVeh && selected && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={addVehicle} className="bg-white rounded-2xl shadow-2xl ring-1 ring-slate-200 w-full max-w-md p-6 space-y-3 text-xs">
            <div className="flex justify-between"><h3 className="font-bold text-sm">{t(lang, `Add Vehicle for ${selected.name}`, `إضافة مركبة للعميل ${selected.name}`)}</h3><button type="button" onClick={() => setShowVeh(false)}><X className="w-5 h-5" /></button></div>
            <input required placeholder={t(lang, 'Plate Number (KW-14-88291)', 'رقم اللوحة (KW-14-88291)')} value={plate} onChange={(e) => setPlate(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder={t(lang, 'Make (Toyota)', 'الشركة (تويوتا)')} value={make} onChange={(e) => setMake(e.target.value)} className="px-3 py-2 rounded-lg border" />
              <input placeholder={t(lang, 'Model (Land Cruiser)', 'الموديل (لاندكروزر)')} value={model} onChange={(e) => setModel(e.target.value)} className="px-3 py-2 rounded-lg border" />
            </div>
            <input type="number" placeholder={t(lang, 'Year', 'سنة الصنع')} value={year} onChange={(e) => setYear(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowVeh(false)} className="px-4 py-2 rounded-lg border">{tr('cancel', lang)}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">{tr('save', lang)}</button>
            </div>
          </form>
        </div>
      )}

      {showPay && selected && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={recordPayment} className="bg-white rounded-2xl shadow-2xl ring-1 ring-slate-200 w-full max-w-md p-6 space-y-3 text-xs">
            <div className="flex justify-between"><h3 className="font-bold text-sm">{t(lang, 'Record Account Payment', 'تسجيل دفعة حساب')}</h3><button type="button" onClick={() => setShowPay(false)}><X className="w-5 h-5" /></button></div>
            <div className="text-slate-500">{t(lang, 'Current Balance:', 'الرصيد الحالي:')} <span className="font-bold text-slate-900">{formatKwd(selected.credit_balance_fils)}</span></div>
            <input required type="number" step="0.001" placeholder={t(lang, 'Amount (KWD)', 'المبلغ (د.ك)')} value={payKwd} onChange={(e) => setPayKwd(e.target.value)} className="w-full px-3 py-2 rounded-lg border font-mono" />
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="w-full px-3 py-2 rounded-lg border">
              <option value="cash">{tr('cash', lang)}</option>
              <option value="knet">{tr('knet', lang)}</option>
              <option value="link">{tr('link', lang)}</option>
              <option value="card">{tr('card', lang)}</option>
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowPay(false)} className="px-4 py-2 rounded-lg border">{tr('cancel', lang)}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold">{t(lang, 'Record Payment', 'تسجيل الدفعة')}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
