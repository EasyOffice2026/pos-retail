import { FormEvent, useEffect, useState } from 'react';
import { ArrowLeftRight, ClipboardCheck, Sliders } from 'lucide-react';
import { api, formatKwd } from '../lib/api';
import { t, tr, trMovement, trUnit } from '../lib/i18n';
import { Branch, ItemFitment, Lang, TaxonomyData } from '../types';
import {
  EMPTY_FITMENT_FILTER,
  FitmentFilterBar,
  FitmentFilterState,
  formatFitmentBadge,
} from '../components/FitmentFilterBar';
import { ExportCsvButton, fitmentParams } from '../components/ExportCsvButton';
import { StockImportPanel } from '../components/StockImportPanel';

interface StockRow {
  item_id: number;
  sku: string;
  name_en: string;
  name_ar: string;
  part_system_id: number | null;
  part_system_name_en: string;
  part_system_name_ar: string;
  oem_number: string;
  part_grade: string;
  shelf_location: string;
  is_universal: boolean;
  fitments: ItemFitment[];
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
  /** false for cashiers: the API sends no cost or valuation, so those columns are hidden */
  canSeeCosts: boolean;
}

export function InventoryPage({ lang, branchId, branches, canSeeCosts }: Props) {
  const [tab, setTab] = useState<'stock' | 'movements' | 'adjust' | 'count' | 'transfer'>('stock');
  const [stock, setStock] = useState<StockRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [taxonomy, setTaxonomy] = useState<TaxonomyData | null>(null);
  const [fitFilter, setFitFilter] = useState<FitmentFilterState>(EMPTY_FITMENT_FILTER);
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
    if (fitFilter.originId) qs.set('origin_id', String(fitFilter.originId));
    if (fitFilter.partSystemId) qs.set('part_system_id', String(fitFilter.partSystemId));
    if (fitFilter.partSubsystemId) qs.set('part_subsystem_id', String(fitFilter.partSubsystemId));
    if (fitFilter.makeId) qs.set('make_id', String(fitFilter.makeId));
    if (fitFilter.modelId) qs.set('model_id', String(fitFilter.modelId));
    if (fitFilter.year) qs.set('year', String(fitFilter.year));
    if (fitFilter.partGrade) qs.set('part_grade', fitFilter.partGrade);
    qs.set('include_universal', String(fitFilter.includeUniversal));
    const [st, mv, tax] = await Promise.all([
      api<StockRow[]>(`/api/inventory/stock?${qs}`),
      api<MovementRow[]>(`/api/inventory/movements${branchId ? `?branch_id=${branchId}` : ''}`),
      taxonomy ? Promise.resolve(taxonomy) : api<TaxonomyData>('/api/catalog/taxonomy'),
    ]);
    setStock(st);
    setMovements(mv);
    if (!taxonomy) setTaxonomy(tax);
  }

  useEffect(() => {
    load().catch(() => {});
  }, [branchId, lowOnly, fitFilter]);

  async function submitAdjust(e: FormEvent) {
    e.preventDefault();
    if (!branchId) {
      setMsg(t(lang, 'Select a specific branch from the top bar before adjusting stock.', 'اختر فرعاً محدداً من الشريط العلوي قبل تعديل المخزون.'));
      return;
    }
    if (!adjItemId || !adjDelta) return;
    await api('/api/inventory/adjust', {
      method: 'POST',
      body: JSON.stringify({ branch_id: branchId, item_id: Number(adjItemId), qty_delta: Number(adjDelta), notes: adjNotes }),
    });
    setAdjDelta('');
    setAdjNotes('');
    setMsg(t(lang, 'Stock adjusted', 'تم تعديل المخزون'));
    await load();
  }

  async function submitCount(e: FormEvent) {
    e.preventDefault();
    if (!branchId) {
      setMsg(t(lang, 'Select a specific branch from the top bar before posting a stock count.', 'اختر فرعاً محدداً من الشريط العلوي قبل ترحيل الجرد.'));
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
    setMsg(t(lang, `Stock count ${res.count_no} saved (${res.variances.length} variances adjusted)`, `تم حفظ الجرد ${res.count_no} (تسوية ${res.variances.length} فروقات)`));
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
    setMsg(t(lang, `Transfer ${res.transfer_no} completed`, `تم التحويل ${res.transfer_no} بنجاح`));
    await load();
  }

  const totalValuation = stock.reduce((s, r) => s + r.valuation_fils, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">{tr('inventory', lang)}</h1>
          {canSeeCosts && (
          <div className="text-xs text-slate-500 mt-0.5">
            {t(lang, 'Total Stock Valuation:', 'إجمالي قيمة المخزون:')}{' '}
            <span className="font-extrabold text-slate-900 tabular-nums">{formatKwd(totalValuation)}</span>
          </div>
          )}
        </div>
        <div className="inline-flex flex-wrap p-1 rounded-xl bg-white ring-1 ring-slate-200/80 shadow-2xs gap-0.5">
          {[
            ['stock', t(lang, 'Stock Levels', 'مستويات المخزون')],
            ['movements', t(lang, 'Ledger', 'حركة المخزون')],
            ['adjust', t(lang, 'Adjust', 'تعديل')],
            ['count', t(lang, 'Stock Count', 'جرد المخزون')],
            ['transfer', t(lang, 'Transfer', 'تحويل بين الفروع')],
          ]
            // Cashiers only look at stock: changing it is for admin, manager and storekeeper (the API refuses too)
            .filter(([k]) => canSeeCosts || k === 'stock' || k === 'movements')
            .map(([k, label]) => (
            <button
              key={k}
              onClick={() => {
                setTab(k as typeof tab);
                setMsg('');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                tab === k ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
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
          <FitmentFilterBar lang={lang} taxonomy={taxonomy} value={fitFilter} onChange={setFitFilter} showGrade />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
              {t(lang, 'Show Low Stock Only', 'عرض الأصناف المنخفضة فقط')}
            </label>
            <ExportCsvButton
              lang={lang}
              path={() => {
                // Same filters as the stock list; the file also has one quantity column per branch
                const qs = fitmentParams(new URLSearchParams({ lang }), fitFilter);
                if (branchId) qs.set('branch_id', String(branchId));
                if (lowOnly) qs.set('low_only', 'true');
                return `/api/export/stock.csv?${qs}`;
              }}
            />
          </div>
          <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-500 font-semibold">
                  <th className="py-2.5 px-3 text-start">{t(lang, 'SKU / OEM #', 'الرمز / الوكالة')}</th>
                  <th className="py-2.5 px-3 text-start">{t(lang, 'Part & System', 'القطعة والقسم')}</th>
                  <th className="py-2.5 px-3 text-start">{t(lang, 'Fitment / Bin', 'التوافق / الرف')}</th>
                  <th className="py-2.5 px-3 text-end">{t(lang, 'On Hand', 'المتوفر')}</th>
                  <th className="py-2.5 px-3 text-end">{t(lang, 'Threshold', 'حد التنبيه')}</th>
                  {canSeeCosts && <th className="py-2.5 px-3 text-end">{t(lang, 'Avg Cost', 'متوسط التكلفة')}</th>}
                  {canSeeCosts && <th className="py-2.5 px-3 text-end">{t(lang, 'Valuation', 'القيمة')}</th>}
                </tr>
              </thead>
              <tbody className="divide-y">
                {stock.length === 0 ? (
                  <tr>
                    <td colSpan={canSeeCosts ? 7 : 5} className="py-10 text-center text-slate-400">
                      {t(lang, 'No matching parts in stock.', 'لا توجد قطع مطابقة في المخزون.')}
                    </td>
                  </tr>
                ) : (
                  stock.map((r) => (
                    <tr key={r.item_id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono">
                        <div className="font-semibold text-slate-900">{r.sku}</div>
                        {r.oem_number && <div className="text-[10px] text-blue-700">{r.oem_number}</div>}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900">{lang === 'ar' ? r.name_ar : r.name_en}</div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          {r.part_system_name_en && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                              {lang === 'ar' ? r.part_system_name_ar : r.part_system_name_en}
                            </span>
                          )}
                          <span className="text-slate-400">{r.brand} {r.variant}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex flex-wrap items-center gap-1 max-w-xs">
                          {r.shelf_location && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 font-mono text-[10px] font-bold">
                              {r.shelf_location}
                            </span>
                          )}
                          {r.is_universal ? (
                            <span className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 text-[10px] font-semibold">
                              {t(lang, 'Universal', 'عام')}
                            </span>
                          ) : (
                            r.fitments.slice(0, 2).map((f, idx) => (
                              <span key={f.id ?? idx} className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold">
                                {formatFitmentBadge(f, lang)}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-end">
                        <span className={`px-2 py-0.5 rounded-full font-bold ${r.is_low_stock ? 'bg-red-100 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
                          {r.qty} {trUnit(r.unit, lang)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-end text-slate-500">{r.low_stock_threshold}</td>
                      {canSeeCosts && <td className="py-2.5 px-3 text-end font-mono">{formatKwd(r.cost_fils)}</td>}
                      {canSeeCosts && <td className="py-2.5 px-3 text-end font-mono font-semibold">{formatKwd(r.valuation_fils)}</td>}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'movements' && (
        <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-500 font-semibold">
                <th className="py-2.5 px-3 text-start">{t(lang, 'Date', 'التاريخ')}</th>
                <th className="py-2.5 px-3 text-start">{tr('branch', lang)}</th>
                <th className="py-2.5 px-3 text-start">{t(lang, 'Item', 'الصنف')}</th>
                <th className="py-2.5 px-3 text-start">{t(lang, 'Type', 'النوع')}</th>
                <th className="py-2.5 px-3 text-end">{t(lang, 'Change', 'التغيير')}</th>
                <th className="py-2.5 px-3 text-end">{t(lang, 'After', 'بعد الحركة')}</th>
                <th className="py-2.5 px-3 text-start">{t(lang, 'Notes', 'ملاحظات')}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="py-2 px-3 text-slate-500">{new Date(m.created_at).toLocaleString()}</td>
                  <td className="py-2 px-3">{m.branch_name_en}</td>
                  <td className="py-2 px-3"><span className="font-mono">{m.sku}</span> · {m.item_name_en}</td>
                  <td className="py-2 px-3 uppercase text-[10px] font-bold">{trMovement(m.movement_type, lang)}</td>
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
        <form onSubmit={submitAdjust} className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs p-6 max-w-lg space-y-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900"><Sliders className="w-4 h-4" /> {t(lang, 'Manual Stock Adjustment', 'تعديل المخزون يدوياً')}</div>
          <select required value={adjItemId} onChange={(e) => setAdjItemId(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border">
            <option value="">{t(lang, 'Select Part...', 'اختر القطعة...')}</option>
            {stock.map((s) => <option key={s.item_id} value={s.item_id}>{s.sku} — {lang === 'ar' ? s.name_ar : s.name_en} ({t(lang, 'Qty:', 'الكمية:')} {s.qty})</option>)}
          </select>
          <input required type="number" step="0.5" placeholder={t(lang, 'Quantity Change (e.g. -2 for damaged, +5 for found)', 'تغيير الكمية (مثال: -2 تالف، +5 زيادة)')} value={adjDelta} onChange={(e) => setAdjDelta(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
          <input placeholder={t(lang, 'Reason / Notes (e.g. Damaged filter)', 'السبب / الملاحظات')} value={adjNotes} onChange={(e) => setAdjNotes(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
          <button type="submit" disabled={!branchId} className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold disabled:opacity-40">
            {branchId ? t(lang, 'Apply Adjustment', 'تطبيق التعديل') : t(lang, 'Select a Branch First', 'اختر فرعاً أولاً')}
          </button>
        </form>
      )}

      {tab === 'count' && (
        <div className="space-y-3 text-xs">
        {/* Same roles as the stock count API: admin, manager, storekeeper */}
        {canSeeCosts && <StockImportPanel lang={lang} branchId={branchId} branches={branches} onPosted={() => load()} />}
        <form onSubmit={submitCount} className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs p-6 space-y-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900"><ClipboardCheck className="w-4 h-4" /> {t(lang, 'Physical Stock Count & Reconciliation', 'الجرد الفعلي وتسوية المخزون')}</div>
          <div className="divide-y max-h-80 overflow-y-auto">
            {stock.map((s) => (
              <div key={s.item_id} className="py-2 flex items-center justify-between gap-3">
                <div>
                  <span className="font-mono font-semibold">{s.sku}</span> — {lang === 'ar' ? s.name_ar : s.name_en}
                  <span className="text-slate-400 ms-2">({t(lang, 'System:', 'النظام:')} {s.qty})</span>
                </div>
                <input
                  type="number"
                  step="0.5"
                  placeholder={t(lang, 'Counted', 'المعدود')}
                  value={counts[s.item_id] ?? ''}
                  onChange={(e) => setCounts((p) => ({ ...p, [s.item_id]: e.target.value }))}
                  className="w-28 px-2.5 py-1.5 rounded border text-end"
                />
              </div>
            ))}
          </div>
          <input placeholder={t(lang, 'Count Notes...', 'ملاحظات الجرد...')} value={countNotes} onChange={(e) => setCountNotes(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
          <button type="submit" disabled={!branchId} className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold disabled:opacity-40">
            {branchId ? t(lang, 'Post Stock Count', 'ترحيل الجرد') : t(lang, 'Select a Branch First', 'اختر فرعاً أولاً')}
          </button>
        </form>
        </div>
      )}

      {tab === 'transfer' && (
        <form onSubmit={submitTransfer} className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs p-6 max-w-lg space-y-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900"><ArrowLeftRight className="w-4 h-4" /> {t(lang, 'Multi-Branch Stock Transfer', 'تحويل المخزون بين الفروع')}</div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">{t(lang, 'From Branch', 'من فرع')}</label>
              <select value={fromBranch} onChange={(e) => setFromBranch(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border">
                {branches.map((b) => <option key={b.id} value={b.id}>{lang === 'ar' ? b.name_ar : b.name_en}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">{t(lang, 'To Branch', 'إلى فرع')}</label>
              <select value={toBranch} onChange={(e) => setToBranch(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border">
                {branches.map((b) => <option key={b.id} value={b.id}>{lang === 'ar' ? b.name_ar : b.name_en}</option>)}
              </select>
            </div>
          </div>
          <select required value={trItemId} onChange={(e) => setTrItemId(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border">
            <option value="">{t(lang, 'Select Part...', 'اختر القطعة...')}</option>
            {stock.map((s) => <option key={s.item_id} value={s.item_id}>{s.sku} — {lang === 'ar' ? s.name_ar : s.name_en}</option>)}
          </select>
          <input required type="number" min="0.5" step="0.5" value={trQty} onChange={(e) => setTrQty(e.target.value)} className="w-full px-3 py-2 rounded-lg border" placeholder={t(lang, 'Quantity', 'الكمية')} />
          <input placeholder={t(lang, 'Transfer Notes', 'ملاحظات التحويل')} value={trNotes} onChange={(e) => setTrNotes(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
          <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">{t(lang, 'Transfer Stock', 'تحويل المخزون')}</button>
        </form>
      )}
    </div>
  );
}
