import { useEffect, useState } from 'react';
import { Printer, Receipt, RotateCcw, Search, X } from 'lucide-react';
import { api, formatKwd } from '../lib/api';
import { t, tr, trStatus } from '../lib/i18n';
import { Lang, Sale } from '../types';
import { ReceiptModal } from '../components/ReceiptModal';
import { ExportCsvButton, localIsoDate } from '../components/ExportCsvButton';

interface Props {
  lang: Lang;
  branchId: number | null;
  /** Admin and manager: export invoices for a date range */
  canExport?: boolean;
}

interface SalesSummary {
  total_count: number;
  completed_volume_fils: number;
  held_count: number;
  refunded_count: number;
}

export function SalesHistoryPage({ lang, branchId, canExport = false }: Props) {
  // Export range: from the 1st of this month to today (local dates)
  const [expFrom, setExpFrom] = useState(() => {
    const d = new Date();
    return localIsoDate(new Date(d.getFullYear(), d.getMonth(), 1));
  });
  const [expTo, setExpTo] = useState(() => localIsoDate(new Date()));

  function salesExportPath(lines: boolean): string {
    const qs = new URLSearchParams({
      date_from: expFrom,
      date_to: expTo,
      lang,
      tz_offset_min: String(new Date().getTimezoneOffset()),
    });
    if (branchId) qs.set('branch_id', String(branchId));
    if (lines) qs.set('lines', 'true');
    return `/api/export/sales.csv?${qs}`;
  }

  const [sales, setSales] = useState<Sale[]>([]);
  const [summary, setSummary] = useState<SalesSummary>({
    total_count: 0,
    completed_volume_fils: 0,
    held_count: 0,
    refunded_count: 0,
  });
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'held' | 'refunded'>('all');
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
    const sumQs = new URLSearchParams(qs);
    if (statusFilter === 'refunded') qs.set('status', 'refunded,partial_refund');
    else if (statusFilter !== 'all') qs.set('status', statusFilter);
    const [list, sum] = await Promise.all([
      api<Sale[]>(`/api/pos/sales?${qs}`),
      api<SalesSummary>(`/api/pos/sales/summary?${sumQs}`),
    ]);
    setSales(list);
    setSummary(sum);
  }

  useEffect(() => {
    load().catch(() => {});
  }, [branchId, q, statusFilter]);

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
      setErr(e instanceof Error ? e.message : t(lang, 'Return failed', 'فشل تنفيذ الإرجاع'));
    }
  }

  const shown = sales;
  const totalVol = summary.completed_volume_fils;
  const heldCount = summary.held_count;
  const refundedCount = summary.refunded_count;

  return (
    <div className="space-y-5">
      {/* Header & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">{tr('salesHistory', lang)}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {t(lang, 'View invoices, reprint receipts, and process part/service returns', 'عرض الفواتير وإعادة طباعة الإيصالات ومعالجة المرتجعات')}
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-2.5" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t(lang, 'Invoice #, customer, plate...', 'رقم الفاتورة، العميل، اللوحة...')}
            className="w-full ps-10 pe-3 py-2 rounded-xl ring-1 ring-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {canExport && (
        <div className="flex flex-wrap items-end gap-3 bg-white rounded-2xl ring-1 ring-slate-200/80 p-3.5 shadow-2xs text-xs" data-sales-export>
          <div className="font-bold text-slate-800 self-center">{t(lang, 'Export invoices', 'تصدير الفواتير')}</div>
          <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-500">
            {t(lang, 'From', 'من')}
            <input type="date" value={expFrom} max={expTo} onChange={(e) => setExpFrom(e.target.value)} className="px-2.5 py-1.5 rounded-lg ring-1 ring-slate-200 text-slate-800" />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-500">
            {t(lang, 'To', 'إلى')}
            <input type="date" value={expTo} min={expFrom} onChange={(e) => setExpTo(e.target.value)} className="px-2.5 py-1.5 rounded-lg ring-1 ring-slate-200 text-slate-800" />
          </label>
          <ExportCsvButton lang={lang} path={() => salesExportPath(false)} label={t(lang, 'Invoices (Excel CSV)', 'الفواتير (Excel CSV)')} />
          <ExportCsvButton lang={lang} path={() => salesExportPath(true)} label={t(lang, 'Invoice lines (Excel CSV)', 'تفاصيل الفواتير (Excel CSV)')} />
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">{t(lang, 'Total Invoices', 'إجمالي الفواتير')}</div>
          <div className="text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums">{summary.total_count}</div>
        </div>
        <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">{t(lang, 'Completed Volume', 'إجمالي المبيعات المكتملة')}</div>
          <div className="text-lg font-extrabold text-blue-700 mt-0.5 tabular-nums">{formatKwd(totalVol)}</div>
        </div>
        <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">{tr('heldJobs', lang)}</div>
          <div className="text-lg font-extrabold text-violet-700 mt-0.5 tabular-nums">{heldCount}</div>
        </div>
        <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">{t(lang, 'Returns / Refunds', 'المرتجعات والاسترداد')}</div>
          <div className="text-lg font-extrabold text-amber-700 mt-0.5 tabular-nums">{refundedCount}</div>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="inline-flex p-1 rounded-xl bg-white ring-1 ring-slate-200/80 shadow-2xs">
        {[
          ['all', tr('all', lang)],
          ['completed', trStatus('completed', lang)],
          ['held', trStatus('held', lang)],
          ['refunded', trStatus('refunded', lang)],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setStatusFilter(k as typeof statusFilter)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              statusFilter === k ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-500 font-semibold">
              <th className="py-3 px-4 text-start">{t(lang, 'Invoice', 'الفاتورة')}</th>
              <th className="py-3 px-4 text-start">{t(lang, 'Date', 'التاريخ')}</th>
              <th className="py-3 px-4 text-start">{t(lang, 'Customer / Vehicle', 'العميل / المركبة')}</th>
              <th className="py-3 px-4 text-start">{t(lang, 'Status', 'الحالة')}</th>
              <th className="py-3 px-4 text-end">{tr('total', lang)}</th>
              <th className="py-3 px-4 text-end">{t(lang, 'Actions', 'الإجراءات')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-slate-400">
                  <Receipt className="w-7 h-7 mx-auto mb-2 text-slate-200" />
                  {t(lang, 'No invoices found.', 'لا توجد فواتير مطابقة.')}
                </td>
              </tr>
            ) : (
              shown.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70 transition">
                  <td className="py-3 px-4 font-mono font-bold text-slate-900">{s.invoice_no}</td>
                  <td className="py-3 px-4 text-slate-500 tabular-nums">{new Date(s.created_at).toLocaleString()}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">{s.customer_name ?? tr('walkIn', lang)}</div>
                    {s.vehicle_plate && (
                      <div className="text-slate-400 text-[11px] font-mono">
                        {s.vehicle_plate} {s.vehicle_make} {s.vehicle_model}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                        s.status === 'completed'
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
                          : s.status === 'held'
                            ? 'bg-violet-50 text-violet-700 ring-1 ring-violet-200/70'
                            : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/70'
                      }`}
                    >
                      {trStatus(s.status, lang)}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-end font-extrabold text-slate-900 tabular-nums">{formatKwd(s.total_fils)}</td>
                  <td className="py-3 px-4 text-end">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        onClick={() => setViewSale(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-700 transition"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        {tr('print', lang)}
                      </button>
                      {(s.status === 'completed' || s.status === 'partial_refund') && (
                        <button
                          onClick={() => openReturn(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-100 font-semibold transition"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          {tr('returnItems', lang)}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {viewSale && <ReceiptModal sale={viewSale} lang={lang} onClose={() => setViewSale(null)} />}

      {returnSale && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl ring-1 ring-slate-200 w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900">
                {tr('returnItems', lang)} — <span className="font-mono">{returnSale.invoice_no}</span>
              </h3>
              <button onClick={() => setReturnSale(null)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">{err}</div>}
            <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
              {returnSale.lines.map((ln) => {
                const rem = Math.max(0, ln.qty - ln.returned_qty);
                return (
                  <div key={ln.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">{lang === 'ar' ? ln.item_name_ar : ln.item_name_en}</div>
                      <div className="text-slate-400">
                        {t(lang, 'Sold:', 'المباع:')} {ln.qty} · {t(lang, 'Returned:', 'المسترجع:')} {ln.returned_qty}
                      </div>
                    </div>
                    <input
                      type="number"
                      min="0"
                      max={rem}
                      step="1"
                      value={retQty[ln.id] ?? 0}
                      onChange={(e) =>
                        setRetQty((p) => ({ ...p, [ln.id]: Math.min(rem, Math.max(0, Number(e.target.value))) }))
                      }
                      className="w-20 px-2.5 py-1.5 rounded-xl border border-slate-200 text-end font-mono tabular-nums"
                    />
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">{t(lang, 'Refund Method', 'طريقة الاسترداد')}</label>
                <select value={retMethod} onChange={(e) => setRetMethod(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  <option value="cash">{tr('cash', lang)}</option>
                  <option value="knet">{tr('knet', lang)}</option>
                  <option value="card">{tr('card', lang)}</option>
                  {returnSale.customer_id && <option value="credit">{tr('credit', lang)}</option>}
                </select>
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 pb-2 font-medium text-slate-700">
                  <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} className="rounded" />
                  {t(lang, 'Restock returned parts', 'إعادة القطع المرتجعة للمخزون')}
                </label>
              </div>
            </div>
            <input
              placeholder={t(lang, 'Reason for return...', 'سبب الإرجاع...')}
              value={retReason}
              onChange={(e) => setRetReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => setReturnSale(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
                {tr('cancel', lang)}
              </button>
              <button onClick={submitReturn} className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition">
                {t(lang, 'Confirm Refund', 'تأكيد الاسترداد')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
