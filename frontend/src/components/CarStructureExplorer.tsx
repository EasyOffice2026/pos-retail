import { useEffect, useMemo, useRef, useState } from 'react';
import { Car, CarFront, Check, Cog, Gauge, Layers, MapPin, Plus, RotateCcw, Shapes, Wrench, X } from 'lucide-react';
import { formatKwd } from '../lib/api';
import { t, trUnit } from '../lib/i18n';
import {
  StockStatus,
  ZoneStockSummary,
  addToZoneSummary,
  emptyZoneSummary,
  stockStatus,
  zoneTone,
} from '../lib/stock';
import { BodyType, CatalogItem, DiagramView, Lang, PartSubsystem, TaxonomyData } from '../types';
import { FitmentFilterState, matchesFitmentFilter } from './FitmentFilterBar';
import { PartIllustration } from './PartIllustration';
import { detectPartVisualKind } from '../lib/sparePartType';
import {
  BODY_TYPES,
  DRAWN_BODIES,
  FALLBACK_BODY,
  bodyTypeName,
  bodyTypeOfModel,
  zoneName,
  zoneShortName,
  zoneShownOn,
} from './carExplorer/bodyType';
import { CarCanvas } from './carExplorer/Canvas';
import { getDrawing } from './carExplorer/drawings';

interface Props {
  lang: Lang;
  taxonomy: TaxonomyData | null;
  items: CatalogItem[];
  fitFilter: FitmentFilterState;
  onChangeFilter: (next: FitmentFilterState) => void;
  onClose?: () => void;
  /** When given (POS terminal), each part in the zone panel gets an "Add to sale" button. */
  onAddToSale?: (item: CatalogItem) => void;
}

const STATUS_ORDER: Record<StockStatus, number> = { in: 0, low: 1, out: 2 };

const STATUS_CHIP: Record<StockStatus, string> = {
  in: 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30',
  low: 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30',
  out: 'bg-red-500/15 text-red-300 ring-1 ring-red-500/30',
};

// List badge classes per zone tone
const TONE_CHIP = {
  none: 'bg-slate-700/70 text-slate-400',
  out: 'bg-red-500/20 text-red-300',
  warn: 'bg-amber-500/20 text-amber-300',
  ok: 'bg-emerald-500/20 text-emerald-300',
} as const;

function statusLabel(status: StockStatus, lang: Lang): string {
  if (status === 'in') return t(lang, 'In stock', 'متوفر');
  if (status === 'low') return t(lang, 'Low', 'منخفض');
  return t(lang, 'Out of stock', 'غير متوفر');
}

const VIEW_TABS: {
  key: DiagramView;
  labelEn: string;
  labelAr: string;
  icon: typeof Car;
  captionEn: string;
  captionAr: string;
}[] = [
  {
    key: 'front',
    labelEn: 'Front',
    labelAr: 'الأمام',
    icon: CarFront,
    captionEn: 'Front view · LH / RH as seen from the driver seat',
    captionAr: 'منظر أمامي · اليسار واليمين من مقعد السائق',
  },
  {
    key: 'left',
    labelEn: 'Left Side',
    labelAr: 'الجانب الأيسر',
    icon: Car,
    captionEn: 'Left side (LH, driver side) · front of the car on the left',
    captionAr: 'الجانب الأيسر (جهة السائق) · مقدمة السيارة على اليسار',
  },
  {
    key: 'right',
    labelEn: 'Right Side',
    labelAr: 'الجانب الأيمن',
    icon: Car,
    captionEn: 'Right side (RH) · front of the car on the right',
    captionAr: 'الجانب الأيمن · مقدمة السيارة على اليمين',
  },
  {
    key: 'rear',
    labelEn: 'Rear',
    labelAr: 'الخلف',
    icon: CarFront,
    captionEn: 'Rear view · LH / RH as seen from the driver seat',
    captionAr: 'منظر خلفي · اليسار واليمين من مقعد السائق',
  },
  {
    key: 'interior',
    labelEn: 'Interior & Cabin',
    labelAr: 'المقصورة والداخلية',
    icon: Gauge,
    captionEn: 'Cabin seen from above · front at the top · driver on the left (LHD)',
    captionAr: 'المقصورة من الأعلى · المقدمة للأعلى · السائق على اليسار',
  },
  {
    key: 'engine',
    labelEn: 'Engine Bay',
    labelAr: 'حجرة المحرك',
    icon: Cog,
    captionEn: 'Engine bay seen from above · front at the top',
    captionAr: 'حجرة المحرك من الأعلى · المقدمة للأعلى',
  },
  {
    key: 'chassis',
    labelEn: 'Underbody',
    labelAr: 'أسفل السيارة',
    icon: Wrench,
    captionEn: 'Underbody seen from below · front on the left',
    captionAr: 'أسفل السيارة من تحت · المقدمة على اليسار',
  },
  {
    key: 'exterior',
    labelEn: 'Body – General',
    labelAr: 'البودي – عام',
    icon: Shapes,
    captionEn: 'General body zones (older, wider groups)',
    captionAr: 'أجزاء البودي العامة (مجموعات أوسع)',
  },
];

