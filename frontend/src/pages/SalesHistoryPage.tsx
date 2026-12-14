import { useEffect, useState } from 'react';
import { Printer, RotateCcw, Search, X } from 'lucide-react';
import { api, formatKwd } from '../lib/api';
import { t, tr, trStatus } from '../lib/i18n';
import { Lang, Sale } from '../types';
import { ReceiptModal } from '../components/ReceiptModal';

interface Props {
  lang: Lang;
  branchId: number | null;
}

export function SalesHistoryPage({ lang, branchId }: Props) {
  const [sales, setSales] = useState<Sale[]>([]);
  const [q, setQ] = useState('');
  const [viewSale, setViewSale] = useState<Sale | null>(null);
  const [returnSale, setReturnSale] = useState<Sale | null>(null);
  const [retQty, setRetQty] = useState<Record<number, number>>({});
  const [retMethod, setRetMethod] = useState('cash');
  const [restock, setRestock] = useState(true);
  const [retReason, setRetReason] = useState('');
  const [err, setErr] = useState('');

  async function load() {
    const qs = new URLSearchParams();
    if (branchId) qs.set('branch_id', String(branchId));
    if (q.trim()) qs.set('q', q.trim());
    setSales(await api<Sale[]>(`/api/pos/sales?${qs}`));
  }

  useEffect(() => {
    load().catch(() => {});
  }, [branchId, q]);

  function openReturn(s: Sale) {
    setReturnSale(s);
    const map: Record<number, number> = {};
    for (const ln of s.lines) {
      map[ln.id] = Math.max(0, ln.qty - ln.returned_qty);
    }
    setRetQty(map);
    setRetMethod('cash');
    setRestock(true);
    setRetReason('');
    setErr('');
  }

  async function submitReturn() {
    if (!returnSale) return;
    const lines = Object.entries(retQty)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => ({ sale_line_id: Number(id), qty }));
    if (lines.length === 0) return;
    try {
      await api(`/api/pos/sales/${returnSale.id}/return`, {
        method: 'POST',
        body: JSON.stringify({ reason: retReason, refund_method: retMethod, restock_parts: restock, lines }),
      });
      setReturnSale(null);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Return failed');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900">{tr('salesHistory', lang)}</h1>
        <div className="relative w-72">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-2.5" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t(lang, 'Invoice #, customer, plate...', 'رقم الفاتورة، العميل، اللوحة...')}
            className="w-full ps-9 pe-3 py-2 rounded-lg border bg-white text-xs"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-slate-50 border-b text-slate-600">
              <th className="py-2.5 px-3 text-start">{t(lang, 'Invoice', 'الفاتورة')}</th>
              <th className="py-2.5 px-3 text-start">{t(lang, 'Date', 'التاريخ')}</th>
              <th className="py-2.5 px-3 text-start">{t(lang, 'Customer / Vehicle', 'العميل / المركبة')}</th>
              <th className="py-2.5 px-3 text-start">{t(lang, 'Status', 'الحالة')}</th>
              <th className="py-2.5 px-3 text-end">{tr('total', lang)}</th>
              <th className="py-2.5 px-3 text-end">{t(lang, 'Actions', 'الإجراءات')}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {sales.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50">
                <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">{s.invoice_no}</td>
                <td className="py-2.5 px-3 text-slate-500">{new Date(s.created_at).toLocaleString()}</td>
                <td className="py-2.5 px-3">
                  <div className="font-medium text-slate-900">{s.customer_name ?? tr('walkIn', lang)}</div>
                  {s.vehicle_plate && <div className="text-slate-400">{s.vehicle_plate} {s.vehicle_make} {s.vehicle_model}</div>}
                </td>
                <td className="py-2.5 px-3">
                  <span
                    className={`px-2 py-0.5 rounded-full font-semibold uppercase text-[10px] ${
                      s.status === 'completed'
                        ? 'bg-emerald-100 text-emerald-700'
                        : s.status === 'held'
                        ? 'bg-purple-100 text-purple-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {trStatus(s.status, lang)}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-end font-bold">{formatKwd(s.total_fils)}</td>
                <td className="py-2.5 px-3 text-end space-x-1.5">
                  <button
                    onClick={() => setViewSale(s)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border hover:bg-slate-100"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    {tr('print', lang)}
                  </button>
                  {(s.status === 'completed' || s.status === 'partial_refund') && (
                    <button
                      onClick={() => openReturn(s)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-amber-300 text-amber-700 hover:bg-amber-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {tr('returnItems', lang)}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {viewSale && <ReceiptModal sale={viewSale} lang={lang} onClose={() => setViewSale(null)} />}

      {returnSale && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">{tr('returnItems', lang)} — {returnSale.invoice_no}</h3>
              <button onClick={() => setReturnSale(null)}><X className="w-5 h-5" /></button>
            </div>
            {err && <div className="p-2.5 rounded bg-red-50 text-red-700 text-xs">{err}</div>}
            <div className="divide-y max-h-60 overflow-y-auto">
              {returnSale.lines.map((ln) => {
                const rem = Math.max(0, ln.qty - ln.returned_qty);
                return (
                  <div key={ln.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-semibold">{lang === 'ar' ? ln.item_name_ar : ln.item_name_en}</div>
                      <div className="text-slate-400">{t(lang, 'Sold:', 'المباع:')} {ln.qty} · {t(lang, 'Returned:', 'المسترجع:')} {ln.returned_qty}</div>
                    </div>
                    <input
                      type="number"
                      min="0"
                      max={rem}
                      step="1"
                      value={retQty[ln.id] ?? 0}
                      onChange={(e) => setRetQty((p) => ({ ...p, [ln.id]: Math.min(rem, Math.max(0, Number(e.target.value))) }))}
                      className="w-20 px-2 py-1 rounded border text-end"
                    />
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">{t(lang, 'Refund Method', 'طريقة الاسترداد')}</label>
                <select value={retMethod} onChange={(e) => setRetMethod(e.target.value)} className="w-full px-2.5 py-2 rounded-lg border">
                  <option value="cash">{tr('cash', lang)}</option>
                  <option value="knet">{tr('knet', lang)}</option>
                  <option value="card">{tr('card', lang)}</option>
                  {returnSale.customer_id && <option value="credit">{tr('credit', lang)}</option>}
                </select>
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 pb-2 font-medium">
                  <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
                  {t(lang, 'Restock returned parts', 'إعادة القطع المرتجعة للمخزون')}
                </label>
              </div>
            </div>
            <input
              placeholder={t(lang, 'Reason for return...', 'سبب الإرجاع...')}
              value={retReason}
              onChange={(e) => setRetReason(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border text-xs"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setReturnSale(null)} className="px-4 py-2 rounded-lg border text-xs font-semibold">{tr('cancel', lang)}</button>
              <button onClick={submitReturn} className="px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold">{t(lang, 'Confirm Refund', 'تأكيد الاسترداد')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
