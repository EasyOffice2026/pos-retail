import { FormEvent, useEffect, useState } from 'react';
import { ArrowLeftRight, ClipboardCheck, Sliders } from 'lucide-react';
import { api, formatKwd } from '../lib/api';
import { tr } from '../lib/i18n';
import { Branch, Lang } from '../types';

interface StockRow {
  item_id: number;
  sku: string;
  name_en: string;
  name_ar: string;
  brand: string;
  variant: string;
  unit: string;
  qty: number;
  low_stock_threshold: number;
  is_low_stock: boolean;
  cost_fils: number;
  valuation_fils: number;
}

interface MovementRow {
  id: number;
  branch_name_en: string;
  sku: string;
  item_name_en: string;
  movement_type: string;
  qty_delta: number;
  qty_after: number;
  notes: string;
  user_name: string;
  created_at: string;
}

interface Props {
  lang: Lang;
  branchId: number | null;
  branches: Branch[];
}

export function InventoryPage({ lang, branchId, branches }: Props) {
  const [tab, setTab] = useState<'stock' | 'movements' | 'adjust' | 'count' | 'transfer'>('stock');
  const [stock, setStock] = useState<StockRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [lowOnly, setLowOnly] = useState(false);

  // Adjust form
  const [adjItemId, setAdjItemId] = useState<number | ''>('');
  const [adjDelta, setAdjDelta] = useState('');
  const [adjNotes, setAdjNotes] = useState('');

  // Count form
  const [counts, setCounts] = useState<Record<number, string>>({});
  const [countNotes, setCountNotes] = useState('');

  // Transfer form
  const [fromBranch, setFromBranch] = useState<number>(branches[0]?.id ?? 1);
  const [toBranch, setToBranch] = useState<number>(branches[1]?.id ?? branches[0]?.id ?? 1);
  const [trItemId, setTrItemId] = useState<number | ''>('');
  const [trQty, setTrQty] = useState('1');
  const [trNotes, setTrNotes] = useState('');
  const [msg, setMsg] = useState('');

  async function load() {
    const qs = new URLSearchParams();
    if (branchId) qs.set('branch_id', String(branchId));
    if (lowOnly) qs.set('low_only', 'true');
    const [st, mv] = await Promise.all([
      api<StockRow[]>(`/api/inventory/stock?${qs}`),
      api<MovementRow[]>(`/api/inventory/movements${branchId ? `?branch_id=${branchId}` : ''}`),
    ]);
    setStock(st);
    setMovements(mv);
  }

  useEffect(() => {
    load().catch(() => {});
  }, [branchId, lowOnly]);

  async function submitAdjust(e: FormEvent) {
    e.preventDefault();
    if (!branchId) {
      setMsg('Select a specific branch from the top bar before adjusting stock.');
      return;
    }
    if (!adjItemId || !adjDelta) return;
    await api('/api/inventory/adjust', {
      method: 'POST',
      body: JSON.stringify({ branch_id: branchId, item_id: Number(adjItemId), qty_delta: Number(adjDelta), notes: adjNotes }),
    });
    setAdjDelta('');
    setAdjNotes('');
    setMsg('Stock adjusted');
    await load();
  }

  async function submitCount(e: FormEvent) {
    e.preventDefault();
    if (!branchId) {
      setMsg('Select a specific branch from the top bar before posting a stock count.');
      return;
    }
    const lines = Object.entries(counts)
      .filter(([, v]) => v !== '')
      .map(([id, v]) => ({ item_id: Number(id), counted_qty: Number(v) }));
    if (lines.length === 0) return;
    const res = await api<{ count_no: string; variances: unknown[] }>('/api/inventory/counts', {
      method: 'POST',
      body: JSON.stringify({ branch_id: branchId, notes: countNotes, lines }),
    });
    setCounts({});
    setCountNotes('');
    setMsg(`Stock count ${res.count_no} saved (${res.variances.length} variances adjusted)`);
    await load();
  }

  async function submitTransfer(e: FormEvent) {
    e.preventDefault();
    if (!trItemId) return;
    const res = await api<{ transfer_no: string }>('/api/inventory/transfers', {
      method: 'POST',
      body: JSON.stringify({
        from_branch_id: fromBranch,
        to_branch_id: toBranch,
        notes: trNotes,
        lines: [{ item_id: Number(trItemId), qty: Number(trQty) }],
      }),
    });
    setTrNotes('');
    setMsg(`Transfer ${res.transfer_no} completed`);
    await load();
  }

  const totalValuation = stock.reduce((s, r) => s + r.valuation_fils, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{tr('inventory', lang)}</h1>
          <div className="text-xs text-slate-500">Total Stock Valuation: <span className="font-bold text-slate-800">{formatKwd(totalValuation)}</span></div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            ['stock', 'Stock Levels'],
            ['movements', 'Ledger'],
            ['adjust', 'Adjust'],
            ['count', 'Stock Count'],
            ['transfer', 'Transfer'],
          ].map(([k, label]) => (
            <button
              key={k}
              onClick={() => {
                setTab(k as typeof tab);
                setMsg('');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                tab === k ? 'bg-slate-900 text-white' : 'bg-white border text-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {msg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">{msg}</div>}

      {tab === 'stock' && (
        <div className="space-y-3">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
            Show Low Stock Only
          </label>
          <div className="bg-white rounded-xl border overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b text-slate-600">
                  <th className="py-2.5 px-3 text-start">SKU</th>
                  <th className="py-2.5 px-3 text-start">Part</th>
                  <th className="py-2.5 px-3 text-end">On Hand</th>
                  <th className="py-2.5 px-3 text-end">Threshold</th>
                  <th className="py-2.5 px-3 text-end">Avg Cost</th>
                  <th className="py-2.5 px-3 text-end">Valuation</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {stock.map((r) => (
                  <tr key={r.item_id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono font-semibold">{r.sku}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900">{lang === 'ar' ? r.name_ar : r.name_en}</div>
                      <div className="text-slate-400">{r.brand} {r.variant}</div>
                    </td>
                    <td className="py-2.5 px-3 text-end">
                      <span className={`px-2 py-0.5 rounded-full font-bold ${r.is_low_stock ? 'bg-red-100 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
                        {r.qty} {r.unit}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-end text-slate-500">{r.low_stock_threshold}</td>
                    <td className="py-2.5 px-3 text-end font-mono">{formatKwd(r.cost_fils)}</td>
                    <td className="py-2.5 px-3 text-end font-mono font-semibold">{formatKwd(r.valuation_fils)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'movements' && (
        <div className="bg-white rounded-xl border overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b text-slate-600">
                <th className="py-2.5 px-3 text-start">Date</th>
                <th className="py-2.5 px-3 text-start">Branch</th>
                <th className="py-2.5 px-3 text-start">Item</th>
                <th className="py-2.5 px-3 text-start">Type</th>
                <th className="py-2.5 px-3 text-end">Change</th>
                <th className="py-2.5 px-3 text-end">After</th>
                <th className="py-2.5 px-3 text-start">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="py-2 px-3 text-slate-500">{new Date(m.created_at).toLocaleString()}</td>
                  <td className="py-2 px-3">{m.branch_name_en}</td>
                  <td className="py-2 px-3"><span className="font-mono">{m.sku}</span> · {m.item_name_en}</td>
                  <td className="py-2 px-3 uppercase text-[10px] font-bold">{m.movement_type}</td>
                  <td className={`py-2 px-3 text-end font-bold ${m.qty_delta >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                    {m.qty_delta >= 0 ? `+${m.qty_delta}` : m.qty_delta}
                  </td>
                  <td className="py-2 px-3 text-end font-mono">{m.qty_after}</td>
                  <td className="py-2 px-3 text-slate-500">{m.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'adjust' && (
        <form onSubmit={submitAdjust} className="bg-white rounded-xl border p-5 max-w-lg space-y-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900"><Sliders className="w-4 h-4" /> Manual Stock Adjustment</div>
          <select required value={adjItemId} onChange={(e) => setAdjItemId(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border">
            <option value="">Select Part...</option>
            {stock.map((s) => <option key={s.item_id} value={s.item_id}>{s.sku} — {s.name_en} (Qty: {s.qty})</option>)}
          </select>
          <input required type="number" step="0.5" placeholder="Quantity Change (e.g. -2 for damaged, +5 for found)" value={adjDelta} onChange={(e) => setAdjDelta(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
          <input placeholder="Reason / Notes (e.g. Damaged filter)" value={adjNotes} onChange={(e) => setAdjNotes(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
          <button type="submit" disabled={!branchId} className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold disabled:opacity-40">
            {branchId ? 'Apply Adjustment' : 'Select a Branch First'}
          </button>
        </form>
      )}

      {tab === 'count' && (
        <form onSubmit={submitCount} className="bg-white rounded-xl border p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900"><ClipboardCheck className="w-4 h-4" /> Physical Stock Count & Reconciliation</div>
          <div className="divide-y max-h-80 overflow-y-auto">
            {stock.map((s) => (
              <div key={s.item_id} className="py-2 flex items-center justify-between gap-3">
                <div>
                  <span className="font-mono font-semibold">{s.sku}</span> — {s.name_en}
                  <span className="text-slate-400 ms-2">(System: {s.qty})</span>
                </div>
                <input
                  type="number"
                  step="0.5"
                  placeholder="Counted"
                  value={counts[s.item_id] ?? ''}
                  onChange={(e) => setCounts((p) => ({ ...p, [s.item_id]: e.target.value }))}
                  className="w-28 px-2.5 py-1.5 rounded border text-end"
                />
              </div>
            ))}
          </div>
          <input placeholder="Count Notes..." value={countNotes} onChange={(e) => setCountNotes(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
          <button type="submit" disabled={!branchId} className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold disabled:opacity-40">
            {branchId ? 'Post Stock Count' : 'Select a Branch First'}
          </button>
        </form>
      )}

      {tab === 'transfer' && (
        <form onSubmit={submitTransfer} className="bg-white rounded-xl border p-5 max-w-lg space-y-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900"><ArrowLeftRight className="w-4 h-4" /> Multi-Branch Stock Transfer</div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">From Branch</label>
              <select value={fromBranch} onChange={(e) => setFromBranch(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border">
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name_en}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">To Branch</label>
              <select value={toBranch} onChange={(e) => setToBranch(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border">
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name_en}</option>)}
              </select>
            </div>
          </div>
          <select required value={trItemId} onChange={(e) => setTrItemId(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border">
            <option value="">Select Part...</option>
            {stock.map((s) => <option key={s.item_id} value={s.item_id}>{s.sku} — {s.name_en}</option>)}
          </select>
          <input required type="number" min="0.5" step="0.5" value={trQty} onChange={(e) => setTrQty(e.target.value)} className="w-full px-3 py-2 rounded-lg border" placeholder="Quantity" />
          <input placeholder="Transfer Notes" value={trNotes} onChange={(e) => setTrNotes(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
          <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Transfer Stock</button>
        </form>
      )}
    </div>
  );
}