export function CarStructureExplorer({
  lang,
  taxonomy,
  items,
  fitFilter,
  onChangeFilter,
  onClose,
  onAddToSale,
}: Props) {
  const activeSubObj = useMemo(
    () => taxonomy?.part_subsystems?.find((s) => s.id === fitFilter.partSubsystemId) ?? null,
    [taxonomy, fitFilter.partSubsystemId]
  );

  const [view, setView] = useState<DiagramView>(activeSubObj?.diagram_view ?? 'front');
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  // Body type: from the selected vehicle model, or chosen by hand (until the vehicle changes); sedan as fallback
  const autoBody = bodyTypeOfModel(taxonomy, fitFilter.modelId);
  const [manualBody, setManualBody] = useState<BodyType | null>(null);
  useEffect(() => setManualBody(null), [fitFilter.modelId]);
  const body: BodyType = manualBody ?? autoBody ?? FALLBACK_BODY;
  const bodyIsDrawn = DRAWN_BODIES.includes(body);
  const selectedModel = taxonomy?.models.find((m) => m.id === fitFilter.modelId) ?? null;

  // Clear zone filter only when switching body type hides the currently selected zone (e.g., Pickup Cargo Bed -> Sedan),
  // without undoing an explicit Component dropdown selection when body did not change.
  const prevBodyRef = useRef(body);
  useEffect(() => {
    const prevBody = prevBodyRef.current;
    prevBodyRef.current = body;
    if (prevBody !== body && activeSubObj && !zoneShownOn(body, activeSubObj)) {
      onChangeFilter({ ...fitFilter, partSubsystemId: null, partSystemId: null });
    }
  }, [activeSubObj, body, fitFilter, onChangeFilter]);

  // Vehicle-only filter (ignoring system/subsystem) so hotspot part counts reflect selected car/year
  const vehicleMatchedParts = useMemo(() => {
    const vehicleOnly: FitmentFilterState = {
      ...fitFilter,
      partSystemId: null,
      partSubsystemId: null,
    };
    return items.filter((it) => it.item_type === 'part' && matchesFitmentFilter(it, vehicleOnly, taxonomy));
  }, [items, fitFilter, taxonomy]);

  // Per zone: how many parts are listed, and how many are actually on the shelf (branch stock)
  const statsBySubsystemId = useMemo(() => {
    const map: Record<number, ZoneStockSummary> = {};
    for (const it of vehicleMatchedParts) {
      if (it.part_subsystem_id) {
        const sum = (map[it.part_subsystem_id] ??= emptyZoneSummary());
        addToZoneSummary(sum, it);
      }
    }
    return map;
  }, [vehicleMatchedParts]);

  const subsystemsByKey = useMemo(() => {
    const map: Record<string, PartSubsystem> = {};
    for (const sub of taxonomy?.part_subsystems ?? []) {
      map[sub.hotspot_key || sub.code] = sub;
    }
    return map;
  }, [taxonomy]);

  const countsByView = useMemo(() => {
    const map = Object.fromEntries(VIEW_TABS.map((tab) => [tab.key, 0])) as Record<DiagramView, number>;
    for (const sub of taxonomy?.part_subsystems ?? []) {
      if (!zoneShownOn(body, sub)) continue;
      map[sub.diagram_view] = (map[sub.diagram_view] ?? 0) + (statsBySubsystemId[sub.id]?.inStock ?? 0);
    }
    return map;
  }, [taxonomy, statsBySubsystemId, body]);

  // Parts of the selected zone for the parts panel: in stock first, then low, then out
  const selectedZoneParts = useMemo(() => {
    if (!activeSubObj) return [];
    return vehicleMatchedParts
      .filter((it) => it.part_subsystem_id === activeSubObj.id)
      .sort((a, b) => {
        const byStatus = STATUS_ORDER[stockStatus(a)] - STATUS_ORDER[stockStatus(b)];
        if (byStatus !== 0) return byStatus;
        return (lang === 'ar' ? a.name_ar : a.name_en).localeCompare(lang === 'ar' ? b.name_ar : b.name_en);
      });
  }, [activeSubObj, vehicleMatchedParts, lang]);

  // Short "Added" feedback on the button that was clicked
  const [justAddedId, setJustAddedId] = useState<number | null>(null);
  useEffect(() => {
    if (justAddedId === null) return;
    const timer = setTimeout(() => setJustAddedId(null), 1200);
    return () => clearTimeout(timer);
  }, [justAddedId]);

  function addToSale(item: CatalogItem) {
    if (!onAddToSale) return;
    onAddToSale(item);
    setJustAddedId(item.id);
  }

  const viewSubsystems = useMemo(
    () => (taxonomy?.part_subsystems ?? []).filter((s) => s.diagram_view === view && zoneShownOn(body, s)),
    [taxonomy, view, body]
  );

  // One number per zone, shared by the SVG pins and the list (list order = subsystem sort order)
  const numberByKey = useMemo(() => {
    const map: Record<string, number> = {};
    viewSubsystems.forEach((sub, idx) => {
      map[sub.hotspot_key || sub.code] = idx + 1;
    });
    return map;
  }, [viewSubsystems]);

  function selectSubsystem(sub: PartSubsystem) {
    if (fitFilter.partSubsystemId === sub.id) {
      onChangeFilter({ ...fitFilter, partSubsystemId: null, partSystemId: null });
    } else {
      onChangeFilter({ ...fitFilter, partSubsystemId: sub.id, partSystemId: sub.part_system_id });
    }
  }

  function clearSelection() {
    onChangeFilter({ ...fitFilter, partSubsystemId: null, partSystemId: null });
  }

  const generalHasParts = useMemo(() => {
    const ids = new Set(
      (taxonomy?.part_subsystems ?? []).filter((sub) => sub.diagram_view === 'exterior').map((sub) => sub.id)
    );
    return items.some((it) => it.part_subsystem_id != null && ids.has(it.part_subsystem_id));
  }, [taxonomy, items]);

  if (!taxonomy) return null;

  const currentTab = VIEW_TABS.find((tab) => tab.key === view);
  // "Body – General" (older wide zones) is shown only while parts are still linked to it
  const visibleTabs = VIEW_TABS.filter((tab) => tab.key !== 'exterior' || generalHasParts || view === 'exterior');

  return (
    <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 text-white rounded-2xl p-3.5 shadow-lg ring-1 ring-slate-700/80 space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold tracking-tight text-white">
              {t(lang, 'Interactive Car Structure', 'هيكل السيارة التفاعلي')}
            </h3>
            <p className="text-[11px] text-slate-400">
              {t(
                lang,
                'Pick a view, then click a part of the car to see its parts and stock',
                'اختر منظراً ثم اضغط على أي جزء من السيارة لعرض قطعه والمخزون'
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {fitFilter.partSubsystemId && (
            <button
              type="button"
              onClick={clearSelection}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 text-[11px] font-bold"
            >
              <RotateCcw className="w-3 h-3" />
              {t(lang, 'Show All Zones', 'عرض كل الأجزاء')}
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Body type: picked from the selected vehicle, with a manual switch */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <div
          className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-slate-800/80"
          role="radiogroup"
          aria-label={t(lang, 'Body type', 'نوع الهيكل')}
        >
          {BODY_TYPES.map((b) => {
            const active = body === b.key;
            return (
              <button
                key={b.key}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setManualBody(b.key === (autoBody ?? FALLBACK_BODY) ? null : b.key)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                  active ? 'bg-slate-100 text-slate-900 shadow-sm' : 'text-slate-300 hover:text-white hover:bg-slate-700'
                }`}
              >
                {lang === 'ar' ? b.ar : b.en}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-slate-400">
          {manualBody
            ? t(lang, 'Chosen by hand', 'تم الاختيار يدوياً')
            : autoBody && selectedModel
              ? t(
                  lang,
                  `From the selected vehicle: ${selectedModel.name_en}`,
                  `حسب المركبة المحددة: ${selectedModel.name_ar}`
                )
              : selectedModel
                ? t(lang, 'This model has no body type yet: sedan shown', 'لم يحدد نوع الهيكل لهذا الموديل: يظهر السيدان')
                : t(lang, 'No vehicle selected: sedan shown', 'لم يتم اختيار مركبة: يظهر السيدان')}
          {manualBody && (
            <button
              type="button"
              onClick={() => setManualBody(null)}
              className="ms-2 text-sky-300 hover:text-sky-200 font-semibold underline-offset-2 hover:underline"
            >
              {t(lang, 'Use the vehicle', 'حسب المركبة')}
            </button>
          )}
        </p>
        {!bodyIsDrawn && (
          <p className="w-full text-[11px] text-amber-300 bg-amber-500/10 ring-1 ring-amber-500/25 rounded-lg px-2.5 py-1.5">
            {t(
              lang,
              `${bodyTypeName(body, 'en')} drawings are coming soon. The sedan drawings are shown for now; zones and parts work the same.`,
              `رسومات ${bodyTypeName(body, 'ar')} قريباً. تظهر رسومات السيدان حالياً، والأجزاء والقطع تعمل بنفس الطريقة.`
            )}
          </p>
        )}
      </div>

      {/* View tabs (count = parts in stock in that view) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const active = view === tab.key;
          const cnt = countsByView[tab.key] ?? 0;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setView(tab.key)}
              className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold transition-all ${
                active
                  ? 'bg-blue-600 text-white shadow-sm ring-1 ring-blue-400/50'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{lang === 'ar' ? tab.labelAr : tab.labelEn}</span>
              </span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-700 text-slate-300'
                }`}
              >
                {cnt}
              </span>
            </button>
          );
        })}
      </div>

      {/* Interactive diagram: click a part of the car; labels sit in two columns joined by leader lines */}
      <div className="bg-slate-950/70 rounded-xl ring-1 ring-slate-800 p-2 overflow-x-auto">
        <CarCanvas
          lang={lang}
          body={body}
          view={view}
          drawing={getDrawing(body, view)}
          caption={currentTab ? (lang === 'ar' ? currentTab.captionAr : currentTab.captionEn) : ''}
          subsystemsByKey={subsystemsByKey}
          numberByKey={numberByKey}
          statsBySubsystemId={statsBySubsystemId}
          selectedId={fitFilter.partSubsystemId}
          hoveredKey={hoveredKey}
          onHover={setHoveredKey}
          onSelect={selectSubsystem}
        />
      </div>

      {/* Zone list (same numbers as the diagram) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-1.5">
        {viewSubsystems.map((sub, idx) => {
          const hsKey = sub.hotspot_key || sub.code;
          const isSelected = fitFilter.partSubsystemId === sub.id;
          const isHovered = hoveredKey === hsKey;
          const stats = statsBySubsystemId[sub.id];
          const tone = zoneTone(stats);
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => selectSubsystem(sub)}
              onMouseEnter={() => setHoveredKey(hsKey)}
              onMouseLeave={() => setHoveredKey(null)}
              className={`w-full text-start px-3 py-2 rounded-xl flex items-center justify-between gap-2 transition-all text-xs ${
                isSelected
                  ? 'bg-blue-600 text-white ring-1 ring-blue-400 shadow-sm'
                  : isHovered
                    ? 'bg-slate-800 text-white ring-1 ring-sky-400/50'
                    : 'bg-slate-800/60 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${
                    isSelected ? 'bg-white text-blue-700' : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  {idx + 1}
                </span>
                <span className="font-semibold truncate">{zoneName(body, sub, lang)}</span>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 tabular-nums ${
                  isSelected && tone !== 'none' ? 'bg-white/20 text-white' : TONE_CHIP[tone]
                }`}
              >
                {tone === 'none'
                  ? t(lang, 'No parts', 'لا توجد قطع')
                  : t(
                      lang,
                      `${stats!.inStock}/${stats!.listed} in stock${stats!.low ? ` · ${stats!.low} low` : ''}`,
                      `${stats!.inStock}/${stats!.listed} متوفرة${stats!.low ? ` · ${stats!.low} منخفضة` : ''}`
                    )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Parts panel for the selected zone: stock status, qty, price, shelf, OEM, add to sale */}
      {activeSubObj && (
        <div className="bg-slate-950/70 rounded-xl ring-1 ring-slate-800 p-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h4 className="text-xs font-extrabold text-white truncate">
                {zoneName(body, activeSubObj, lang)}
              </h4>
              <p className="text-[10px] text-slate-400">
                {t(
                  lang,
                  `${selectedZoneParts.length} ${selectedZoneParts.length === 1 ? 'part' : 'parts'} for the selected vehicle · stock at this branch`,
                  `${selectedZoneParts.length} قطعة للمركبة المحددة · المخزون في هذا الفرع`
                )}
              </p>
            </div>
            {/* Closing the panel unselects the zone, so the System / Component filters go back to "All" */}
            <button
              type="button"
              onClick={clearSelection}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white text-[11px] font-bold"
              aria-label={t(lang, 'Close parts panel', 'إغلاق لوحة القطع')}
              data-close-parts-panel
            >
              <X className="w-3.5 h-3.5" />
              {t(lang, 'Close', 'إغلاق')}
            </button>
          </div>

          {selectedZoneParts.length === 0 ? (
            <div className="text-[11px] text-slate-400 bg-slate-900/60 rounded-lg px-3 py-3 text-center">
              {t(
                lang,
                'No parts are listed for this zone yet.',
                'لا توجد قطع مسجلة لهذا الجزء بعد.'
              )}
            </div>
          ) : (
            <ul className="space-y-1.5 max-h-72 overflow-y-auto pe-0.5">
              {selectedZoneParts.map((it) => {
                const status = stockStatus(it);
                const added = justAddedId === it.id;
                return (
                  <li
                    key={it.id}
                    className="bg-slate-900/70 rounded-lg ring-1 ring-slate-800 px-3 py-2 flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-1.5"
                  >
                    <PartIllustration kind={detectPartVisualKind(it)} size={32} className="shrink-0" />
                    <div className="min-w-0 flex-1 basis-48">
                      <div className="text-xs font-bold text-white truncate">
                        {lang === 'ar' ? it.name_ar : it.name_en}
                        {it.variant && (
                          <span className="ms-1.5 font-normal text-slate-300">({it.variant})</span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[10px] text-slate-400">
                        <span dir="ltr" className="font-mono text-slate-300">
                          {it.sku}
                        </span>
                        {it.brand && <span>{it.brand}</span>}
                        <span>
                          {t(lang, 'OEM', 'رقم القطعة')}:{' '}
                          <span dir="ltr" className="font-mono">
                            {it.oem_number || '—'}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-0.5 font-mono text-amber-300/90">
                          <MapPin className="w-2.5 h-2.5" />
                          <span dir="ltr">{it.shelf_location || '—'}</span>
                        </span>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap tabular-nums ${STATUS_CHIP[status]}`}
                    >
                      {statusLabel(status, lang)}
                      {status !== 'out' && ` · ${it.stock_qty ?? 0} ${trUnit(it.unit, lang)}`}
                    </span>
                    <span dir="ltr" className="text-xs font-extrabold text-white tabular-nums whitespace-nowrap">
                      {formatKwd(it.price_fils)}
                    </span>
                    {onAddToSale && (
                      <button
                        type="button"
                        onClick={() => addToSale(it)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition ${
                          added ? 'bg-emerald-600 text-white' : 'bg-blue-600 hover:bg-blue-500 text-white'
                        }`}
                      >
                        {added ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                        {added ? t(lang, 'Added', 'تمت الإضافة') : t(lang, 'Add to sale', 'أضف للفاتورة')}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
