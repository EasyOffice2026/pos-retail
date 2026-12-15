import { useState } from 'react';
import { Printer, X } from 'lucide-react';
import { Lang, Sale } from '../types';
import { formatKwd } from '../lib/api';
import { t, tr, trItemType, trMethod } from '../lib/i18n';

interface Props {
  sale: Sale;
  lang: Lang;
  onClose: () => void;
}

export function ReceiptModal({ sale, lang, onClose }: Props) {
  const [mode, setMode] = useState<'80mm' | 'a4'>('80mm');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl ring-1 ring-slate-200 w-full max-w-3xl overflow-hidden">
        <div className="no-print flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <div className="inline-flex p-1 rounded-xl bg-white ring-1 ring-slate-200">
            <button
              onClick={() => setMode('80mm')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${mode === '80mm' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {tr('printReceipt', lang)}
            </button>
            <button
              onClick={() => setMode('a4')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${mode === 'a4' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {tr('printA4', lang)}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold shadow-sm hover:brightness-105 transition"
            >
              <Printer className="w-4 h-4" />
              {tr('print', lang)}
            </button>
            <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-slate-200 text-slate-600 transition">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 flex justify-center bg-slate-100 max-h-[80vh] overflow-y-auto">
          {mode === '80mm' ? (
            <div className="bg-white p-4 shadow border text-xs font-mono w-[320px]">
              <div className="text-center border-b border-dashed pb-2 mb-2">
                <div className="font-bold text-sm">{lang === 'ar' ? sale.branch_name_ar : sale.branch_name_en}</div>
                {sale.branch_address && <div className="text-[11px] text-slate-600">{sale.branch_address}</div>}
                {sale.branch_phone && <div className="text-[11px] text-slate-600">{sale.branch_phone}</div>}
              </div>
              <div className="space-y-0.5 border-b border-dashed pb-2 mb-2">
                <div className="flex justify-between"><span>{t(lang, 'Inv:', 'الفاتورة:')}</span><span className="font-bold">{sale.invoice_no}</span></div>
                <div className="flex justify-between"><span>{t(lang, 'Date:', 'التاريخ:')}</span><span>{new Date(sale.created_at).toLocaleString()}</span></div>
                <div className="flex justify-between"><span>{t(lang, 'Cashier:', 'الكاشير:')}</span><span>{sale.cashier_name}</span></div>
                {sale.customer_name && (
                  <div className="flex justify-between"><span>{t(lang, 'Customer:', 'العميل:')}</span><span>{sale.customer_name}</span></div>
                )}
                {sale.vehicle_plate && (
                  <div className="flex justify-between">
                    <span>{t(lang, 'Vehicle:', 'المركبة:')}</span>
                    <span>{sale.vehicle_plate} {sale.vehicle_make ?? ''} {sale.vehicle_model ?? ''}</span>
                  </div>
                )}
                {sale.odometer != null && (
                  <div className="flex justify-between"><span>{t(lang, 'Odometer:', 'العداد:')}</span><span>{sale.odometer.toLocaleString()} {t(lang, 'km', 'كم')}</span></div>
                )}
              </div>
              <div className="space-y-1.5 border-b border-dashed pb-2 mb-2">
                {sale.lines.map((ln) => (
                  <div key={ln.id}>
                    <div className="font-semibold">{lang === 'ar' ? ln.item_name_ar : ln.item_name_en}</div>
                    <div className="flex justify-between text-slate-600">
                      <span>{ln.qty} x {formatKwd(ln.unit_price_fils)}</span>
                      <span className="text-slate-900 font-medium">{formatKwd(ln.line_total_fils)}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="space-y-1 border-b border-dashed pb-2 mb-2">
                <div className="flex justify-between"><span>{tr('subtotal', lang)}</span><span>{formatKwd(sale.subtotal_fils)}</span></div>
                {sale.discount_fils > 0 && (
                  <div className="flex justify-between text-emerald-700"><span>{tr('discount', lang)}</span><span>-{formatKwd(sale.discount_fils)}</span></div>
                )}
                <div className="flex justify-between font-bold text-sm"><span>{tr('total', lang)}</span><span>{formatKwd(sale.total_fils)}</span></div>
              </div>
              <div className="space-y-0.5 border-b border-dashed pb-2 mb-2">
                {sale.payments.map((p) => (
                  <div key={p.id} className="flex justify-between uppercase">
                    <span>{trMethod(p.method, lang)}</span>
                    <span>{formatKwd(p.amount_fils)}</span>
                  </div>
                ))}
                {sale.change_fils > 0 && (
                  <div className="flex justify-between font-semibold"><span>{tr('change', lang)}</span><span>{formatKwd(sale.change_fils)}</span></div>
                )}
              </div>
              {sale.ticket_notes && <div className="text-[11px] text-slate-600 mb-2">{t(lang, 'Notes:', 'ملاحظات:')} {sale.ticket_notes}</div>}
              <div className="text-center text-[11px] text-slate-500">Thank you for your business / شكراً لزيارتكم</div>
            </div>
          ) : (
            <div className="bg-white p-8 shadow border w-full text-sm">
              <div className="flex justify-between items-start border-b pb-4 mb-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">{sale.branch_name_en}</h2>
                  <div className="text-slate-600">{sale.branch_name_ar}</div>
                  {sale.branch_address && <div className="text-xs text-slate-500 mt-1">{sale.branch_address}</div>}
                  {sale.branch_phone && <div className="text-xs text-slate-500">{sale.branch_phone}</div>}
                </div>
                <div className="text-end">
                  <div className="text-xs uppercase tracking-wide text-slate-500">{t(lang, 'Garage & Parts Invoice', 'فاتورة الكراج وقطع الغيار')}</div>
                  <div className="text-lg font-bold">{sale.invoice_no}</div>
                  <div className="text-xs text-slate-500">{new Date(sale.created_at).toLocaleString()}</div>
                  <div className="text-xs text-slate-500">{t(lang, 'Cashier:', 'الكاشير:')} {sale.cashier_name}</div>
                </div>
              </div>

              {(sale.customer_name || sale.vehicle_plate) && (
                <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3 rounded-lg mb-4 text-xs">
                  <div>
                    <div className="text-slate-500 uppercase font-semibold">{tr('customer', lang)}</div>
                    <div className="font-medium text-slate-900">{sale.customer_name ?? tr('walkIn', lang)}</div>
                    {sale.customer_phone && <div className="text-slate-600">{sale.customer_phone}</div>}
                  </div>
                  <div>
                    <div className="text-slate-500 uppercase font-semibold">{tr('vehicle', lang)}</div>
                    <div className="font-medium text-slate-900">
                      {sale.vehicle_plate ? `${sale.vehicle_plate} — ${sale.vehicle_make ?? ''} ${sale.vehicle_model ?? ''} ${sale.vehicle_year ?? ''}` : '—'}
                    </div>
                    {sale.odometer != null && <div className="text-slate-600">{t(lang, 'Odometer:', 'العداد:')} {sale.odometer.toLocaleString()} {t(lang, 'km', 'كم')}</div>}
                  </div>
                </div>
              )}

              <table className="w-full border-collapse mb-4">
                <thead>
                  <tr className="border-b bg-slate-50 text-xs text-slate-600">
                    <th className="py-2 px-2 text-start">{t(lang, 'SKU', 'الرمز')}</th>
                    <th className="py-2 px-2 text-start">{t(lang, 'Item / Service', 'الصنف / الخدمة')}</th>
                    <th className="py-2 px-2 text-start">{t(lang, 'Type', 'النوع')}</th>
                    <th className="py-2 px-2 text-end">{t(lang, 'Qty', 'الكمية')}</th>
                    <th className="py-2 px-2 text-end">{t(lang, 'Unit Price', 'سعر الوحدة')}</th>
                    <th className="py-2 px-2 text-end">{tr('total', lang)}</th>
                  </tr>
                </thead>
                <tbody>
                  {sale.lines.map((ln) => (
                    <tr key={ln.id} className="border-b text-xs">
                      <td className="py-2 px-2 font-mono">{ln.sku}</td>
                      <td className="py-2 px-2">
                        <div className="font-medium">{lang === 'ar' ? ln.item_name_ar : ln.item_name_en}</div>
                        <div className="text-slate-500">{lang === 'ar' ? ln.item_name_en : ln.item_name_ar}</div>
                      </td>
                      <td className="py-2 px-2 uppercase">{trItemType(ln.item_type, lang)}</td>
                      <td className="py-2 px-2 text-end">{ln.qty}</td>
                      <td className="py-2 px-2 text-end">{formatKwd(ln.unit_price_fils)}</td>
                      <td className="py-2 px-2 text-end font-semibold">{formatKwd(ln.line_total_fils)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-between items-start">
                <div className="text-xs text-slate-600 max-w-sm">
                  {sale.ticket_notes && (
                    <div><span className="font-semibold text-slate-800">{t(lang, 'Notes:', 'ملاحظات:')}</span> {sale.ticket_notes}</div>
                  )}
                  <div className="mt-2 font-semibold text-slate-800">{t(lang, 'Payments:', 'المدفوعات:')}</div>
                  {sale.payments.map((p) => (
                    <div key={p.id} className="uppercase">
                      {trMethod(p.method, lang)}: {formatKwd(p.amount_fils)} {p.reference ? `(${p.reference})` : ''}
                    </div>
                  ))}
                </div>
                <div className="w-64 space-y-1 text-sm">
                  <div className="flex justify-between"><span className="text-slate-600">{tr('subtotal', lang)}</span><span>{formatKwd(sale.subtotal_fils)}</span></div>
                  {sale.discount_fils > 0 && (
                    <div className="flex justify-between text-emerald-700"><span>{tr('discount', lang)}</span><span>-{formatKwd(sale.discount_fils)}</span></div>
                  )}
                  <div className="flex justify-between font-bold text-base border-t pt-1"><span>{tr('total', lang)}</span><span>{formatKwd(sale.total_fils)}</span></div>
                  <div className="flex justify-between text-xs text-slate-600"><span>{tr('paid', lang)}</span><span>{formatKwd(sale.paid_fils)}</span></div>
                  {sale.change_fils > 0 && (
                    <div className="flex justify-between text-xs text-slate-600"><span>{tr('change', lang)}</span><span>{formatKwd(sale.change_fils)}</span></div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
