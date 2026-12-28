import { FormEvent, useEffect, useState } from 'react';
import { Car, FileUp, Layers, MapPin, Plus, Search, Settings2, Sparkles, X } from 'lucide-react';
import { api, formatKwd, kwdToFils } from '../lib/api';
import { t, tr, trItemType, trUnit } from '../lib/i18n';
import { BodyType, CatalogItem, Category, ItemFitment, Lang, TaxonomyData } from '../types';
import { CarStructureExplorer } from '../components/CarStructureExplorer';
import { SparePartsBoard } from '../components/SparePartsBoard';
import { PartIllustration } from '../components/PartIllustration';
import {
  SparePartCategoryKey,
  classifySparePartType,
  detectPartVisualKind,
} from '../lib/sparePartType';
import { ModelBodyTypeList } from '../components/ModelBodyTypeList';
import { ExportCsvButton } from '../components/ExportCsvButton';
import { PartsImportPanel } from '../components/PartsImportPanel';
import { MovePartsZonePanel } from '../components/MovePartsZonePanel';
import { BODY_TYPES } from '../components/carExplorer/bodyType';
import {
  EMPTY_FITMENT_FILTER,
  FitmentFilterBar,
  FitmentFilterState,
  formatFitmentBadge,
  matchesFitmentFilter,
  trPartGrade,
} from '../components/FitmentFilterBar';

interface Props {
  lang: Lang;
  branchId: number | null;
  /** false for cashiers: the API sends no cost, so the cost column and field are hidden */
  canSeeCosts: boolean;
}

