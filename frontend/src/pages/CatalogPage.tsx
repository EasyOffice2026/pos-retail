import { FormEvent, useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { api, formatKwd, kwdToFils } from '../lib/api';
import { t, tr, trItemType, trUnit } from '../lib/i18n';
import { CatalogItem, Category, Lang } from '../types';

interface Props {
  lang: Lang;
  branchId: number | null;
}

export function CatalogPage({ lang, branchId }: Props) {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tab, setTab] = useState<'all' | 'part' | 'service'>('all');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<CatalogItem | null>(null);

  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [itemType, setItemType] = useState<'part' | 'service'>('part');
  const [catId, setCatId] = useState<number | ''>('');
  const [brand, setBrand] = useState('');
  const [variant, setVariant] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [costKwd, setCostKwd] = useState('');
  const [priceKwd, setPriceKwd] = useState('');
  const [threshold, setThreshold] = useState('5');
  const [bundleParts, setBundleParts] = useState<Array<{ part_item_id: number; qty: number }>>([]);
  const [err, setErr] = useState('');

  async function load() {
    const bq = branchId ? `?branch_id=${branchId}` : '';
    const [it, cats] = await Promise.all([
      api<CatalogItem[]>(`/api/catalog/items${bq}`),
      api<Category[]>('/api/catalog/categories'),
    ]);
    setItems(it);
    setCategories(cats);
  }

  useEffect(() => {
    load().catch(() => {});
  }, [branchId]);

  function openNew() {
    setEditing(null);
    setSku('');
    setBarcode('');
    setNameEn('');
    setNameAr('');
    setItemType('part');
    setCatId('');
    setBrand('');
    setVariant('');
    setUnit('pcs');
    setCostKwd('');
    setPriceKwd('');
    setThreshold('5');
    setBundleParts([]);
    setErr('');
    setShowModal(true);
  }

  function openEdit(it: CatalogItem) {
    setEditing(it);
    setSku(it.sku);
    setBarcode(it.barcode ?? '');
    setNameEn(it.name_en);
    setNameAr(it.name_ar);
    setItemType(it.item_type);
    setCatId(it.category_id ?? '');
    setBrand(it.brand);
    setVariant(it.variant);
    setUnit(it.unit);
    setCostKwd((it.cost_fils / 1000).toFixed(3));
    setPriceKwd((it.price_fils / 1000).toFixed(3));
    setThreshold(String(it.low_stock_threshold));
    setBundleParts(it.bundle_parts.map((b) => ({ part_item_id: b.part_item_id, qty: b.qty })));
    setErr('');
    setShowModal(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setErr('');
    const payload = {
      sku,
      barcode: barcode || null,
      name_en: nameEn,
      name_ar: nameAr || nameEn,
      item_type: itemType,
      category_id: catId || null,
      brand,
      variant,
      unit,
      cost_fils: kwdToFils(costKwd),
      price_fils: kwdToFils(priceKwd),
      low_stock_threshold: parseFloat(threshold) || 0,
      bundle_parts: itemType === 'service' ? bundleParts : [],
    };
    try {
      if (editing) {
        await api(`/api/catalog/items/${editing.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
      } else {
        await api('/api/catalog/items', { method: 'POST', body: JSON.stringify(payload) });
      }
      setShowModal(false);
      await load();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Save failed');
    }
  }

  const allParts = items.filter((i) => i.item_type === 'part');
  const shown = items.filter((i) => tab === 'all' || i.item_type === tab);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold text-slate-900">{tr('catalog', lang)}</h1>
          <div className="flex gap-1 ms-3">
            {(['all', 'part', 'service'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                  tab === t ? 'bg-slate-900 text-white' : 'bg-white border text-slate-600'
                }`}
              >
                {t === 'all' ? tr('all', lang) : t === 'part' ? tr('parts', lang) : tr('services', lang)}
              </button>
            ))}
          </div>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" />
          {t(lang, 'Add Part / Service', 'إضافة قطعة / خدمة')}
        </button>
      </div>

      <div className="bg-white rounded-xl border overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-slate-50 border-b text-slate-600">
              <th className="py-2.5 px-3 text-start">{t(lang, 'SKU / Barcode', 'الرمز / الباركود')}</th>
              <th className="py-2.5 px-3 text-start">{t(lang, 'Name', 'الاسم')}</th>
              <th className="py-2.5 px-3 text-start">{t(lang, 'Type', 'النوع')}</th>
              <th className="py-2.5 px-3 text-start">{t(lang, 'Brand / Variant', 'العلامة / الفئة')}</th>
              <th className="py-2.5 px-3 text-end">{t(lang, 'Cost', 'التكلفة')}</th>
              <th className="py-2.5 px-3 text-end">{t(lang, 'Price', 'السعر')}</th>
              <th className="py-2.5 px-3 text-end">{t(lang, 'Stock / Bundle', 'المخزون / الباقة')}</th>
              <th className="py-2.5 px-3 text-end">{t(lang, 'Action', 'إجراء')}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {shown.map((it) => (
              <tr key={it.id} className="hover:bg-slate-50">
                <td className="py-2.5 px-3 font-mono">
                  <div className="font-semibold text-slate-900">{it.sku}</div>
                  {it.barcode && <div className="text-[11px] text-slate-400">{it.barcode}</div>}
                </td>
                <td className="py-2.5 px-3">
                  <div className="font-semibold text-slate-900">{lang === 'ar' ? it.name_ar : it.name_en}</div>
                  <div className="text-slate-500">{lang === 'ar' ? it.name_en : it.name_ar}</div>
                </td>
                <td className="py-2.5 px-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      it.item_type === 'service' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    {trItemType(it.item_type, lang)}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-slate-600">
                  {it.brand} {it.variant ? `· ${it.variant}` : ''}
                </td>
                <td className="py-2.5 px-3 text-end font-mono">{formatKwd(it.cost_fils)}</td>
                <td className="py-2.5 px-3 text-end font-mono font-bold">{formatKwd(it.price_fils)}</td>
                <td className="py-2.5 px-3 text-end">
                  {it.item_type === 'part' ? (
                    <span className={`font-semibold ${it.is_low_stock ? 'text-red-600' : 'text-slate-800'}`}>
                      {it.stock_qty ?? 0} {trUnit(it.unit, lang)}
                    </span>
                  ) : it.bundle_parts.length > 0 ? (
                    <span className="text-purple-700 font-medium">{t(lang, `${it.bundle_parts.length} bundled parts`, `${it.bundle_parts.length} قطع مدمجة`)}</span>
                  ) : (
                    <span className="text-slate-400">{t(lang, 'Labor', 'أجرة عمل')}</span>
                  )}
                </td>
                <td className="py-2.5 px-3 text-end">
                  <button onClick={() => openEdit(it)} className="px-2.5 py-1 rounded border hover:bg-slate-100 font-medium">
                    {t(lang, 'Edit', 'تعديل')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSave} className="bg-white rounded-xl shadow-xl w-full max-w-xl p-5 space-y-3 my-8">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">{editing ? t(lang, 'Edit Item', 'تعديل الصنف') : t(lang, 'New Part or Service', 'صنف أو خدمة جديدة')}</h3>
              <button type="button" onClick={() => setShowModal(false)}><X className="w-5 h-5" /></button>
            </div>
            {err && <div className="p-2.5 rounded bg-red-50 text-red-700 text-xs">{err}</div>}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">{t(lang, 'Type', 'النوع')}</label>
                <select value={itemType} onChange={(e) => setItemType(e.target.value as 'part' | 'service')} className="w-full px-3 py-2 rounded-lg border">
                  <option value="part">{t(lang, 'Spare Part / Retail Item', 'قطعة غيار / صنف بيع')}</option>
                  <option value="service">{t(lang, 'Garage Service / Labor Package', 'خدمة ورشة / باقة صيانة')}</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">{t(lang, 'Category', 'التصنيف')}</label>
                <select value={catId} onChange={(e) => setCatId(e.target.value ? Number(e.target.value) : '')} className="w-full px-3 py-2 rounded-lg border">
                  <option value="">—</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{lang === 'ar' ? c.name_ar : c.name_en}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">{t(lang, 'SKU *', 'الرمز (SKU) *')}</label>
                <input required value={sku} onChange={(e) => setSku(e.target.value)} className="w-full px-3 py-2 rounded-lg border font-mono" />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t(lang, 'Barcode', 'الباركود')}</label>
                <input value={barcode} onChange={(e) => setBarcode(e.target.value)} className="w-full px-3 py-2 rounded-lg border font-mono" />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t(lang, 'Name (English) *', 'الاسم (إنجليزي) *')}</label>
                <input required value={nameEn} onChange={(e) => setNameEn(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t(lang, 'Name (Arabic)', 'الاسم (عربي)')}</label>
                <input value={nameAr} onChange={(e) => setNameAr(e.target.value)} className="w-full px-3 py-2 rounded-lg border" dir="rtl" />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t(lang, 'Brand', 'العلامة التجارية')}</label>
                <input value={brand} onChange={(e) => setBrand(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t(lang, 'Variant / Fitment', 'الفئة / التوافق')}</label>
                <input value={variant} onChange={(e) => setVariant(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t(lang, 'Cost (KWD)', 'التكلفة (د.ك)')}</label>
                <input type="number" step="0.001" value={costKwd} onChange={(e) => setCostKwd(e.target.value)} className="w-full px-3 py-2 rounded-lg border font-mono" />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t(lang, 'Selling Price (KWD) *', 'سعر البيع (د.ك) *')}</label>
                <input required type="number" step="0.001" value={priceKwd} onChange={(e) => setPriceKwd(e.target.value)} className="w-full px-3 py-2 rounded-lg border font-mono" />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t(lang, 'Unit', 'الوحدة')}</label>
                <select value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full px-3 py-2 rounded-lg border">
                  <option value="pcs">{trUnit('pcs', lang)}</option>
                  <option value="set">{trUnit('set', lang)}</option>
                  <option value="ltr">{trUnit('ltr', lang)}</option>
                  <option value="job">{trUnit('job', lang)}</option>
                  <option value="hr">{trUnit('hr', lang)}</option>
                </select>
              </div>
              {itemType === 'part' && (
                <div>
                  <label className="block font-semibold mb-1">{t(lang, 'Low Stock Alert Threshold', 'حد تنبيه انخفاض المخزون')}</label>
                  <input type="number" step="1" value={threshold} onChange={(e) => setThreshold(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
                </div>
              )}
            </div>

            {itemType === 'service' && (
              <div className="border-t pt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">{t(lang, 'Bundled Parts (auto-deducted from stock on sale)', 'القطع المدمجة (تُخصم تلقائياً من المخزون عند البيع)')}</span>
                  <button
                    type="button"
                    onClick={() => allParts[0] && setBundleParts((p) => [...p, { part_item_id: allParts[0].id, qty: 1 }])}
                    className="text-blue-600 font-semibold hover:underline"
                  >
                    {t(lang, '+ Add Part', '+ إضافة قطعة')}
                  </button>
                </div>
                {bundleParts.map((bp, i) => (
                  <div key={i} className="flex gap-2 items-center">
                    <select
                      value={bp.part_item_id}
                      onChange={(e) =>
                        setBundleParts((p) => p.map((x, idx) => (idx === i ? { ...x, part_item_id: Number(e.target.value) } : x)))
                      }
                      className="flex-1 px-2 py-1.5 rounded border"
                    >
                      {allParts.map((pt) => (
                        <option key={pt.id} value={pt.id}>{pt.sku} — {lang === 'ar' ? pt.name_ar : pt.name_en}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="any"
                      min="0.1"
                      value={bp.qty}
                      onChange={(e) =>
                        setBundleParts((p) => p.map((x, idx) => (idx === i ? { ...x, qty: Number(e.target.value) } : x)))
                      }
                      className="w-20 px-2 py-1.5 rounded border text-end"
                    />
                    <button type="button" onClick={() => setBundleParts((p) => p.filter((_, idx) => idx !== i))} className="text-red-500">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-lg border text-xs font-semibold">{tr('cancel', lang)}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">{tr('save', lang)}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
