import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Car,
  CreditCard,
  DollarSign,
  Package,
  ShoppingCart,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import { api, formatKwd } from '../lib/api';
import { t, tr, trItemType, trMethod } from '../lib/i18n';
import { Lang } from '../types';

interface Summary {
  days: number;
  sales_count: number;
  held_jobs_count: number;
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
  low_stock_count: number;
  low_stock_items: Array<{ item_id: number; sku: string; name_en: string; name_ar: string; qty: number; threshold: number }>;
  receivables_fils: number;
  payments_by_method: Record<string, number>;
  top_items: Array<{ item_id: number; sku: string; name_en: string; name_ar: string; item_type: string; qty_sold: number; revenue_fils: number }>;
}

interface Props {
  lang: Lang;
  branchId: number | null;
  onNavigate: (page: string) => void;
}

export function DashboardPage({ lang, branchId, onNavigate }: Props) {
  const [data, setData] = useState<Summary | null>(null);
  const [days, setDays] = useState(30);

  useEffect(() => {
    const qs = new URLSearchParams({ days: String(days) });
    if (branchId) qs.set('branch_id', String(branchId));
    api<Summary>(`/api/reports/summary?${qs}`).then(setData).catch(() => {});
  }, [branchId, days]);

  if (!data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-28 rounded-2xl bg-white ring-1 ring-slate-200/80" />
          ))}
        </div>
      </div>
    );
  }

  const marginPct = data.net_sales_fils > 0 ? (data.gross_profit_fils / data.net_sales_fils) * 100 : 0;
  const totalSplit = data.parts_sales_fils + data.services_sales_fils;
  const partsPct = totalSplit > 0 ? (data.parts_sales_fils / totalSplit) * 100 : 50;
  const servicesPct = totalSplit > 0 ? 100 - partsPct : 50;

  const totalPayments = Object.values(data.payments_by_method).reduce((a, b) => a + b, 0);
  const maxTopRev = Math.max(1, ...data.top_items.map((x) => x.revenue_fils));

  const kpis = [
    {
      label: tr('netSales', lang),
      value: formatKwd(data.net_sales_fils),
      sub: t(lang, `${data.sales_count} completed invoices`, `${data.sales_count} فاتورة مكتملة`),
      icon: DollarSign,
      iconBg: 'bg-blue-50 text-blue-600',
      accent: 'border-t-blue-500',
      target: 'sales',
    },
    {
      label: tr('partsSales', lang),
      value: formatKwd(data.parts_sales_fils),
      sub: t(lang, 'Spare parts & retail', 'قطع الغيار والمبيعات'),
      icon: Package,
      iconBg: 'bg-indigo-50 text-indigo-600',
      accent: 'border-t-indigo-500',
      target: 'catalog',
    },
    {
      label: tr('servicesSales', lang),
      value: formatKwd(data.services_sales_fils),
      sub: t(lang, 'Workshop labor & packages', 'أجور الورشة والباقات'),
      icon: Wrench,
      iconBg: 'bg-emerald-50 text-emerald-600',
      accent: 'border-t-emerald-500',
      target: 'catalog',
    },
    {
      label: tr('grossProfit', lang),
      value: formatKwd(data.gross_profit_fils),
      sub: `${t(lang, 'Margin', 'الهامش')}: ${marginPct.toFixed(1)}% · ${t(lang, 'COGS', 'التكلفة')}: ${formatKwd(data.cogs_fils)}`,
      icon: TrendingUp,
      iconBg: 'bg-teal-50 text-teal-600',
      accent: 'border-t-teal-500',
      target: 'reports',
    },
    {
      label: tr('stockValuation', lang),
      value: formatKwd(data.stock_valuation_fils),
      sub: t(lang, `${data.low_stock_count} low stock items`, `${data.low_stock_count} صنف منخفض المخزون`),
      icon: AlertTriangle,
      iconBg: data.low_stock_count > 0 ? 'bg-amber-50 text-amber-600' : 'bg-slate-100 text-slate-600',
      accent: data.low_stock_count > 0 ? 'border-t-amber-500' : 'border-t-slate-400',
      target: 'inventory',
    },
    {
      label: tr('heldJobs', lang),
      value: String(data.held_jobs_count),
      sub: `${t(lang, 'Receivables', 'الذمم')}: ${formatKwd(data.receivables_fils)}`,
      icon: Car,
      iconBg: 'bg-violet-50 text-violet-600',
      accent: 'border-t-violet-500',
      target: 'pos',
    },
  ];

  const methodColors: Record<string, string> = {
    cash: 'bg-emerald-500',
    knet: 'bg-blue-500',
    link: 'bg-violet-500',
    card: 'bg-indigo-500',
    credit: 'bg-amber-500',
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">{tr('dashboard', lang)}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {t(lang, 'Garage services, spare parts sales, purchasing & stock overview', 'ملخص المبيعات والورشة والمشتريات والمخزون')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-white ring-1 ring-slate-200/80 shadow-2xs">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  days === d ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'ar' ? `${d} يوم` : `${d}d`}
              </button>
            ))}
          </div>
          <button
            onClick={() => onNavigate('pos')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold shadow-md shadow-blue-600/20 hover:brightness-105 transition"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            {tr('posTerminal', lang)}
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <button
              key={k.label}
              onClick={() => onNavigate(k.target)}
              className={`group text-start bg-white rounded-2xl border border-slate-200/80 border-t-[3px] ${k.accent} p-4.5 shadow-2xs hover:shadow-md hover:border-slate-300 transition flex items-start justify-between gap-3`}
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                  <span>{k.label}</span>
                  <ArrowUpRight className="w-3 h-3 text-slate-300 group-hover:text-blue-600 transition" />
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">{k.value}</div>
                <div className="text-[11px] text-slate-500 mt-1 truncate">{k.sub}</div>
              </div>
              <div className={`p-2.5 rounded-xl shrink-0 ${k.iconBg}`}>
                <Icon className="w-5 h-5" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Revenue Split & Payment Breakdown Visual Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Parts vs Services Split */}
        <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm text-slate-900">
              {t(lang, 'Parts vs. Services Revenue Split', 'توزيع المبيعات: قطع الغيار مقابل الخدمات')}
            </h2>
            <span className="text-xs font-bold text-slate-500 tabular-nums">{formatKwd(totalSplit)}</span>
          </div>
          <div className="h-3.5 rounded-full bg-slate-100 overflow-hidden flex">
            <div
              className="bg-gradient-to-r from-blue-500 to-indigo-600 transition-all duration-500"
              style={{ width: `${partsPct}%` }}
            />
            <div
              className="bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
              style={{ width: `${servicesPct}%` }}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-100">
              <div className="flex items-center gap-1.5 text-blue-700 font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                {tr('partsSales', lang)} ({partsPct.toFixed(0)}%)
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-1 tabular-nums">
                {formatKwd(data.parts_sales_fils)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-100">
              <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                {tr('servicesSales', lang)} ({servicesPct.toFixed(0)}%)
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-1 tabular-nums">
                {formatKwd(data.services_sales_fils)}
              </div>
            </div>
          </div>
        </div>

        {/* Payment Methods Breakdown */}
        <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-blue-600" />
              {t(lang, 'Payments by Method', 'التحصيلات حسب طريقة الدفع')}
            </h2>
            <span className="text-xs font-bold text-slate-500 tabular-nums">{formatKwd(totalPayments)}</span>
          </div>
          {Object.keys(data.payments_by_method).length === 0 ? (
            <div className="text-xs text-slate-400 py-8 text-center">
              {t(lang, 'No payments recorded in this period.', 'لا توجد مدفوعات مسجلة في هذه الفترة.')}
            </div>
          ) : (
            <div className="space-y-2.5">
              {Object.entries(data.payments_by_method).map(([method, fils]) => {
                const pct = totalPayments > 0 ? (fils / totalPayments) * 100 : 0;
                return (
                  <div key={method} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700">{trMethod(method, lang)}</span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {formatKwd(fils)} <span className="text-slate-400 font-normal">({pct.toFixed(0)}%)</span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${methodColors[method] ?? 'bg-slate-600'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Low Stock & Top Items */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              {t(lang, 'Low Stock Alerts', 'تنبيهات انخفاض المخزون')}
            </h2>
            <button
              onClick={() => onNavigate('purchasing')}
              className="text-xs text-blue-600 font-bold hover:underline"
            >
              {t(lang, '+ Create PO', '+ إنشاء أمر شراء')}
            </button>
          </div>
          {data.low_stock_items.length === 0 ? (
            <div className="text-xs text-slate-500 py-8 text-center">
              {t(lang, 'All parts are above threshold.', 'جميع القطع أعلى من حد التنبيه.')}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.low_stock_items.map((it) => (
                <div key={it.item_id} className="py-2.5 flex items-center justify-between text-xs gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">{lang === 'ar' ? it.name_ar : it.name_en}</div>
                    <div className="text-slate-400 font-mono text-[11px]">{it.sku}</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-red-50 text-red-700 ring-1 ring-red-200 font-bold tabular-nums shrink-0">
                    {it.qty} / {it.threshold}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs p-5">
          <h2 className="font-bold text-slate-900 text-sm mb-3.5">
            {t(lang, 'Top Parts & Services', 'الأصناف والخدمات الأكثر مبيعاً')}
          </h2>
          {data.top_items.length === 0 ? (
            <div className="text-xs text-slate-500 py-8 text-center">
              {t(lang, 'No sales recorded in this period yet.', 'لا توجد مبيعات مسجلة في هذه الفترة.')}
            </div>
          ) : (
            <div className="space-y-3">
              {data.top_items.map((it) => {
                const pct = (it.revenue_fils / maxTopRev) * 100;
                return (
                  <div key={it.item_id} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-900">{lang === 'ar' ? it.name_ar : it.name_en}</span>
                        <span className="text-slate-400 ms-2 text-[11px]">
                          {trItemType(it.item_type, lang)} · {t(lang, 'Qty', 'الكمية')} {it.qty_sold}
                        </span>
                      </div>
                      <span className="font-bold text-slate-900 tabular-nums shrink-0">{formatKwd(it.revenue_fils)}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${it.item_type === 'service' ? 'bg-emerald-500' : 'bg-blue-500'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
