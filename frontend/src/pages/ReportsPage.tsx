import { useEffect, useState } from 'react';
import { BarChart3, Clock, CreditCard, TrendingUp } from 'lucide-react';
import { api, formatKwd } from '../lib/api';
import { t, tr, trMethod, trStatus } from '../lib/i18n';
import { Lang, Shift } from '../types';
import { ExportCsvButton } from '../components/ExportCsvButton';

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
  /** Admin and manager only (a storekeeper sees the screen but gets no file) */
  canExport?: boolean;
}

export function ReportsPage({ lang, branchId, canExport = false }: Props) {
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

  if (!summary) {
    return <div className="p-6 text-xs text-slate-500">{t(lang, 'Loading reports...', 'جارٍ تحميل التقارير...')}</div>;
  }

  const totalPay = Object.values(summary.payments_by_method).reduce((a, b) => a + b, 0);
  const marginPct = summary.net_sales_fils > 0 ? (summary.gross_profit_fils / summary.net_sales_fils) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">{tr('reports', lang)}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {t(lang, 'Sales performance, margins, purchases, and cashier Z-reports', 'أداء المبيعات وهوامش الربح والمشتريات وتقارير الورديات')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        {canExport && (
          <ExportCsvButton
            lang={lang}
            path={() => {
              const qs = new URLSearchParams({ days: String(days), lang, tz_offset_min: String(new Date().getTimezoneOffset()) });
              if (branchId) qs.set('branch_id', String(branchId));
              return `/api/export/report.csv?${qs}`;
            }}
          />
        )}
        <div className="inline-flex p-1 rounded-xl bg-white ring-1 ring-slate-200/80 shadow-2xs">
          {[7, 30, 90, 365].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                days === d ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lang === 'ar' ? `آخر ${d} يوم` : `Last ${d}d`}
            </button>
          ))}
        </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="bg-white rounded-2xl border border-slate-200/80 border-t-[3px] border-t-blue-500 p-4 shadow-2xs">
          <div className="text-slate-500 font-semibold">{tr('netSales', lang)} ({summary.sales_count} {t(lang, 'inv', 'فاتورة')})</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1.5 tabular-nums">{formatKwd(summary.net_sales_fils)}</div>
          <div className="text-slate-400 mt-1 tabular-nums">{t(lang, 'Refunds:', 'المرتجعات:')} {formatKwd(summary.total_refunds_fils)}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 border-t-[3px] border-t-indigo-500 p-4 shadow-2xs">
          <div className="text-slate-500 font-semibold">{t(lang, 'Parts vs Services', 'القطع مقابل الخدمات')}</div>
          <div className="text-sm font-extrabold mt-1.5 text-blue-700 tabular-nums">{tr('parts', lang)}: {formatKwd(summary.parts_sales_fils)}</div>
          <div className="text-sm font-extrabold text-emerald-700 tabular-nums mt-0.5">{tr('services', lang)}: {formatKwd(summary.services_sales_fils)}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 border-t-[3px] border-t-teal-500 p-4 shadow-2xs">
          <div className="text-slate-500 font-semibold">{tr('grossProfit', lang)} ({marginPct.toFixed(1)}%)</div>
          <div className="text-xl font-extrabold mt-1.5 text-teal-700 tabular-nums">{formatKwd(summary.gross_profit_fils)}</div>
          <div className="text-slate-400 mt-1 tabular-nums">{t(lang, 'COGS:', 'التكلفة:')} {formatKwd(summary.cogs_fils)}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 border-t-[3px] border-t-amber-500 p-4 shadow-2xs">
          <div className="text-slate-500 font-semibold">{tr('purchases', lang)} ({summary.purchase_orders_received})</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1.5 tabular-nums">{formatKwd(summary.total_purchases_fils)}</div>
          <div className="text-slate-400 mt-1 tabular-nums">{tr('stockValuation', lang)}: {formatKwd(summary.stock_valuation_fils)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs p-5 text-xs">
          <h2 className="font-bold text-sm text-slate-900 mb-4 flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-blue-600" />
            {t(lang, 'Sales by Payment Method', 'المبيعات حسب طريقة الدفع')}
          </h2>
          {Object.keys(summary.payments_by_method).length === 0 ? (
            <div className="py-8 text-center text-slate-400">{t(lang, 'No payments yet.', 'لا توجد مدفوعات بعد.')}</div>
          ) : (
            <div className="space-y-3">
              {Object.entries(summary.payments_by_method).map(([m, amt]) => {
                const pct = totalPay > 0 ? (amt / totalPay) * 100 : 0;
                return (
                  <div key={m} className="space-y-1">
                    <div className="flex justify-between">
                      <span className="font-semibold text-slate-700">{trMethod(m, lang)}</span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {formatKwd(amt)} <span className="text-slate-400 font-normal">({pct.toFixed(0)}%)</span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs p-5 text-xs">
          <h2 className="font-bold text-sm text-slate-900 mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-600" />
            {t(lang, 'Top Parts & Services Margin', 'هامش ربح الأصناف والخدمات')}
          </h2>
          <div className="divide-y divide-slate-100">
            {summary.top_items.map((it) => (
              <div key={it.item_id} className="py-2.5 flex justify-between items-center gap-3">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">{lang === 'ar' ? it.name_ar : it.name_en}</div>
                  <div className="text-slate-400 text-[11px] font-mono">
                    {it.sku} · {t(lang, 'Qty', 'الكمية')} {it.qty_sold}
                  </div>
                </div>
                <div className="text-end font-mono tabular-nums shrink-0">
                  <div className="font-bold text-slate-900">{formatKwd(it.revenue_fils)}</div>
                  <div className="text-emerald-700 text-[11px] font-semibold">
                    {t(lang, 'Margin:', 'الربح:')} {formatKwd(it.revenue_fils - it.cost_fils)}
                  </div>
                </div>
              </div>
            ))}
            {summary.top_items.length === 0 && (
              <div className="py-8 text-center text-slate-400">{t(lang, 'No sales yet.', 'لا توجد مبيعات بعد.')}</div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs p-5 text-xs">
        <h2 className="font-bold text-sm text-slate-900 mb-4 flex items-center gap-2">
          <Clock className="w-4 h-4 text-indigo-600" />
          {t(lang, 'Shift Z-Reports', 'تقارير الورديات (Z-Reports)')}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-slate-500 font-semibold">
                <th className="py-2.5 px-3 text-start">{t(lang, 'Opened', 'وقت الفتح')}</th>
                <th className="py-2.5 px-3 text-start">{t(lang, 'Branch / Cashier', 'الفرع / الكاشير')}</th>
                <th className="py-2.5 px-3 text-start">{t(lang, 'Status', 'الحالة')}</th>
                <th className="py-2.5 px-3 text-end">{t(lang, 'Sales', 'المبيعات')}</th>
                <th className="py-2.5 px-3 text-end">{t(lang, 'Expected Cash', 'النقد المتوقع')}</th>
                <th className="py-2.5 px-3 text-end">{t(lang, 'Counted', 'النقد المعدود')}</th>
                <th className="py-2.5 px-3 text-end">{t(lang, 'Variance', 'الفرق')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shifts.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 text-slate-500 tabular-nums">{new Date(s.opened_at).toLocaleString()}</td>
                  <td className="py-2.5 px-3 font-medium text-slate-800">
                    {lang === 'ar' ? s.branch_name_ar : s.branch_name_en} · {s.user_name}
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`px-2 py-0.5 rounded-full uppercase font-bold text-[10px] ${
                        s.status === 'open'
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {trStatus(s.status, lang)}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-end font-mono tabular-nums">{formatKwd(s.total_sales_fils)}</td>
                  <td className="py-2.5 px-3 text-end font-mono tabular-nums">{formatKwd(s.expected_cash_fils)}</td>
                  <td className="py-2.5 px-3 text-end font-mono tabular-nums">
                    {s.closing_cash_fils !== null ? formatKwd(s.closing_cash_fils) : '—'}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-end font-mono font-bold tabular-nums ${
                      (s.variance_fils ?? 0) < 0 ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {s.variance_fils !== null ? formatKwd(s.variance_fils) : '—'}
                  </td>
                </tr>
              ))}
              {shifts.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    <BarChart3 className="w-6 h-6 mx-auto mb-1.5 text-slate-200" />
                    {t(lang, 'No shifts recorded yet.', 'لا توجد ورديات مسجلة بعد.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
