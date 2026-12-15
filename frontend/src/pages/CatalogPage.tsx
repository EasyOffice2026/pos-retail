import { FormEvent, useEffect, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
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
  const [search, setSearch] = useState('');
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
  const allServices = items.filter((i) => i.item_type === 'service');
  const lowCount = allParts.filter((i) => i.is_low_stock).length;
  const shown = items.filter((i) => {
    if (tab !== 'all' && i.item_type !== tab) return false;
    if (search.trim()) {
      const n = search.trim().toLowerCase();
      return (
        i.sku.toLowerCase().includes(n) ||
        (i.barcode ?? '').toLowerCase().includes(n) ||
        i.name_en.toLowerCase().includes(n) ||
        i.name_ar.toLowerCase().includes(n) ||
        i.brand.toLowerCase().includes(n) ||
        i.variant.toLowerCase().includes(n)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">{tr('catalog', lang)}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {t(lang, 'Manage spare parts, barcodes, pricing, and bundled garage services', 'إدارة قطع الغيار والباركود والأسعار وباقات خدمات الورشة')}
          </p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold shadow-md shadow-blue-600/20 hover:brightness-105 transition"
        >
          <Plus className="w-4 h-4" />
          {t(lang, 'Add Part / Service', 'إضافة قطعة / خدمة')}
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">{t(lang, 'Total Catalog', 'إجمالي الأصناف')}</div>
          <div className="text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums">{items.length}</div>
        </div>
        <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">{tr('parts', lang)}</div>
          <div className="text-lg font-extrabold text-blue-700 mt-0.5 tabular-nums">{allParts.length}</div>
        </div>
        <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">{tr('services', lang)}</div>
          <div className="text-lg font-extrabold text-emerald-700 mt-0.5 tabular-nums">{allServices.length}</div>
        </div>
        <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">{tr('lowStock', lang)}</div>
          <div className={`text-lg font-extrabold mt-0.5 tabular-nums ${lowCount > 0 ? 'text-red-600' : 'text-slate-900'}`}>{lowCount}</div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-white ring-1 ring-slate-200/80 shadow-2xs">
          {(['all', 'part', 'service'] as const).map((tp) => (
            <button
              key={tp}
              onClick={() => setTab(tp)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                tab === tp ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tp === 'all' ? tr('all', lang) : tp === 'part' ? tr('parts', lang) : tr('services', lang)}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(lang, 'Search SKU, barcode, name, brand...', 'ابحث بالرمز أو الباركود أو الاسم أو العلامة...')}
            className="w-full ps-10 pe-3 py-2 rounded-xl ring-1 ring-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-500 font-semibold">
              <th className="py-3 px-4 text-start">{t(lang, 'SKU / Barcode', 'الرمز / الباركود')}</th>
              <th className="py-3 px-4 text-start">{t(lang, 'Name', 'الاسم')}</th>
              <th className="py-3 px-4 text-start">{t(lang, 'Type', 'النوع')}</th>
              <th className="py-3 px-4 text-start">{t(lang, 'Brand / Variant', 'العلامة / الفئة')}</th>
              <th className="py-3 px-4 text-end">{t(lang, 'Cost', 'التكلفة')}</th>
              <th className="py-3 px-4 text-end">{t(lang, 'Price', 'السعر')}</th>
              <th className="py-3 px-4 text-end">{t(lang, 'Stock / Bundle', 'المخزون / الباقة')}</th>
              <th className="py-3 px-4 text-end">{t(lang, 'Action', 'إجراء')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map((it) => (
              <tr key={it.id} className="hover:bg-slate-50/70 transition">
                <td className="py-3 px-4 font-mono">
                  <div className="font-bold text-slate-900">{it.sku}</div>
                  {it.barcode && <div className="text-[11px] text-slate-400">{it.barcode}</div>}
                </td>
                <td className="py-3 px-4">
                  <div className="font-semibold text-slate-900">{lang === 'ar' ? it.name_ar : it.name_en}</div>
                  <div className="text-slate-400 text-[11px]">{lang === 'ar' ? it.name_en : it.name_ar}</div>
                </td>
                <td className="py-3 px-4">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      it.item_type === 'service'
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
                        : 'bg-blue-50 text-blue-700 ring-1 ring-blue-200/70'
                    }`}
                  >
                    {trItemType(it.item_type, lang)}
                  </span>
                </td>
                <td className="py-3 px-4 text-slate-600">
                  {it.brand} {it.variant ? `· ${it.variant}` : ''}
                </td>
                <td className="py-3 px-4 text-end font-mono tabular-nums text-slate-600">{formatKwd(it.cost_fils)}</td>
                <td className="py-3 px-4 text-end font-mono font-extrabold text-slate-900 tabular-nums">{formatKwd(it.price_fils)}</td>
                <td className="py-3 px-4 text-end tabular-nums">
                  {it.item_type === 'part' ? (
                    <span className={`font-bold ${it.is_low_stock ? 'text-red-600' : 'text-slate-800'}`}>
                      {it.stock_qty ?? 0} {trUnit(it.unit, lang)}
                    </span>
                  ) : it.bundle_parts.length > 0 ? (
                    <span className="text-violet-700 font-semibold">{t(lang, `${it.bundle_parts.length} bundled parts`, `${it.bundle_parts.length} قطع مدمجة`)}</span>
                  ) : (
                    <span className="text-slate-400">{t(lang, 'Labor', 'أجرة عمل')}</span>
                  )}
                </td>
                <td className="py-3 px-4 text-end">
                  <button onClick={() => openEdit(it)} className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-700 transition">
                    {t(lang, 'Edit', 'تعديل')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSave} className="bg-white rounded-2xl shadow-2xl ring-1 ring-slate-200 w-full max-w-xl p-6 space-y-3 my-8">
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
