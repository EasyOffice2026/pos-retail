import { useState } from 'react';
import { Printer, X } from 'lucide-react';
import { Lang, Sale } from '../types';
import { formatKwd } from '../lib/api';
import { tr } from '../lib/i18n';

interface Props {
  sale: Sale;
  lang: Lang;
  onClose: () => void;
}

export function ReceiptModal({ sale, lang, onClose }: Props) {
  const [mode, setMode] = useState<'80mm' | 'a4'>('80mm');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl overflow-hidden">
        <div className="no-print flex items-center justify-between px-4 py-3 border-b bg-slate-50">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMode('80mm')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium ${mode === '80mm' ? 'bg-slate-900 text-white' : 'bg-white border text-slate-700'}`}
            >
              {tr('printReceipt', lang)}
            </button>
            <button
              onClick={() => setMode('a4')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium ${mode === 'a4' ? 'bg-slate-900 text-white' : 'bg-white border text-slate-700'}`}
            >
              {tr('printA4', lang)}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
            >
              <Printer className="w-4 h-4" />
              {tr('print', lang)}
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600">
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
                <div className="flex justify-between"><span>Inv:</span><span className="font-bold">{sale.invoice_no}</span></div>
                <div className="flex justify-between"><span>Date:</span><span>{new Date(sale.created_at).toLocaleString()}</span></div>
                <div className="flex justify-between"><span>Cashier:</span><span>{sale.cashier_name}</span></div>
                {sale.customer_name && (
                  <div className="flex justify-between"><span>Customer:</span><span>{sale.customer_name}</span></div>
                )}
                {sale.vehicle_plate && (
                  <div className="flex justify-between">
                    <span>Vehicle:</span>
                    <span>{sale.vehicle_plate} {sale.vehicle_make ?? ''} {sale.vehicle_model ?? ''}</span>
                  </div>
                )}
                {sale.odometer && (
                  <div className="flex justify-between"><span>Odometer:</span><span>{sale.odometer.toLocaleString()} km</span></div>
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
                <div className="flex justify-between"><span>Subtotal</span><span>{formatKwd(sale.subtotal_fils)}</span></div>
                {sale.discount_fils > 0 && (
                  <div className="flex justify-between text-emerald-700"><span>Discount</span><span>-{formatKwd(sale.discount_fils)}</span></div>
                )}
                <div className="flex justify-between font-bold text-sm"><span>TOTAL</span><span>{formatKwd(sale.total_fils)}</span></div>
              </div>
              <div className="space-y-0.5 border-b border-dashed pb-2 mb-2">
                {sale.payments.map((p) => (
                  <div key={p.id} className="flex justify-between uppercase">
                    <span>{p.method}</span>
                    <span>{formatKwd(p.amount_fils)}</span>
                  </div>
                ))}
                {sale.change_fils > 0 && (
                  <div className="flex justify-between font-semibold"><span>CHANGE</span><span>{formatKwd(sale.change_fils)}</span></div>
                )}
              </div>
              {sale.ticket_notes && <div className="text-[11px] text-slate-600 mb-2">Notes: {sale.ticket_notes}</div>}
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
                  <div className="text-xs uppercase tracking-wide text-slate-500">Garage & Parts Invoice</div>
                  <div className="text-lg font-bold">{sale.invoice_no}</div>
                  <div className="text-xs text-slate-500">{new Date(sale.created_at).toLocaleString()}</div>
                  <div className="text-xs text-slate-500">Cashier: {sale.cashier_name}</div>
                </div>
              </div>

              {(sale.customer_name || sale.vehicle_plate) && (
                <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3 rounded-lg mb-4 text-xs">
                  <div>
                    <div className="text-slate-500 uppercase font-semibold">Customer</div>
                    <div className="font-medium text-slate-900">{sale.customer_name ?? 'Walk-in'}</div>
                    {sale.customer_phone && <div className="text-slate-600">{sale.customer_phone}</div>}
                  </div>
                  <div>
                    <div className="text-slate-500 uppercase font-semibold">Vehicle</div>
                    <div className="font-medium text-slate-900">
                      {sale.vehicle_plate ? `${sale.vehicle_plate} — ${sale.vehicle_make ?? ''} ${sale.vehicle_model ?? ''} ${sale.vehicle_year ?? ''}` : '—'}
                    </div>
                    {sale.odometer && <div className="text-slate-600">Odometer: {sale.odometer.toLocaleString()} km</div>}
                  </div>
                </div>
              )}

              <table className="w-full border-collapse mb-4">
                <thead>
                  <tr className="border-b bg-slate-50 text-xs text-slate-600">
                    <th className="py-2 px-2 text-start">SKU</th>
                    <th className="py-2 px-2 text-start">Item / Service</th>
                    <th className="py-2 px-2 text-start">Type</th>
                    <th className="py-2 px-2 text-end">Qty</th>
                    <th className="py-2 px-2 text-end">Unit Price</th>
                    <th className="py-2 px-2 text-end">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {sale.lines.map((ln) => (
                    <tr key={ln.id} className="border-b text-xs">
                      <td className="py-2 px-2 font-mono">{ln.sku}</td>
                      <td className="py-2 px-2">
                        <div className="font-medium">{ln.item_name_en}</div>
                        <div className="text-slate-500">{ln.item_name_ar}</div>
                      </td>
                      <td className="py-2 px-2 uppercase">{ln.item_type}</td>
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
                    <div><span className="font-semibold text-slate-800">Notes:</span> {sale.ticket_notes}</div>
                  )}
                  <div className="mt-2 font-semibold text-slate-800">Payments:</div>
                  {sale.payments.map((p) => (
                    <div key={p.id} className="uppercase">
                      {p.method}: {formatKwd(p.amount_fils)} {p.reference ? `(${p.reference})` : ''}
                    </div>
                  ))}
                </div>
                <div className="w-64 space-y-1 text-sm">
                  <div className="flex justify-between"><span className="text-slate-600">Subtotal</span><span>{formatKwd(sale.subtotal_fils)}</span></div>
                  {sale.discount_fils > 0 && (
                    <div className="flex justify-between text-emerald-700"><span>Discount</span><span>-{formatKwd(sale.discount_fils)}</span></div>
                  )}
                  <div className="flex justify-between font-bold text-base border-t pt-1"><span>Total</span><span>{formatKwd(sale.total_fils)}</span></div>
                  <div className="flex justify-between text-xs text-slate-600"><span>Paid</span><span>{formatKwd(sale.paid_fils)}</span></div>
                  {sale.change_fils > 0 && (
                    <div className="flex justify-between text-xs text-slate-600"><span>Change</span><span>{formatKwd(sale.change_fils)}</span></div>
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
