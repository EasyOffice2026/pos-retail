import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Plus, Truck, X } from 'lucide-react';
import { api, formatKwd, kwdToFils } from '../lib/api';
import { tr } from '../lib/i18n';
import { CatalogItem, Lang, PurchaseOrder, Supplier } from '../types';

interface Props {
  lang: Lang;
  branchId: number | null;
}

export function PurchasingPage({ lang, branchId }: Props) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [parts, setParts] = useState<CatalogItem[]>([]);
  const [showPO, setShowPO] = useState(false);
  const [showSup, setShowSup] = useState(false);

  // Supplier form
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supAddr, setSupAddr] = useState('');

  // PO form
  const [supplierId, setSupplierId] = useState<number | ''>('');
  const [supInv, setSupInv] = useState('');
  const [receiveNow, setReceiveNow] = useState(true);
  const [poNotes, setPoNotes] = useState('');
  const [poLines, setPoLines] = useState<Array<{ item_id: number; qty: string; cost_kwd: string }>>([]);

  async function load() {
    const [sups, pos, items] = await Promise.all([
      api<Supplier[]>('/api/purchasing/suppliers'),
      api<PurchaseOrder[]>(`/api/purchasing/orders${branchId ? `?branch_id=${branchId}` : ''}`),
      api<CatalogItem[]>('/api/catalog/items?item_type=part'),
    ]);
    setSuppliers(sups);
    setOrders(pos);
    setParts(items);
  }

  useEffect(() => {
    load().catch(() => {});
  }, [branchId]);

  function openNewPO() {
    setSupplierId(suppliers[0]?.id ?? '');
    setSupInv('');
    setReceiveNow(true);
    setPoNotes('');
    setPoLines(parts[0] ? [{ item_id: parts[0].id, qty: '10', cost_kwd: (parts[0].cost_fils / 1000).toFixed(3) }] : []);
    setShowPO(true);
  }

  async function saveSupplier(e: FormEvent) {
    e.preventDefault();
    await api('/api/purchasing/suppliers', {
      method: 'POST',
      body: JSON.stringify({ name: supName, phone: supPhone, address: supAddr }),
    });
    setShowSup(false);
    setSupName('');
    setSupPhone('');
    setSupAddr('');
    await load();
  }

  async function savePO(e: FormEvent) {
    e.preventDefault();
    if (!supplierId || poLines.length === 0) return;
    await api('/api/purchasing/orders', {
      method: 'POST',
      body: JSON.stringify({
        supplier_id: Number(supplierId),
        branch_id: branchId,
        supplier_invoice_no: supInv,
        notes: poNotes,
        receive_immediately: receiveNow,
        lines: poLines.map((l) => ({
          item_id: l.item_id,
          qty_ordered: Number(l.qty),
          unit_cost_fils: kwdToFils(l.cost_kwd),
        })),
      }),
    });
    setShowPO(false);
    await load();
  }

  async function receivePO(id: number) {
    await api(`/api/purchasing/orders/${id}/receive`, { method: 'POST', body: JSON.stringify({}) });
    await load();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900">{tr('purchasing', lang)}</h1>
        <div className="flex gap-2">
          <button onClick={() => setShowSup(true)} className="px-3 py-2 rounded-lg border bg-white text-xs font-semibold hover:bg-slate-50">
            + Supplier
          </button>
          <button
            onClick={openNewPO}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" />
            New Purchase Order / GRN
          </button>
        </div>
      </div>

      {/* Suppliers Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {suppliers.map((s) => (
          <div key={s.id} className="bg-white rounded-xl border p-3.5 text-xs">
            <div className="font-bold text-slate-900 flex items-center gap-1.5"><Truck className="w-3.5 h-3.5 text-blue-600" /> {s.name}</div>
            <div className="text-slate-500 mt-1">{s.phone} {s.address ? `· ${s.address}` : ''}</div>
          </div>
        ))}
      </div>

      {/* Purchase Orders Table */}
      <div className="bg-white rounded-xl border overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-slate-50 border-b text-slate-600">
              <th className="py-2.5 px-3 text-start">PO #</th>
              <th className="py-2.5 px-3 text-start">Supplier</th>
              <th className="py-2.5 px-3 text-start">Supplier Inv #</th>
              <th className="py-2.5 px-3 text-start">Items</th>
              <th className="py-2.5 px-3 text-start">Status</th>
              <th className="py-2.5 px-3 text-end">Total</th>
              <th className="py-2.5 px-3 text-end">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {orders.length === 0 ? (
              <tr><td colSpan={7} className="py-8 text-center text-slate-400">No purchase orders yet.</td></tr>
            ) : (
              orders.map((po) => (
                <tr key={po.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-mono font-semibold">{po.po_number}</td>
                  <td className="py-2.5 px-3 font-medium">{po.supplier_name}</td>
                  <td className="py-2.5 px-3 text-slate-500">{po.supplier_invoice_no || '—'}</td>
                  <td className="py-2.5 px-3 text-slate-600">{po.lines.map((l) => `${l.sku} (${l.qty_ordered})`).join(', ')}</td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${po.status === 'received' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                      {po.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-end font-mono font-bold">{formatKwd(po.total_fils)}</td>
                  <td className="py-2.5 px-3 text-end">
                    {po.status === 'ordered' && (
                      <button
                        onClick={() => receivePO(po.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Receive Goods
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showSup && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={saveSupplier} className="bg-white rounded-xl shadow-xl w-full max-w-md p-5 space-y-3 text-xs">
            <div className="flex justify-between items-center"><h3 className="font-bold text-sm">Add Supplier</h3><button type="button" onClick={() => setShowSup(false)}><X className="w-5 h-5" /></button></div>
            <input required placeholder="Supplier Name" value={supName} onChange={(e) => setSupName(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
            <input placeholder="Phone" value={supPhone} onChange={(e) => setSupPhone(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
            <input placeholder="Address" value={supAddr} onChange={(e) => setSupAddr(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowSup(false)} className="px-4 py-2 rounded-lg border">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Save</button>
            </div>
          </form>
        </div>
      )}

      {showPO && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={savePO} className="bg-white rounded-xl shadow-xl w-full max-w-2xl p-5 space-y-3 text-xs">
            <div className="flex justify-between items-center"><h3 className="font-bold text-sm">New Purchase Order / Goods Receipt</h3><button type="button" onClick={() => setShowPO(false)}><X className="w-5 h-5" /></button></div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Supplier *</label>
                <select required value={supplierId} onChange={(e) => setSupplierId(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border">
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Supplier Invoice #</label>
                <input value={supInv} onChange={(e) => setSupInv(e.target.value)} placeholder="INV-8832" className="w-full px-3 py-2 rounded-lg border" />
              </div>
            </div>

            <div className="space-y-2 border-t pt-3">
              <div className="flex justify-between items-center">
                <span className="font-semibold">Parts to Purchase</span>
                <button
                  type="button"
                  onClick={() => parts[0] && setPoLines((p) => [...p, { item_id: parts[0].id, qty: '5', cost_kwd: (parts[0].cost_fils / 1000).toFixed(3) }])}
                  className="text-blue-600 font-semibold hover:underline"
                >
                  + Add Line
                </button>
              </div>
              {poLines.map((ln, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    value={ln.item_id}
                    onChange={(e) => {
                      const id = Number(e.target.value);
                      const pt = parts.find((p) => p.id === id);
                      setPoLines((prev) => prev.map((x, i) => (i === idx ? { ...x, item_id: id, cost_kwd: pt ? (pt.cost_fils / 1000).toFixed(3) : x.cost_kwd } : x)));
                    }}
                    className="col-span-6 px-2 py-1.5 rounded border"
                  >
                    {parts.map((p) => <option key={p.id} value={p.id}>{p.sku} — {p.name_en}</option>)}
                  </select>
                  <input type="number" min="1" step="1" value={ln.qty} onChange={(e) => setPoLines((p) => p.map((x, i) => (i === idx ? { ...x, qty: e.target.value } : x)))} className="col-span-2 px-2 py-1.5 rounded border text-end" placeholder="Qty" />
                  <input type="number" step="0.001" value={ln.cost_kwd} onChange={(e) => setPoLines((p) => p.map((x, i) => (i === idx ? { ...x, cost_kwd: e.target.value } : x)))} className="col-span-3 px-2 py-1.5 rounded border text-end font-mono" placeholder="Unit Cost" />
                  <button type="button" onClick={() => setPoLines((p) => p.filter((_, i) => i !== idx))} className="col-span-1 text-red-500 flex justify-center"><X className="w-4 h-4" /></button>
                </div>
              ))}
            </div>

            <label className="flex items-center gap-2 font-medium pt-1">
              <input type="checkbox" checked={receiveNow} onChange={(e) => setReceiveNow(e.target.checked)} />
              Receive stock immediately (auto-update inventory & weighted average cost)
            </label>
            <input placeholder="Notes..." value={poNotes} onChange={(e) => setPoNotes(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowPO(false)} className="px-4 py-2 rounded-lg border">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Save Purchase</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
