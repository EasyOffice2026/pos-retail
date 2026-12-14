import { FormEvent, useEffect, useState } from 'react';
import { Car, Plus, Wallet, X } from 'lucide-react';
import { api, formatKwd, kwdToFils } from '../lib/api';
import { tr } from '../lib/i18n';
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900">{tr('customers', lang)}</h1>
        <div className="flex gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, plate..." className="px-3 py-2 rounded-lg border bg-white text-xs w-64" />
          <button onClick={() => setShowAdd(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
            <Plus className="w-4 h-4" /> Add Customer
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white rounded-xl border divide-y max-h-[70vh] overflow-y-auto">
          {customers.map((c) => (
            <button
              key={c.id}
              onClick={() => selectCustomer(c)}
              className={`w-full text-start p-3.5 hover:bg-slate-50 flex items-center justify-between ${selected?.id === c.id ? 'bg-blue-50/60' : ''}`}
            >
              <div>
                <div className="font-semibold text-sm text-slate-900">{c.name}</div>
                <div className="text-xs text-slate-500">{c.phone} · {c.vehicles.length} vehicles · {c.loyalty_points} pts</div>
              </div>
              <div className="text-end text-xs">
                <div className={`font-bold ${c.credit_balance_fils > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                  {formatKwd(c.credit_balance_fils)}
                </div>
                <div className="text-[10px] text-slate-400">Balance</div>
              </div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-7 bg-white rounded-xl border p-5">
          {!selected ? (
            <div className="py-16 text-center text-xs text-slate-400">Select a customer to view vehicles, service history, and credit ledger.</div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                <div>
                  <h2 className="font-bold text-base text-slate-900">{selected.name}</h2>
                  <div className="text-xs text-slate-500">{selected.phone} · Loyalty: {selected.loyalty_points} pts</div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setShowVeh(true)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-semibold hover:bg-slate-50">
                    <Car className="w-3.5 h-3.5" /> + Vehicle
                  </button>
                  <button onClick={() => setShowPay(true)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700">
                    <Wallet className="w-3.5 h-3.5" /> Record Payment
                  </button>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-700 mb-2">Vehicles</div>
                <div className="flex flex-wrap gap-2">
                  {selected.vehicles.map((v) => (
                    <div key={v.id} className="px-3 py-2 rounded-lg bg-slate-50 border text-xs">
                      <div className="font-bold font-mono">{v.plate_number}</div>
                      <div className="text-slate-500">{v.make} {v.model} {v.year ?? ''} {v.last_odometer ? `· ${v.last_odometer.toLocaleString()} km` : ''}</div>
                    </div>
                  ))}
                  {selected.vehicles.length === 0 && <div className="text-xs text-slate-400">No vehicles linked yet.</div>}
                </div>
              </div>

              {history && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t text-xs">
                  <div>
                    <div className="font-bold text-slate-700 mb-2">Service & Purchase History</div>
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
                      {history.sales.length === 0 && <div className="text-slate-400 py-4">No invoices yet.</div>}
                    </div>
                  </div>
                  <div>
                    <div className="font-bold text-slate-700 mb-2">Credit Ledger (Balance: {formatKwd(selected.credit_balance_fils)})</div>
                    <div className="divide-y max-h-56 overflow-y-auto">
                      {history.ledger.map((e) => (
                        <div key={e.id} className="py-2 flex justify-between">
                          <div>
                            <div className="font-semibold uppercase">{e.entry_type}</div>
                            <div className="text-slate-400">{e.notes || e.reference}</div>
                          </div>
                          <div className={`font-bold ${e.amount_fils > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                            {e.amount_fils > 0 ? `+${formatKwd(e.amount_fils)}` : formatKwd(e.amount_fils)}
                          </div>
                        </div>
                      ))}
                      {history.ledger.length === 0 && <div className="text-slate-400 py-4">No credit entries.</div>}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={addCustomer} className="bg-white rounded-xl shadow-xl w-full max-w-md p-5 space-y-3 text-xs">
            <div className="flex justify-between"><h3 className="font-bold text-sm">Add Customer</h3><button type="button" onClick={() => setShowAdd(false)}><X className="w-5 h-5" /></button></div>
            <input required placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
            <input required placeholder="Phone (+965 ...)" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
            <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-lg border">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Save</button>
            </div>
          </form>
        </div>
      )}

      {showVeh && selected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={addVehicle} className="bg-white rounded-xl shadow-xl w-full max-w-md p-5 space-y-3 text-xs">
            <div className="flex justify-between"><h3 className="font-bold text-sm">Add Vehicle for {selected.name}</h3><button type="button" onClick={() => setShowVeh(false)}><X className="w-5 h-5" /></button></div>
            <input required placeholder="Plate Number (KW-14-88291)" value={plate} onChange={(e) => setPlate(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Make (Toyota)" value={make} onChange={(e) => setMake(e.target.value)} className="px-3 py-2 rounded-lg border" />
              <input placeholder="Model (Land Cruiser)" value={model} onChange={(e) => setModel(e.target.value)} className="px-3 py-2 rounded-lg border" />
            </div>
            <input type="number" placeholder="Year" value={year} onChange={(e) => setYear(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowVeh(false)} className="px-4 py-2 rounded-lg border">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Save</button>
            </div>
          </form>
        </div>
      )}

      {showPay && selected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={recordPayment} className="bg-white rounded-xl shadow-xl w-full max-w-md p-5 space-y-3 text-xs">
            <div className="flex justify-between"><h3 className="font-bold text-sm">Record Account Payment</h3><button type="button" onClick={() => setShowPay(false)}><X className="w-5 h-5" /></button></div>
            <div className="text-slate-500">Current Balance: <span className="font-bold text-slate-900">{formatKwd(selected.credit_balance_fils)}</span></div>
            <input required type="number" step="0.001" placeholder="Amount (KWD)" value={payKwd} onChange={(e) => setPayKwd(e.target.value)} className="w-full px-3 py-2 rounded-lg border font-mono" />
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="w-full px-3 py-2 rounded-lg border">
              <option value="cash">Cash</option>
              <option value="knet">KNET</option>
              <option value="link">Payment Link</option>
              <option value="card">Card</option>
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowPay(false)} className="px-4 py-2 rounded-lg border">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold">Record Payment</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
