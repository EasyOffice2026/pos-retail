import { useEffect, useState } from 'react';
import { AlertTriangle, Car, DollarSign, Package, TrendingUp, Wrench } from 'lucide-react';
import { api, formatKwd } from '../lib/api';
import { t, tr, trItemType } from '../lib/i18n';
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
    return <div className="p-6 text-slate-500 text-sm">{t(lang, 'Loading dashboard...', 'جارٍ تحميل لوحة التحكم...')}</div>;
  }

  const kpis = [
    { label: tr('netSales', lang), value: formatKwd(data.net_sales_fils), sub: t(lang, `${data.sales_count} invoices`, `${data.sales_count} فاتورة`), icon: DollarSign, color: 'bg-blue-50 text-blue-600' },
    { label: tr('partsSales', lang), value: formatKwd(data.parts_sales_fils), sub: t(lang, 'Spare parts & retail', 'قطع الغيار والمبيعات'), icon: Package, color: 'bg-indigo-50 text-indigo-600' },
    { label: tr('servicesSales', lang), value: formatKwd(data.services_sales_fils), sub: t(lang, 'Workshop labor & packages', 'أجور الورشة والباقات'), icon: Wrench, color: 'bg-emerald-50 text-emerald-600' },
    { label: tr('grossProfit', lang), value: formatKwd(data.gross_profit_fils), sub: `${t(lang, 'COGS', 'التكلفة')}: ${formatKwd(data.cogs_fils)}`, icon: TrendingUp, color: 'bg-teal-50 text-teal-600' },
    { label: tr('stockValuation', lang), value: formatKwd(data.stock_valuation_fils), sub: t(lang, `${data.low_stock_count} low stock`, `${data.low_stock_count} صنف منخفض`), icon: AlertTriangle, color: 'bg-amber-50 text-amber-600' },
    { label: tr('heldJobs', lang), value: String(data.held_jobs_count), sub: `${t(lang, 'Receivables', 'الذمم')}: ${formatKwd(data.receivables_fils)}`, icon: Car, color: 'bg-purple-50 text-purple-600' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{tr('dashboard', lang)}</h1>
          <p className="text-xs text-slate-500">
            {lang === 'ar' ? 'ملخص المبيعات والورشة والمخزون' : 'Garage services, spare parts sales, purchasing & stock overview'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                days === d ? 'bg-slate-900 text-white' : 'bg-white border text-slate-700 hover:bg-slate-50'
              }`}
            >
              {lang === 'ar' ? `${d} يوم` : `${d}d`}
            </button>
          ))}
          <button
            onClick={() => onNavigate('pos')}
            className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
          >
            {tr('posTerminal', lang)}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="bg-white rounded-xl border p-4 flex items-start justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">{k.label}</div>
                <div className="text-xl font-bold text-slate-900 mt-1">{k.value}</div>
                <div className="text-xs text-slate-400 mt-0.5">{k.sub}</div>
              </div>
              <div className={`p-2.5 rounded-lg ${k.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-slate-900 text-sm">
              {lang === 'ar' ? 'تنبيهات انخفاض المخزون' : 'Low Stock Alerts'}
            </h2>
            <button onClick={() => onNavigate('purchasing')} className="text-xs text-blue-600 font-semibold hover:underline">
              {lang === 'ar' ? 'إنشاء أمر شراء' : 'Create PO'}
            </button>
          </div>
          {data.low_stock_items.length === 0 ? (
            <div className="text-xs text-slate-500 py-6 text-center">{t(lang, 'All parts are above threshold.', 'جميع القطع أعلى من حد التنبيه.')}</div>
          ) : (
            <div className="divide-y">
              {data.low_stock_items.map((it) => (
                <div key={it.item_id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-medium text-slate-900">{lang === 'ar' ? it.name_ar : it.name_en}</div>
                    <div className="text-slate-400 font-mono">{it.sku}</div>
                  </div>
                  <div className="text-end">
                    <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-semibold">
                      {it.qty} / {it.threshold}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border p-5">
          <h2 className="font-semibold text-slate-900 text-sm mb-3">
            {lang === 'ar' ? 'الأصناف والخدمات الأكثر مبيعاً' : 'Top Parts & Services'}
          </h2>
          {data.top_items.length === 0 ? (
            <div className="text-xs text-slate-500 py-6 text-center">{t(lang, 'No sales recorded in this period yet.', 'لا توجد مبيعات مسجلة في هذه الفترة.')}</div>
          ) : (
            <div className="divide-y">
              {data.top_items.map((it) => (
                <div key={it.item_id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-medium text-slate-900">{lang === 'ar' ? it.name_ar : it.name_en}</div>
                    <div className="text-slate-400">
                      <span className="uppercase">{trItemType(it.item_type, lang)}</span> · {t(lang, 'Qty', 'الكمية')} {it.qty_sold}
                    </div>
                  </div>
                  <div className="font-semibold text-slate-900">{formatKwd(it.revenue_fils)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
