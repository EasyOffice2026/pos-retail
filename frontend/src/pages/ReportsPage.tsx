import { useEffect, useState } from 'react';
import { api, formatKwd } from '../lib/api';
import { t, tr, trMethod, trStatus } from '../lib/i18n';
import { Lang, Shift } from '../types';

interface ReportSummary {
  days: number;
  sales_count: number;
  gross_sales_fils: number;
  total_refunds_fils: number;
  net_sales_fils: number;
  parts_sales_fils: number;
  services_sales_fils: number;
  cogs_fils: number;
  gross_profit_fils: number;
  total_purchases_fils: number;
  purchase_orders_received: number;
  stock_valuation_fils: number;
  receivables_fils: number;
  payments_by_method: Record<string, number>;
  top_items: Array<{ item_id: number; sku: string; name_en: string; name_ar: string; item_type: string; qty_sold: number; revenue_fils: number; cost_fils: number }>;
}

interface Props {
  lang: Lang;
  branchId: number | null;
}

export function ReportsPage({ lang, branchId }: Props) {
  const [days, setDays] = useState(30);
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [shifts, setShifts] = useState<Shift[]>([]);

  useEffect(() => {
    const qs = new URLSearchParams({ days: String(days) });
    if (branchId) qs.set('branch_id', String(branchId));
    Promise.all([
      api<ReportSummary>(`/api/reports/summary?${qs}`),
      api<Shift[]>(`/api/pos/shifts${branchId ? `?branch_id=${branchId}` : ''}`),
    ])
      .then(([sum, sh]) => {
        setSummary(sum);
        setShifts(sh);
      })
      .catch(() => {});
  }, [branchId, days]);

  if (!summary) return <div className="p-6 text-xs text-slate-500">{t(lang, 'Loading reports...', 'جارٍ تحميل التقارير...')}</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900">{tr('reports', lang)}</h1>
        <div className="flex gap-1.5">
          {[7, 30, 90, 365].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${days === d ? 'bg-slate-900 text-white' : 'bg-white border text-slate-700'}`}
            >
              {lang === 'ar' ? `آخر ${d} يوم` : `Last ${d}d`}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="bg-white rounded-xl border p-4">
          <div className="text-slate-500">{tr('netSales', lang)} ({summary.sales_count} {t(lang, 'inv', 'فاتورة')})</div>
          <div className="text-lg font-bold mt-1">{formatKwd(summary.net_sales_fils)}</div>
          <div className="text-slate-400">{t(lang, 'Refunds:', 'المرتجعات:')} {formatKwd(summary.total_refunds_fils)}</div>
        </div>
        <div className="bg-white rounded-xl border p-4">
          <div className="text-slate-500">{t(lang, 'Parts vs Services', 'القطع مقابل الخدمات')}</div>
          <div className="text-sm font-bold mt-1 text-blue-700">{tr('parts', lang)}: {formatKwd(summary.parts_sales_fils)}</div>
          <div className="text-sm font-bold text-emerald-700">{tr('services', lang)}: {formatKwd(summary.services_sales_fils)}</div>
        </div>
        <div className="bg-white rounded-xl border p-4">
          <div className="text-slate-500">{tr('grossProfit', lang)}</div>
          <div className="text-lg font-bold mt-1 text-teal-700">{formatKwd(summary.gross_profit_fils)}</div>
          <div className="text-slate-400">{t(lang, 'COGS:', 'التكلفة:')} {formatKwd(summary.cogs_fils)}</div>
        </div>
        <div className="bg-white rounded-xl border p-4">
          <div className="text-slate-500">{tr('purchases', lang)} ({summary.purchase_orders_received})</div>
          <div className="text-lg font-bold mt-1">{formatKwd(summary.total_purchases_fils)}</div>
          <div className="text-slate-400">{tr('stockValuation', lang)}: {formatKwd(summary.stock_valuation_fils)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border p-5 text-xs">
          <h2 className="font-bold text-sm mb-3">{t(lang, 'Sales by Payment Method', 'المبيعات حسب طريقة الدفع')}</h2>
          <div className="divide-y">
            {Object.entries(summary.payments_by_method).map(([m, amt]) => (
              <div key={m} className="py-2 flex justify-between uppercase">
                <span className="font-semibold text-slate-700">{trMethod(m, lang)}</span>
                <span className="font-mono font-bold">{formatKwd(amt)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border p-5 text-xs">
          <h2 className="font-bold text-sm mb-3">{t(lang, 'Top Parts & Services Margin', 'هامش ربح الأصناف والخدمات')}</h2>
          <div className="divide-y">
            {summary.top_items.map((it) => (
              <div key={it.item_id} className="py-2 flex justify-between">
                <div>
                  <div className="font-semibold">{lang === 'ar' ? it.name_ar : it.name_en}</div>
                  <div className="text-slate-400">{it.sku} · {t(lang, 'Qty', 'الكمية')} {it.qty_sold}</div>
                </div>
                <div className="text-end font-mono">
                  <div className="font-bold">{formatKwd(it.revenue_fils)}</div>
                  <div className="text-emerald-700 text-[11px]">{t(lang, 'Margin:', 'الربح:')} {formatKwd(it.revenue_fils - it.cost_fils)}</div>
                </div>
              </div>
            ))}
            {summary.top_items.length === 0 && <div className="py-6 text-center text-slate-400">{t(lang, 'No sales yet.', 'لا توجد مبيعات بعد.')}</div>}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border p-5 text-xs">
        <h2 className="font-bold text-sm mb-3">{t(lang, 'Shift Z-Reports', 'تقارير الورديات (Z-Reports)')}</h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b bg-slate-50 text-slate-600">
                <th className="py-2 px-3 text-start">{t(lang, 'Opened', 'وقت الفتح')}</th>
                <th className="py-2 px-3 text-start">{t(lang, 'Branch / Cashier', 'الفرع / الكاشير')}</th>
                <th className="py-2 px-3 text-start">{t(lang, 'Status', 'الحالة')}</th>
                <th className="py-2 px-3 text-end">{t(lang, 'Sales', 'المبيعات')}</th>
                <th className="py-2 px-3 text-end">{t(lang, 'Expected Cash', 'النقد المتوقع')}</th>
                <th className="py-2 px-3 text-end">{t(lang, 'Counted', 'النقد المعدود')}</th>
                <th className="py-2 px-3 text-end">{t(lang, 'Variance', 'الفرق')}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {shifts.map((s) => (
                <tr key={s.id}>
                  <td className="py-2 px-3 text-slate-500">{new Date(s.opened_at).toLocaleString()}</td>
                  <td className="py-2 px-3">{lang === 'ar' ? s.branch_name_ar : s.branch_name_en} · {s.user_name}</td>
                  <td className="py-2 px-3 uppercase font-bold text-[10px]">{trStatus(s.status, lang)}</td>
                  <td className="py-2 px-3 text-end font-mono">{formatKwd(s.total_sales_fils)}</td>
                  <td className="py-2 px-3 text-end font-mono">{formatKwd(s.expected_cash_fils)}</td>
                  <td className="py-2 px-3 text-end font-mono">{s.closing_cash_fils !== null ? formatKwd(s.closing_cash_fils) : '—'}</td>
                  <td className={`py-2 px-3 text-end font-mono font-bold ${(s.variance_fils ?? 0) < 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                    {s.variance_fils !== null ? formatKwd(s.variance_fils) : '—'}
                  </td>
                </tr>
              ))}
              {shifts.length === 0 && (
                <tr><td colSpan={7} className="py-6 text-center text-slate-400">{t(lang, 'No shifts recorded yet.', 'لا توجد ورديات مسجلة بعد.')}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