export function CatalogPage({ lang, branchId, canSeeCosts }: Props) {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [taxonomy, setTaxonomy] = useState<TaxonomyData | null>(null);
  const [fitFilter, setFitFilter] = useState<FitmentFilterState>(EMPTY_FITMENT_FILTER);
  const [partType, setPartType] = useState<SparePartCategoryKey | null>(null);
  const [showSpareBoard, setShowSpareBoard] = useState(true);
  const [showCarStructure, setShowCarStructure] = useState(false);
  const [tab, setTab] = useState<'all' | 'part' | 'service'>('all');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showMoveZone, setShowMoveZone] = useState(false);
  const [editing, setEditing] = useState<CatalogItem | null>(null);

  // Item form state
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [itemType, setItemType] = useState<'part' | 'service'>('part');
  const [catId, setCatId] = useState<number | ''>('');
  const [partSystemId, setPartSystemId] = useState<number | ''>('');
  const [partSubsystemId, setPartSubsystemId] = useState<number | ''>('');
  const [brand, setBrand] = useState('');
  const [variant, setVariant] = useState('');
  const [oemNumber, setOemNumber] = useState('');
  const [partGrade, setPartGrade] = useState('oem');
  const [shelfLocation, setShelfLocation] = useState('');
  const [isUniversal, setIsUniversal] = useState(false);
  const [unit, setUnit] = useState('pcs');
  const [costKwd, setCostKwd] = useState('');
  const [priceKwd, setPriceKwd] = useState('');
  const [threshold, setThreshold] = useState('5');
  const [bundleParts, setBundleParts] = useState<Array<{ part_item_id: number; qty: number }>>([]);
  const [fitments, setFitments] = useState<ItemFitment[]>([]);
  const [err, setErr] = useState('');

  // Taxonomy manager modal
  const [showTaxModal, setShowTaxModal] = useState(false);
  const [taxTab, setTaxTab] = useState<'make' | 'model' | 'system' | 'origin'>('make');
  const [taxOriginId, setTaxOriginId] = useState<number | ''>('');
  const [taxMakeId, setTaxMakeId] = useState<number | ''>('');
  const [taxBodyType, setTaxBodyType] = useState<BodyType | ''>('');
  const [taxCode, setTaxCode] = useState('');
  const [taxEn, setTaxEn] = useState('');
  const [taxAr, setTaxAr] = useState('');
  const [taxMsg, setTaxMsg] = useState('');

  async function load() {
    const bq = branchId ? `?branch_id=${branchId}` : '';
    const [it, cats, tax] = await Promise.all([
      api<CatalogItem[]>(`/api/catalog/items${bq}`),
      api<Category[]>('/api/catalog/categories'),
      api<TaxonomyData>('/api/catalog/taxonomy'),
    ]);
    setItems(it);
    setCategories(cats);
    setTaxonomy(tax);
    if (!taxOriginId && tax.origins[0]) setTaxOriginId(tax.origins[0].id);
    if (!taxMakeId && tax.makes[0]) setTaxMakeId(tax.makes[0].id);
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
    setPartSystemId('');
    setPartSubsystemId('');
    setBrand('');
    setVariant('');
    setOemNumber('');
    setPartGrade('oem');
    setShelfLocation('');
    setIsUniversal(false);
    setUnit('pcs');
    setCostKwd('');
    setPriceKwd('');
    setThreshold('5');
    setBundleParts([]);
    setFitments([]);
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
    setPartSystemId(it.part_system_id ?? '');
    setPartSubsystemId(it.part_subsystem_id ?? '');
    setBrand(it.brand);
    setVariant(it.variant);
    setOemNumber(it.oem_number ?? '');
    setPartGrade(it.part_grade || 'oem');
    setShelfLocation(it.shelf_location ?? '');
    setIsUniversal(Boolean(it.is_universal));
    setUnit(it.unit);
    setCostKwd(it.cost_fils != null ? (it.cost_fils / 1000).toFixed(3) : '');
    setPriceKwd((it.price_fils / 1000).toFixed(3));
    setThreshold(String(it.low_stock_threshold));
    setBundleParts(it.bundle_parts.map((b) => ({ part_item_id: b.part_item_id, qty: b.qty })));
    setFitments(
      (it.fitments ?? []).map((f) => ({
        origin_id: f.origin_id,
        make_id: f.make_id,
        model_id: f.model_id,
        year_from: f.year_from,
        year_to: f.year_to,
        notes: f.notes ?? '',
      }))
    );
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
      part_system_id: itemType === 'part' ? (partSystemId || null) : null,
      part_subsystem_id: itemType === 'part' ? (partSubsystemId || null) : null,
      brand,
      variant,
      oem_number: itemType === 'part' ? oemNumber : '',
      part_grade: itemType === 'part' ? partGrade : 'oem',
      shelf_location: itemType === 'part' ? shelfLocation : '',
      is_universal: itemType === 'part' ? isUniversal : false,
      unit,
      cost_fils: kwdToFils(costKwd),
      price_fils: kwdToFils(priceKwd),
      low_stock_threshold: parseFloat(threshold) || 0,
      bundle_parts: itemType === 'service' ? bundleParts : [],
      fitments: itemType === 'part' && !isUniversal ? fitments : [],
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
      setErr(ex instanceof Error ? ex.message : t(lang, 'Save failed', 'فشل الحفظ'));
    }
  }

  async function saveTaxonomyEntry(e: FormEvent) {
    e.preventDefault();
    setTaxMsg('');
    try {
      if (taxTab === 'origin') {
        await api('/api/catalog/taxonomy/origins', {
          method: 'POST',
          body: JSON.stringify({ code: taxCode, name_en: taxEn, name_ar: taxAr || taxEn }),
        });
      } else if (taxTab === 'make') {
        await api('/api/catalog/taxonomy/makes', {
          method: 'POST',
          body: JSON.stringify({ origin_id: Number(taxOriginId), name_en: taxEn, name_ar: taxAr || taxEn }),
        });
      } else if (taxTab === 'model') {
        await api('/api/catalog/taxonomy/models', {
          method: 'POST',
          body: JSON.stringify({
            make_id: Number(taxMakeId),
            name_en: taxEn,
            name_ar: taxAr || taxEn,
            body_type: taxBodyType || null,
          }),
        });
      } else {
        await api('/api/catalog/taxonomy/part-systems', {
          method: 'POST',
          body: JSON.stringify({ code: taxCode || taxEn, name_en: taxEn, name_ar: taxAr || taxEn }),
        });
      }
      setTaxCode('');
      setTaxEn('');
      setTaxAr('');
      setTaxBodyType('');
      setTaxMsg(t(lang, 'Added to master taxonomy', 'تمت الإضافة إلى قائمة التصنيف بنجاح'));
      await load();
    } catch (ex) {
      setTaxMsg(ex instanceof Error ? ex.message : t(lang, 'Failed to add', 'فشلت الإضافة'));
    }
  }

  const allParts = items.filter((i) => i.item_type === 'part');
  const allServices = items.filter((i) => i.item_type === 'service');
  const lowCount = allParts.filter((i) => i.is_low_stock).length;
  const matchesSearch = (i: CatalogItem) => {
    if (!search.trim()) return true;
    const n = search.trim().toLowerCase();
    return (
      i.sku.toLowerCase().includes(n) ||
      (i.barcode ?? '').toLowerCase().includes(n) ||
      (i.oem_number ?? '').toLowerCase().includes(n) ||
      (i.shelf_location ?? '').toLowerCase().includes(n) ||
      i.name_en.toLowerCase().includes(n) ||
      i.name_ar.toLowerCase().includes(n) ||
      i.brand.toLowerCase().includes(n) ||
      i.variant.toLowerCase().includes(n)
    );
  };

  const boardItems = items.filter(matchesSearch);

  const shown = items.filter((i) => {
    if (tab !== 'all' && i.item_type !== tab) return false;
    if (tab !== 'service' && partType && (i.item_type !== 'part' || classifySparePartType(i) !== partType)) return false;
    if (tab !== 'service' && !matchesFitmentFilter(i, fitFilter, taxonomy)) return false;
    return matchesSearch(i);
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">{tr('catalog', lang)}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {t(
              lang,
              'Manage spare parts, vehicle fitments, OEM numbers, shelf bins, and garage services',
              'إدارة قطع الغيار وتوافق السيارات وأرقام الوكالة ومواقع الأرفف وباقات خدمات الورشة'
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ExportCsvButton
            lang={lang}
            path={() => {
              const qs = new URLSearchParams({ lang });
              if (branchId) qs.set('branch_id', String(branchId));
              return `/api/export/parts.csv?${qs}`;
            }}
            // Exactly the rows on screen (tab, search, car / system filter and the Spare Parts board type);
            // the server builds the file and still leaves out costs for a cashier
            body={() => ({ ids: shown.map((i) => i.id) })}
          />
          {/* Setup tools: the same roles that may add parts (admin, manager, storekeeper) */}
          {canSeeCosts && (
            <>
              <button
                type="button"
                data-open-import
                onClick={() => setShowImport(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition"
              >
                <FileUp className="w-4 h-4 text-emerald-600" />
                {t(lang, 'Import from Excel (CSV)', 'استيراد من Excel (CSV)')}
              </button>
              <button
                type="button"
                data-open-move-zone
                disabled={!taxonomy}
                onClick={() => setShowMoveZone(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition disabled:opacity-40"
              >
                <MapPin className="w-4 h-4 text-blue-600" />
                {t(lang, 'Move parts to a car area', 'نقل القطع إلى جزء من السيارة')}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowSpareBoard((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
              showSpareBoard || partType
                ? 'bg-blue-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            {t(lang, 'Spare Parts', 'قطع الغيار')}
          </button>
          <button
            type="button"
            onClick={() => setShowCarStructure((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
              showCarStructure || fitFilter.partSubsystemId
                ? 'bg-slate-900 text-white shadow-sm'
                : 'border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
            }`}
          >
            <Layers className="w-4 h-4" />
            {t(lang, 'Car Structure', 'هيكل السيارة')}
          </button>
          {/* Changing the catalogue is for admin, manager and storekeeper (the API refuses a cashier too) */}
          {canSeeCosts && (
          <button
            onClick={() => {
              setTaxMsg('');
              setShowTaxModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition"
          >
            <Settings2 className="w-4 h-4 text-blue-600" />
            {t(lang, 'Makes / Models / Systems', 'الشركات / الموديلات / الأقسام')}
          </button>
          )}
          {canSeeCosts && (
          <button
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold shadow-md shadow-blue-600/20 hover:brightness-105 transition"
          >
            <Plus className="w-4 h-4" />
            {t(lang, 'Add Part / Service', 'إضافة قطعة / خدمة')}
          </button>
          )}
        </div>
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

      {/* 3-Row Visual Spare Parts Layout */}
      {showSpareBoard && tab !== 'service' && (
        <SparePartsBoard
          lang={lang}
          taxonomy={taxonomy}
          items={boardItems}
          partType={partType}
          onChangePartType={setPartType}
          fitFilter={fitFilter}
          onChangeFilter={setFitFilter}
        />
      )}

      {/* Interactive Visual Car Structure Explorer */}
      {showCarStructure && (
        <CarStructureExplorer
          lang={lang}
          taxonomy={taxonomy}
          items={items}
          fitFilter={fitFilter}
          onChangeFilter={setFitFilter}
          onClose={() => setShowCarStructure(false)}
        />
      )}

      {/* Bidirectional Automotive Fitment Filter Bar */}
      <FitmentFilterBar lang={lang} taxonomy={taxonomy} value={fitFilter} onChange={setFitFilter} showGrade />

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
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(lang, 'Search SKU, OEM #, barcode, shelf, name...', 'ابحث بالرمز أو رقم الوكالة أو الباركود أو الرف...')}
            className="w-full ps-10 pe-3 py-2 rounded-xl ring-1 ring-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-500 font-semibold">
              <th className="py-3 px-4 text-start">{t(lang, 'SKU / OEM #', 'الرمز / رقم الوكالة')}</th>
              <th className="py-3 px-4 text-start">{t(lang, 'Name & System', 'الاسم والقسم')}</th>
              <th className="py-3 px-4 text-start">{t(lang, 'Vehicle Fitment', 'توافق السيارات')}</th>
              <th className="py-3 px-4 text-start">{t(lang, 'Grade / Bin', 'النوع / الرف')}</th>
              {canSeeCosts && <th className="py-3 px-4 text-end">{t(lang, 'Cost', 'التكلفة')}</th>}
              <th className="py-3 px-4 text-end">{t(lang, 'Price', 'السعر')}</th>
              <th className="py-3 px-4 text-end">{t(lang, 'Stock / Bundle', 'المخزون / الباقة')}</th>
              <th className="py-3 px-4 text-end">{t(lang, 'Action', 'إجراء')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.length === 0 ? (
              <tr>
                <td colSpan={canSeeCosts ? 8 : 7} className="py-12 text-center text-slate-400">
                  {t(lang, 'No matching parts or services found.', 'لا توجد قطع أو خدمات مطابقة للفلتر المحدد.')}
                </td>
              </tr>
            ) : (
              shown.map((it) => (
                <tr key={it.id} className="hover:bg-slate-50/70 transition">
                  <td className="py-3 px-4 font-mono">
                    <div className="font-bold text-slate-900">{it.sku}</div>
                    {it.oem_number && <div className="text-[11px] text-blue-700 font-semibold">OEM: {it.oem_number}</div>}
                    {it.barcode && <div className="text-[10px] text-slate-400">{it.barcode}</div>}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-start gap-2.5">
                      {it.item_type === 'part' && (
                        <PartIllustration kind={detectPartVisualKind(it)} size={34} className="shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900">{lang === 'ar' ? it.name_ar : it.name_en}</div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              it.item_type === 'service'
                                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
                                : 'bg-blue-50 text-blue-700 ring-1 ring-blue-200/70'
                            }`}
                          >
                            {trItemType(it.item_type, lang)}
                          </span>
                          {it.part_system_name_en && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">
                              {lang === 'ar' ? it.part_system_name_ar : it.part_system_name_en}
                            </span>
                          )}
                          {it.brand && <span className="text-[11px] text-slate-400">{it.brand}</span>}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    {it.item_type === 'service' ? (
                      <span className="text-slate-400">—</span>
                    ) : it.is_universal ? (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-teal-50 text-teal-700 ring-1 ring-teal-200/70">
                        {t(lang, 'Universal (All Vehicles)', 'عام (لجميع السيارات)')}
                      </span>
                    ) : it.fitments.length > 0 ? (
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {it.fitments.slice(0, 3).map((f, idx) => (
                          <span
                            key={f.id ?? idx}
                            className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-50 text-indigo-700"
                          >
                            {formatFitmentBadge(f, lang)}
                          </span>
                        ))}
                        {it.fitments.length > 3 && (
                          <span className="text-[10px] text-slate-400 font-semibold">+{it.fitments.length - 3}</span>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-400 text-[11px]">{t(lang, 'Unassigned', 'غير محدد')}</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {it.item_type === 'part' ? (
                      <div className="space-y-1">
                        <div className="text-[11px] font-semibold text-slate-700">{trPartGrade(it.part_grade, lang)}</div>
                        {it.shelf_location && (
                          <span className="inline-block px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 font-mono text-[10px] font-bold">
                            {it.shelf_location}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  {canSeeCosts && <td className="py-3 px-4 text-end font-mono tabular-nums text-slate-600">{formatKwd(it.cost_fils)}</td>}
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
                    {canSeeCosts && (
                    <button onClick={() => openEdit(it)} className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-700 transition">
                      {t(lang, 'Edit', 'تعديل')}
                    </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Item Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSave} className="bg-white rounded-2xl shadow-2xl ring-1 ring-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto my-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">{editing ? t(lang, 'Edit Item', 'تعديل الصنف') : t(lang, 'New Part or Service', 'صنف أو خدمة جديدة')}</h3>
              <button type="button" onClick={() => setShowModal(false)}><X className="w-5 h-5" /></button>
            </div>
            {err && <div className="p-2.5 rounded-xl bg-red-50 text-red-700 text-xs">{err}</div>}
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
                <label className="block font-semibold mb-1">{t(lang, 'Variant / Spec', 'الفئة / المواصفات')}</label>
                <input value={variant} onChange={(e) => setVariant(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
              </div>
              {itemType === 'part' && (
                <>
                  <div>
                    <label className="block font-semibold mb-1">{t(lang, 'Part System (Engine, Gear, Chassis...)', 'قسم القطعة (محرك، قير، شاصي...)')}</label>
                    <select
                      value={partSystemId}
                      onChange={(e) => {
                        const nextSys = e.target.value ? Number(e.target.value) : '';
                        setPartSystemId(nextSys);
                        if (!nextSys) {
                          setPartSubsystemId('');
                        } else if (partSubsystemId) {
                          const curSub = taxonomy?.part_subsystems?.find((s) => s.id === partSubsystemId);
                          if (curSub && curSub.part_system_id !== nextSys) setPartSubsystemId('');
                        }
                      }}
                      className="w-full px-3 py-2 rounded-lg border"
                    >
                      <option value="">—</option>
                      {taxonomy?.part_systems.map((ps) => (
                        <option key={ps.id} value={ps.id}>{lang === 'ar' ? ps.name_ar : ps.name_en}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{t(lang, 'Car Structure Component (Sub-Assembly)', 'الجزء الفرعي في هيكل السيارة')}</label>
                    <select
                      value={partSubsystemId}
                      onChange={(e) => {
                        const nextSub = e.target.value ? Number(e.target.value) : '';
                        setPartSubsystemId(nextSub);
                        if (nextSub) {
                          const subObj = taxonomy?.part_subsystems?.find((s) => s.id === nextSub);
                          if (subObj) setPartSystemId(subObj.part_system_id);
                        }
                      }}
                      className="w-full px-3 py-2 rounded-lg border"
                    >
                      <option value="">—</option>
                      {(partSystemId
                        ? (taxonomy?.part_subsystems ?? []).filter((s) => s.part_system_id === partSystemId)
                        : (taxonomy?.part_subsystems ?? [])
                      ).map((sub) => (
                        <option key={sub.id} value={sub.id}>{lang === 'ar' ? sub.name_ar : sub.name_en}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{t(lang, 'OEM Part Number', 'رقم القطعة الأصلي (OEM)')}</label>
                    <input value={oemNumber} onChange={(e) => setOemNumber(e.target.value)} placeholder="e.g. 90915-YZZD2" className="w-full px-3 py-2 rounded-lg border font-mono" />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{t(lang, 'Part Grade', 'درجة / جودة القطعة')}</label>
                    <select value={partGrade} onChange={(e) => setPartGrade(e.target.value)} className="w-full px-3 py-2 rounded-lg border">
                      <option value="oem">{trPartGrade('oem', lang)}</option>
                      <option value="aftermarket">{trPartGrade('aftermarket', lang)}</option>
                      <option value="used">{trPartGrade('used', lang)}</option>
                      <option value="universal">{trPartGrade('universal', lang)}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{t(lang, 'Shelf / Bin Location', 'موقع الرف / المستودع')}</label>
                    <input value={shelfLocation} onChange={(e) => setShelfLocation(e.target.value)} placeholder="e.g. A-04-2" className="w-full px-3 py-2 rounded-lg border font-mono" />
                  </div>
                </>
              )}
              {canSeeCosts && (
              <div>
                <label className="block font-semibold mb-1">{t(lang, 'Cost (KWD)', 'التكلفة (د.ك)')}</label>
                <input type="number" step="0.001" value={costKwd} onChange={(e) => setCostKwd(e.target.value)} className="w-full px-3 py-2 rounded-lg border font-mono" />
              </div>
              )}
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

            {/* Vehicle Fitment Matrix Editor for Spare Parts */}
            {itemType === 'part' && taxonomy && (
              <div className="border-t pt-3 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-800 inline-flex items-center gap-1.5">
                    <Car className="w-4 h-4 text-blue-600" />
                    {t(lang, 'Vehicle Fitment (Origin / Make / Model / Years)', 'توافق السيارات (المنشأ / الشركة / الموديل / السنوات)')}
                  </span>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
                      <input
                        type="checkbox"
                        checked={isUniversal}
                        onChange={(e) => setIsUniversal(e.target.checked)}
                      />
                      {t(lang, 'Universal (fits all cars)', 'عام (لجميع السيارات)')}
                    </label>
                    {!isUniversal && (
                      <button
                        type="button"
                        onClick={() =>
                          setFitments((prev) => [
                            ...prev,
                            {
                              origin_id: taxonomy.origins[0]?.id ?? null,
                              make_id: null,
                              model_id: null,
                              year_from: 2020,
                              year_to: 2026,
                              notes: '',
                            },
                          ])
                        }
                        className="text-blue-600 font-bold hover:underline"
                      >
                        {t(lang, '+ Add Fitment', '+ إضافة توافق')}
                      </button>
                    )}
                  </div>
                </div>
                {!isUniversal && fitments.length === 0 && (
                  <div className="text-[11px] text-slate-400">
                    {t(lang, 'Add one or more vehicles this part fits (e.g., Toyota Camry 2020–2026).', 'أضف سيارة أو أكثر تتوافق معها هذه القطعة (مثلاً: تويوتا كامري 2020–2026).')}
                  </div>
                )}
                {!isUniversal &&
                  fitments.map((f, idx) => {
                    const rowMakes = f.origin_id ? taxonomy.makes.filter((m) => m.origin_id === f.origin_id) : taxonomy.makes;
                    const rowModels = f.make_id ? taxonomy.models.filter((md) => md.make_id === f.make_id) : [];
                    return (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center bg-slate-50 p-2 rounded-xl border border-slate-200">
                        <select
                          value={f.origin_id ?? ''}
                          onChange={(e) => {
                            const oid = e.target.value ? Number(e.target.value) : null;
                            setFitments((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, origin_id: oid, make_id: null, model_id: null } : x))
                            );
                          }}
                          className="col-span-3 px-2 py-1.5 rounded-lg border bg-white"
                        >
                          <option value="">{t(lang, 'Origin', 'المنشأ')}</option>
                          {taxonomy.origins.map((o) => (
                            <option key={o.id} value={o.id}>{lang === 'ar' ? o.name_ar : o.name_en}</option>
                          ))}
                        </select>
                        <select
                          value={f.make_id ?? ''}
                          onChange={(e) => {
                            const mkid = e.target.value ? Number(e.target.value) : null;
                            const mk = taxonomy.makes.find((m) => m.id === mkid);
                            setFitments((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, origin_id: mk ? mk.origin_id : x.origin_id, make_id: mkid, model_id: null } : x
                              )
                            );
                          }}
                          className="col-span-3 px-2 py-1.5 rounded-lg border bg-white"
                        >
                          <option value="">{t(lang, 'Make', 'الشركة')}</option>
                          {rowMakes.map((m) => (
                            <option key={m.id} value={m.id}>{lang === 'ar' ? m.name_ar : m.name_en}</option>
                          ))}
                        </select>
                        <select
                          value={f.model_id ?? ''}
                          onChange={(e) => {
                            const mdid = e.target.value ? Number(e.target.value) : null;
                            setFitments((prev) => prev.map((x, i) => (i === idx ? { ...x, model_id: mdid } : x)));
                          }}
                          className="col-span-3 px-2 py-1.5 rounded-lg border bg-white"
                        >
                          <option value="">{t(lang, 'All Models', 'كل الموديلات')}</option>
                          {rowModels.map((md) => (
                            <option key={md.id} value={md.id}>{lang === 'ar' ? md.name_ar : md.name_en}</option>
                          ))}
                        </select>
                        <input
                          type="number"
                          placeholder="2020"
                          value={f.year_from ?? ''}
                          onChange={(e) =>
                            setFitments((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, year_from: e.target.value ? Number(e.target.value) : null } : x))
                            )
                          }
                          className="col-span-1 px-1.5 py-1.5 rounded-lg border bg-white text-center font-mono"
                        />
                        <input
                          type="number"
                          placeholder="2026"
                          value={f.year_to ?? ''}
                          onChange={(e) =>
                            setFitments((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, year_to: e.target.value ? Number(e.target.value) : null } : x))
                            )
                          }
                          className="col-span-1 px-1.5 py-1.5 rounded-lg border bg-white text-center font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => setFitments((prev) => prev.filter((_, i) => i !== idx))}
                          className="col-span-1 text-red-500 flex justify-center hover:text-red-700"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
              </div>
            )}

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
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl border text-xs font-semibold">{tr('cancel', lang)}</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">{tr('save', lang)}</button>
            </div>
          </form>
        </div>
      )}

      {/* Manage Automotive Taxonomy Modal */}
      {showImport && <PartsImportPanel lang={lang} onClose={() => setShowImport(false)} onImported={() => load().catch(() => {})} />}
      {showMoveZone && taxonomy && (
        <MovePartsZonePanel
          lang={lang}
          taxonomy={taxonomy}
          items={items}
          onClose={() => setShowMoveZone(false)}
          onMoved={() => load().catch(() => {})}
        />
      )}

      {showTaxModal && taxonomy && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl ring-1 ring-slate-200 w-full max-w-lg max-h-[90vh] overflow-y-auto my-auto p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">
                {t(lang, 'Manage Vehicle & Part Taxonomy', 'إدارة تصنيفات السيارات والأقسام')}
              </h3>
              <button type="button" onClick={() => setShowTaxModal(false)}><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100">
              {[
                ['make', t(lang, 'Make', 'الشركة')],
                ['model', t(lang, 'Model', 'الموديل')],
                ['system', t(lang, 'Part System', 'القسم')],
                ['origin', t(lang, 'Origin', 'المنشأ')],
              ].map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setTaxTab(k as typeof taxTab);
                    setTaxMsg('');
                  }}
                  className={`py-1.5 rounded-lg font-semibold transition ${
                    taxTab === k ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {taxMsg && <div className="p-2.5 rounded-xl bg-blue-50 text-blue-800 font-medium">{taxMsg}</div>}

            <form onSubmit={saveTaxonomyEntry} className="space-y-3">
              {taxTab === 'make' && (
                <div>
                  <label className="block font-semibold mb-1">{t(lang, 'Origin Country *', 'بلد المنشأ *')}</label>
                  <select required value={taxOriginId} onChange={(e) => setTaxOriginId(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border">
                    {taxonomy.origins.map((o) => (
                      <option key={o.id} value={o.id}>{lang === 'ar' ? o.name_ar : o.name_en}</option>
                    ))}
                  </select>
                </div>
              )}
              {taxTab === 'model' && (
                <div>
                  <label className="block font-semibold mb-1">{t(lang, 'Car Manufacturer (Make) *', 'الشركة المصنعة *')}</label>
                  <select required value={taxMakeId} onChange={(e) => setTaxMakeId(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border">
                    {taxonomy.makes.map((m) => (
                      <option key={m.id} value={m.id}>{lang === 'ar' ? m.name_ar : m.name_en}</option>
                    ))}
                  </select>
                  <label className="block font-semibold mb-1 mt-3">
                    {t(lang, 'Body Type (car structure drawings)', 'نوع الهيكل (رسومات هيكل السيارة)')}
                  </label>
                  <select
                    value={taxBodyType}
                    onChange={(e) => setTaxBodyType(e.target.value as BodyType | '')}
                    className="w-full px-3 py-2 rounded-lg border"
                  >
                    <option value="">{t(lang, 'Not set (sedan drawings)', 'غير محدد (رسومات السيدان)')}</option>
                    {BODY_TYPES.map((b) => (
                      <option key={b.key} value={b.key}>{lang === 'ar' ? b.ar : b.en}</option>
                    ))}
                  </select>
                </div>
              )}
              {(taxTab === 'origin' || taxTab === 'system') && (
                <div>
                  <label className="block font-semibold mb-1">{t(lang, 'Short Code *', 'الرمز المختصر *')}</label>
                  <input
                    required
                    value={taxCode}
                    onChange={(e) => setTaxCode(e.target.value)}
                    placeholder={taxTab === 'origin' ? 'e.g. UK' : 'e.g. exhaust'}
                    className="w-full px-3 py-2 rounded-lg border font-mono"
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold mb-1">{t(lang, 'Name (English) *', 'الاسم (إنجليزي) *')}</label>
                  <input required value={taxEn} onChange={(e) => setTaxEn(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t(lang, 'Name (Arabic)', 'الاسم (عربي)')}</label>
                  <input value={taxAr} onChange={(e) => setTaxAr(e.target.value)} className="w-full px-3 py-2 rounded-lg border" dir="rtl" />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowTaxModal(false)} className="px-4 py-2 rounded-xl border font-semibold">{tr('cancel', lang)}</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold">{t(lang, 'Add', 'إضافة')}</button>
              </div>
            </form>

            {taxTab === 'model' && (
              <ModelBodyTypeList lang={lang} taxonomy={taxonomy} makeId={taxMakeId} onSaved={load} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
