import { useMemo } from 'react';
import { CheckCircle2, Globe2, PackageCheck, RotateCcw, Sparkles } from 'lucide-react';
import { t } from '../lib/i18n';
import {
  SPARE_PART_CATEGORIES,
  SparePartCategoryKey,
  classifySparePartType,
} from '../lib/sparePartType';
import { CatalogItem, Lang, TaxonomyData } from '../types';
import { BrandLogo } from './BrandLogo';
import { FitmentFilterState, matchesFitmentFilter } from './FitmentFilterBar';
import { PartIllustration } from './PartIllustration';

interface Props {
  lang: Lang;
  taxonomy: TaxonomyData | null;
  items: CatalogItem[];
  partType: SparePartCategoryKey | null;
  onChangePartType: (next: SparePartCategoryKey | null) => void;
  fitFilter: FitmentFilterState;
  onChangeFilter: (next: FitmentFilterState) => void;
}

/**
 * Visual 3-row Spare Parts Board:
 *   Row 1: Spare Parts Categories with general part illustrations (Oil, Filters, Air Filters, A/C Filters, Radiators, Brake Shoes, Other)
 *   Row 2: Make / Origin regions (American, Korean, Chinese, European, German, Japanese)
 *   Row 3: Brand Trademark Logos with live spare-part availability badges attached to each brand
 */
export function SparePartsBoard({
  lang,
  taxonomy,
  items,
  partType,
  onChangePartType,
  fitFilter,
  onChangeFilter,
}: Props) {
  const allParts = useMemo(() => items.filter((it) => it.item_type === 'part'), [items]);

  // Parts matching current vehicle/system filters (ignoring partType) so Row 1 counts stay live
  const vehicleFilteredParts = useMemo(
    () => allParts.filter((it) => matchesFitmentFilter(it, fitFilter, taxonomy)),
    [allParts, fitFilter, taxonomy]
  );

  // Count per Spare Part Category (Row 1)
  const categoryCounts = useMemo(() => {
    const counts: Record<SparePartCategoryKey, number> = {
      oil: 0,
      filters: 0,
      air_filters: 0,
      ac_filters: 0,
      radiators: 0,
      brake_shoes: 0,
      other: 0,
    };
    for (const it of vehicleFilteredParts) {
      counts[classifySparePartType(it)] += 1;
    }
    return counts;
  }, [vehicleFilteredParts]);

  // Parts filtered by selected Spare Part Category (Row 1) + non-origin/make filters (year, grade, system/subsystem)
  const partsForBrandBadges = useMemo(() => {
    const baseFilter: FitmentFilterState = {
      ...fitFilter,
      originId: null,
      makeId: null,
      modelId: null,
    };
    return allParts.filter((it) => {
      if (partType && classifySparePartType(it) !== partType) return false;
      return matchesFitmentFilter(it, baseFilter, taxonomy);
    });
  }, [allParts, partType, fitFilter, taxonomy]);

  // Per-make availability: total matching parts + in-stock count
  const makeStats = useMemo(() => {
    const map: Record<number, { total: number; inStock: number; directCount: number }> = {};
    if (!taxonomy) return map;
    for (const mk of taxonomy.makes) {
      const f: FitmentFilterState = {
        ...fitFilter,
        originId: mk.origin_id,
        makeId: mk.id,
        modelId: null,
      };
      let total = 0;
      let inStock = 0;
      let directCount = 0;
      for (const it of partsForBrandBadges) {
        if (matchesFitmentFilter(it, f, taxonomy)) {
          total += 1;
          if ((it.stock_qty ?? 0) > 0) inStock += 1;
          if (!it.is_universal) directCount += 1;
        }
      }
      map[mk.id] = { total, inStock, directCount };
    }
    return map;
  }, [taxonomy, partsForBrandBadges, fitFilter]);

  // Visible makes for Row 3 (filtered by Origin if chosen, or All Trademarks)
  const visibleMakes = useMemo(() => {
    if (!taxonomy) return [];
    const list = fitFilter.originId
      ? taxonomy.makes.filter((m) => m.origin_id === fitFilter.originId)
      : taxonomy.makes;
    // Show brands that have attached parts first so salesmen spot available brands immediately
    return [...list].sort((a, b) => {
      const sa = makeStats[a.id]?.inStock ?? 0;
      const sb = makeStats[b.id]?.inStock ?? 0;
      if ((sb > 0 ? 1 : 0) !== (sa > 0 ? 1 : 0)) return (sb > 0 ? 1 : 0) - (sa > 0 ? 1 : 0);
      if (sb !== sa) return sb - sa;
      return a.name_en.localeCompare(b.name_en);
    });
  }, [taxonomy, fitFilter.originId, makeStats]);

  if (!taxonomy) return null;

  const hasSelection = Boolean(partType || fitFilter.originId || fitFilter.makeId);

  function selectOrigin(originId: number | null) {
    const keepMake =
      originId === null
        ? fitFilter.makeId
        : taxonomy?.makes.find((m) => m.id === fitFilter.makeId)?.origin_id === originId
          ? fitFilter.makeId
          : null;
    onChangeFilter({
      ...fitFilter,
      originId,
      makeId: keepMake,
      modelId: keepMake === fitFilter.makeId ? fitFilter.modelId : null,
    });
  }

  function selectMake(makeId: number) {
    if (fitFilter.makeId === makeId) {
      onChangeFilter({ ...fitFilter, makeId: null, modelId: null });
      return;
    }
    const mk = taxonomy?.makes.find((m) => m.id === makeId);
    onChangeFilter({
      ...fitFilter,
      originId: mk ? mk.origin_id : fitFilter.originId,
      makeId,
      modelId: null,
    });
  }

  function resetBoard() {
    onChangePartType(null);
    onChangeFilter({
      ...fitFilter,
      originId: null,
      makeId: null,
      modelId: null,
    });
  }

  const selectedOrigin = taxonomy.origins.find((o) => o.id === fitFilter.originId) ?? null;
  const selectedMake = taxonomy.makes.find((m) => m.id === fitFilter.makeId) ?? null;

  return (
    <div className="bg-white rounded-2xl ring-1 ring-slate-200/90 shadow-2xs p-3.5 space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-extrabold text-slate-900">
              {t(lang, 'Spare Parts', 'قطع الغيار')}
            </h3>
            <p className="text-[10px] text-slate-500">
              {t(
                lang,
                'Pick a spare part type, origin, or brand trademark to view attached parts in stock',
                'اختر نوع القطعة أو بلد الصنع أو شعار الشركة لعرض قطع الغيار المتوفرة'
              )}
            </p>
          </div>
        </div>
        {hasSelection && (
          <button
            type="button"
            onClick={resetBoard}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition"
          >
            <RotateCcw className="w-3 h-3" />
            {t(lang, 'Reset', 'إعادة ضبط')}
          </button>
        )}
      </div>

      {/* ROW 1: Spare Parts Categories with General Photos */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {t(lang, '1. Spare Parts', '1. قطع الغيار')}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          <button
            type="button"
            onClick={() => onChangePartType(null)}
            className={`flex flex-col items-center justify-center gap-1 p-2 rounded-xl border text-center transition ${
              partType === null
                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                : 'bg-slate-50/70 text-slate-700 border-slate-200 hover:bg-white hover:border-blue-300'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-blue-500/15 flex items-center justify-center">
              <PackageCheck className={`w-5 h-5 ${partType === null ? 'text-blue-300' : 'text-blue-600'}`} />
            </div>
            <span className="text-[11px] font-bold leading-tight">
              {t(lang, 'All Parts', 'كل القطع')}
            </span>
            <span
              className={`text-[10px] font-bold tabular-nums px-1.5 py-0.2 rounded-full ${
                partType === null ? 'bg-white/15 text-white' : 'bg-slate-200/70 text-slate-600'
              }`}
            >
              {vehicleFilteredParts.length}
            </span>
          </button>

          {SPARE_PART_CATEGORIES.map((cat) => {
            const active = partType === cat.key;
            const count = categoryCounts[cat.key];
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => onChangePartType(active ? null : cat.key)}
                className={`flex flex-col items-center justify-center gap-1 p-2 rounded-xl border text-center transition ${
                  active
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm ring-2 ring-blue-500/25'
                    : count > 0
                      ? 'bg-white text-slate-800 border-slate-200 hover:border-blue-400 hover:shadow-2xs'
                      : 'bg-slate-50/50 text-slate-400 border-slate-200/70 hover:bg-white hover:text-slate-600'
                }`}
              >
                <PartIllustration kind={cat.visualKind} size={40} className="shrink-0" />
                <span className="text-[11px] font-bold leading-tight line-clamp-1">
                  {lang === 'ar' ? cat.labelAr : cat.labelEn}
                </span>
                <span
                  className={`text-[10px] font-bold tabular-nums px-1.5 rounded-full ${
                    active
                      ? 'bg-white/20 text-white'
                      : count > 0
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ROW 2: Make / Origin (American, Korean, Chinese, European, German, Japanese) */}
      <div className="space-y-1.5 pt-1 border-t border-slate-100">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
          <Globe2 className="w-3 h-3 text-blue-500" />
          {t(lang, '2. Make / Origin', '2. بلد الصنع')}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => selectOrigin(null)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              fitFilter.originId === null
                ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white hover:border-blue-300'
            }`}
          >
            {t(lang, 'All Trademarks', 'جميع العلامات')}
          </button>
          {taxonomy.origins.map((o) => {
            const active = fitFilter.originId === o.id;
            const originBrandCount = taxonomy.makes.filter((m) => m.origin_id === o.id).length;
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => selectOrigin(active ? null : o.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition inline-flex items-center gap-1.5 ${
                  active
                    ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50/40'
                }`}
              >
                <span>{lang === 'ar' ? o.name_ar : o.name_en}</span>
                <span
                  className={`text-[10px] px-1.5 rounded-full tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {originBrandCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ROW 3: Brand Trademarks (Logos) with Live Attached Spare-Part Availability */}
      <div className="space-y-1.5 pt-1 border-t border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {selectedOrigin
              ? t(
                  lang,
                  `3. Trademarks — ${selectedOrigin.name_en} (${visibleMakes.length})`,
                  `3. العلامات التجارية — ${selectedOrigin.name_ar} (${visibleMakes.length})`
                )
              : t(
                  lang,
                  `3. All Trademarks of Brands (${visibleMakes.length})`,
                  `3. جميع العلامات التجارية (${visibleMakes.length})`
                )}
          </div>
          {selectedMake && (
            <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
              {t(lang, 'Showing parts for:', 'عرض قطع:')}{' '}
              {lang === 'ar' ? selectedMake.name_ar : selectedMake.name_en}
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 xl:grid-cols-8 gap-2 max-h-48 overflow-y-auto pe-0.5">
          {visibleMakes.map((mk) => {
            const active = fitFilter.makeId === mk.id;
            const stats = makeStats[mk.id] ?? { total: 0, inStock: 0, directCount: 0 };
            const available = stats.inStock > 0;
            return (
              <button
                key={mk.id}
                type="button"
                onClick={() => selectMake(mk.id)}
                className={`relative flex flex-col items-center justify-between gap-1 p-2 rounded-xl border transition text-center ${
                  active
                    ? 'bg-blue-50 border-blue-600 ring-2 ring-blue-500/25 shadow-xs'
                    : available
                      ? 'bg-white border-slate-200 hover:border-blue-400 hover:shadow-2xs'
                      : 'bg-slate-50/70 border-slate-200/70 opacity-75 hover:opacity-100 hover:bg-white'
                }`}
              >
                <div className="w-11 h-11 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center p-1">
                  <BrandLogo name={mk.name_en} size={36} />
                </div>
                <div className="text-[11px] font-bold text-slate-900 leading-tight truncate w-full">
                  {lang === 'ar' ? mk.name_ar : mk.name_en}
                </div>
                <div
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9.5px] font-bold tabular-nums ${
                    available
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80'
                      : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {available && <CheckCircle2 className="w-2.5 h-2.5" />}
                  {available
                    ? t(lang, `${stats.inStock} avail.`, `${stats.inStock} متوفر`)
                    : t(lang, '0 parts', '0 قطع')}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
