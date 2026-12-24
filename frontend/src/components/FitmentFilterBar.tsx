import { useState } from 'react';
import { Car, ChevronDown, ChevronUp, Compass, Filter, RotateCcw } from 'lucide-react';
import { t } from '../lib/i18n';
import { ItemFitment, Lang, TaxonomyData } from '../types';

export interface FitmentFilterState {
  originId: number | null;
  partSystemId: number | null;
  partSubsystemId: number | null;
  makeId: number | null;
  modelId: number | null;
  year: number | null;
  partGrade: string;
  includeUniversal: boolean;
}

export const EMPTY_FITMENT_FILTER: FitmentFilterState = {
  originId: null,
  partSystemId: null,
  partSubsystemId: null,
  makeId: null,
  modelId: null,
  year: null,
  partGrade: '',
  includeUniversal: true,
};

export function hasActiveFitmentFilter(f: FitmentFilterState): boolean {
  return Boolean(f.originId || f.partSystemId || f.partSubsystemId || f.makeId || f.modelId || f.year || f.partGrade);
}

export function matchesFitmentFilter(
  item: {
    item_type?: string;
    part_system_id?: number | null;
    part_subsystem_id?: number | null;
    part_grade?: string;
    is_universal?: boolean;
    fitments?: ItemFitment[];
  },
  f: FitmentFilterState,
  taxonomy?: TaxonomyData | null,
): boolean {
  if (f.partSystemId && item.part_system_id !== f.partSystemId) return false;
  if (f.partSubsystemId && item.part_subsystem_id !== f.partSubsystemId) return false;
  if (f.partGrade && (item.part_grade || 'oem') !== f.partGrade) return false;
  const hasVehicle = Boolean(f.originId || f.makeId || f.modelId || f.year);
  if (!hasVehicle) return true;
  if (item.item_type === 'service') return true;
  if (item.is_universal) return f.includeUniversal;

  let effMakeId = f.makeId;
  let effOriginId = f.originId;
  if (f.modelId !== null && effMakeId === null && taxonomy) {
    const md = taxonomy.models.find((m) => m.id === f.modelId);
    if (md) effMakeId = md.make_id;
  }
  if (effMakeId !== null && effOriginId === null && taxonomy) {
    const mk = taxonomy.makes.find((m) => m.id === effMakeId);
    if (mk) effOriginId = mk.origin_id;
  }

  const fitments = item.fitments ?? [];
  for (const fit of fitments) {
    if (effOriginId !== null && fit.origin_id !== effOriginId) continue;
    if (effMakeId !== null) {
      const isOriginWide = fit.make_id === null && effOriginId !== null && fit.origin_id === effOriginId;
      if (fit.make_id !== effMakeId && !isOriginWide) continue;
    }
    if (f.modelId !== null) {
      const isMakeWide = fit.model_id === null && effMakeId !== null && fit.make_id === effMakeId;
      const isOriginWide =
        fit.model_id === null && fit.make_id === null && effOriginId !== null && fit.origin_id === effOriginId;
      if (fit.model_id !== f.modelId && !isMakeWide && !isOriginWide) continue;
    }
    if (f.year !== null) {
      if (fit.year_from !== null && f.year < fit.year_from) continue;
      if (fit.year_to !== null && f.year > fit.year_to) continue;
    }
    return true;
  }
  return false;
}

export function formatFitmentBadge(fit: ItemFitment, lang: Lang): string {
  const parts: string[] = [];
  const mk = lang === 'ar' ? fit.make_name_ar || fit.make_name_en : fit.make_name_en;
  const md = lang === 'ar' ? fit.model_name_ar || fit.model_name_en : fit.model_name_en;
  const og = lang === 'ar' ? fit.origin_name_ar || fit.origin_name_en : fit.origin_name_en;
  if (mk) parts.push(mk);
  else if (og) parts.push(og);
  if (md) parts.push(md);
  if (fit.year_from && fit.year_to) {
    parts.push(fit.year_from === fit.year_to ? String(fit.year_from) : `${fit.year_from}–${fit.year_to}`);
  } else if (fit.year_from) {
    parts.push(`${fit.year_from}+`);
  }
  return parts.join(' ');
}

export function trPartGrade(grade: string, lang: Lang): string {
  const map: Record<string, [string, string]> = {
    oem: ['OEM Genuine', 'أصلي وكالة'],
    aftermarket: ['Aftermarket', 'تجاري / بديل'],
    used: ['Used', 'مستعمل'],
    universal: ['Universal', 'عام'],
  };
  const pair = map[grade];
  if (!pair) return grade;
  return lang === 'ar' ? pair[1] : pair[0];
}

interface Props {
  lang: Lang;
  taxonomy: TaxonomyData | null;
  value: FitmentFilterState;
  onChange: (next: FitmentFilterState) => void;
  compact?: boolean;
  showGrade?: boolean;
  defaultBrowseOpen?: boolean;
}

export function FitmentFilterBar({
  lang,
  taxonomy,
  value,
  onChange,
  compact = false,
  showGrade = false,
  defaultBrowseOpen = false,
}: Props) {
  const [browseOpen, setBrowseOpen] = useState(defaultBrowseOpen);
  const [browseOrder, setBrowseOrder] = useState<'origin_first' | 'year_first'>('origin_first');

  if (!taxonomy) return null;

  const filteredMakes = value.originId
    ? taxonomy.makes.filter((m) => m.origin_id === value.originId)
    : taxonomy.makes;

  const filteredModels = value.makeId
    ? taxonomy.models.filter((md) => md.make_id === value.makeId)
    : value.originId
      ? taxonomy.models.filter((md) => filteredMakes.some((m) => m.id === md.make_id))
      : taxonomy.models;

  function setOrigin(originId: number | null) {
    const nextMake = value.makeId && originId
      ? (taxonomy?.makes.find((m) => m.id === value.makeId)?.origin_id === originId ? value.makeId : null)
      : value.makeId;
    const nextModel = nextMake === value.makeId ? value.modelId : null;
    onChange({ ...value, originId, makeId: nextMake, modelId: nextModel });
  }

  function setMake(makeId: number | null) {
    const mk = makeId ? taxonomy?.makes.find((m) => m.id === makeId) : null;
    const nextModel = value.modelId && makeId
      ? (taxonomy?.models.find((md) => md.id === value.modelId)?.make_id === makeId ? value.modelId : null)
      : makeId ? null : value.modelId;
    onChange({
      ...value,
      originId: mk ? mk.origin_id : value.originId,
      makeId,
      modelId: nextModel,
    });
  }

  function setModel(modelId: number | null) {
    const md = modelId ? taxonomy?.models.find((m) => m.id === modelId) : null;
    const mk = md ? taxonomy?.makes.find((m) => m.id === md.make_id) : null;
    onChange({
      ...value,
      originId: mk ? mk.origin_id : value.originId,
      makeId: mk ? mk.id : value.makeId,
      modelId,
    });
  }

  const active = hasActiveFitmentFilter(value);

  return (
    <div className={`bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-2xs ${compact ? 'p-2.5' : 'p-3.5'} space-y-2.5`}>
      {/* Top Row: Faceted Dropdowns (Any Order) */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 pe-1">
          <Car className="w-3.5 h-3.5 text-blue-600" />
          <span>{t(lang, 'Vehicle & Part Filter', 'فلتر السيارة والقطعة')}</span>
        </div>

        {/* Origin / Country */}
        <select
          value={value.originId ?? ''}
          onChange={(e) => setOrigin(e.target.value ? Number(e.target.value) : null)}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        >
          <option value="">{t(lang, 'Origin: All', 'المنشأ: الكل')}</option>
          {taxonomy.origins.map((o) => (
            <option key={o.id} value={o.id}>
              {lang === 'ar' ? o.name_ar : o.name_en}
            </option>
          ))}
        </select>

        {/* Part System */}
        <select
          value={value.partSystemId ?? ''}
          onChange={(e) => {
            const nextSys = e.target.value ? Number(e.target.value) : null;
            const curSub = value.partSubsystemId
              ? taxonomy.part_subsystems?.find((s) => s.id === value.partSubsystemId)
              : null;
            const keepSub = !nextSys || !curSub || curSub.part_system_id === nextSys;
            onChange({ ...value, partSystemId: nextSys, partSubsystemId: keepSub ? value.partSubsystemId : null });
          }}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        >
          <option value="">{t(lang, 'System: All', 'القسم: الكل')}</option>
          {taxonomy.part_systems.map((ps) => (
            <option key={ps.id} value={ps.id}>
              {lang === 'ar' ? ps.name_ar : ps.name_en}
            </option>
          ))}
        </select>

        {/* Sub-Assembly */}
        {(taxonomy.part_subsystems?.length ?? 0) > 0 && (
          <select
            value={value.partSubsystemId ?? ''}
            onChange={(e) => {
              const nextSubId = e.target.value ? Number(e.target.value) : null;
              const subObj = nextSubId ? taxonomy.part_subsystems.find((s) => s.id === nextSubId) : null;
              onChange({
                ...value,
                partSubsystemId: nextSubId,
                partSystemId: subObj ? subObj.part_system_id : value.partSystemId,
              });
            }}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          >
            <option value="">{t(lang, 'Component: All', 'الجزء الفرعي: الكل')}</option>
            {(value.partSystemId
              ? taxonomy.part_subsystems.filter((s) => s.part_system_id === value.partSystemId)
              : taxonomy.part_subsystems
            ).map((sub) => (
              <option key={sub.id} value={sub.id}>
                {lang === 'ar' ? sub.name_ar : sub.name_en}
              </option>
            ))}
          </select>
        )}

        {/* Make */}
        <select
          value={value.makeId ?? ''}
          onChange={(e) => setMake(e.target.value ? Number(e.target.value) : null)}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        >
          <option value="">{t(lang, 'Make: All', 'الشركة: الكل')}</option>
          {filteredMakes.map((m) => (
            <option key={m.id} value={m.id}>
              {lang === 'ar' ? m.name_ar : m.name_en}
            </option>
          ))}
        </select>

        {/* Model */}
        <select
          value={value.modelId ?? ''}
          onChange={(e) => setModel(e.target.value ? Number(e.target.value) : null)}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        >
          <option value="">{t(lang, 'Model: All', 'الموديل: الكل')}</option>
          {filteredModels.map((md) => (
            <option key={md.id} value={md.id}>
              {lang === 'ar' ? md.name_ar : md.name_en}
            </option>
          ))}
        </select>

        {/* Year */}
        <select
          value={value.year ?? ''}
          onChange={(e) => onChange({ ...value, year: e.target.value ? Number(e.target.value) : null })}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 tabular-nums"
        >
          <option value="">{t(lang, 'Year: All', 'السنة: الكل')}</option>
          {taxonomy.years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>

        {/* Optional Grade Filter */}
        {showGrade && (
          <select
            value={value.partGrade}
            onChange={(e) => onChange({ ...value, partGrade: e.target.value })}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          >
            <option value="">{t(lang, 'Grade: All', 'النوع: الكل')}</option>
            <option value="oem">{trPartGrade('oem', lang)}</option>
            <option value="aftermarket">{trPartGrade('aftermarket', lang)}</option>
            <option value="used">{trPartGrade('used', lang)}</option>
            <option value="universal">{trPartGrade('universal', lang)}</option>
          </select>
        )}

        <div className="ms-auto flex items-center gap-1.5">
          {active && (
            <label className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200">
              <input
                type="checkbox"
                checked={value.includeUniversal}
                onChange={(e) => onChange({ ...value, includeUniversal: e.target.checked })}
              />
              <span>{t(lang, '+ Universal', '+ عام')}</span>
            </label>
          )}
          <button
            type="button"
            onClick={() => setBrowseOpen((o) => !o)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition ${
              browseOpen ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>{t(lang, 'Quick Tiles', 'تصفح سريع')}</span>
            {browseOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
          {active && (
            <button
              type="button"
              onClick={() => onChange({ ...EMPTY_FITMENT_FILTER, includeUniversal: value.includeUniversal })}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-red-50 text-red-600 hover:bg-red-100 transition"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{t(lang, 'Reset', 'مسح')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Guided Touch-Tile Drill-Down (Origin→System→Make→Model→Year OR Year→Make→Model→System) */}
      {browseOpen && (
        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <Filter className="w-3 h-3 text-blue-600" />
              <span>{t(lang, 'Browse Order:', 'ترتيب التصفح:')}</span>
            </div>
            <div className="inline-flex p-0.5 rounded-lg bg-slate-100 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setBrowseOrder('origin_first')}
                className={`px-2.5 py-1 rounded-md transition ${
                  browseOrder === 'origin_first' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                }`}
              >
                {t(lang, 'Origin → System → Make → Year', 'المنشأ ← القسم ← الشركة ← السنة')}
              </button>
              <button
                type="button"
                onClick={() => setBrowseOrder('year_first')}
                className={`px-2.5 py-1 rounded-md transition ${
                  browseOrder === 'year_first' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                }`}
              >
                {t(lang, 'Year → Make → Model → System', 'السنة ← الشركة ← الموديل ← القسم')}
              </button>
            </div>
          </div>

          {browseOrder === 'origin_first' ? (
            <div className="space-y-2">
              {/* Step 1: Origins */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 w-16 shrink-0">
                  {t(lang, '1. Origin', '1. المنشأ')}
                </span>
                {taxonomy.origins.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setOrigin(value.originId === o.id ? null : o.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                      value.originId === o.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
                    }`}
                  >
                    {lang === 'ar' ? o.name_ar : o.name_en}
                  </button>
                ))}
              </div>

              {/* Step 2: Part Systems */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 w-16 shrink-0">
                  {t(lang, '2. System', '2. القسم')}
                </span>
                {taxonomy.part_systems.map((ps) => (
                  <button
                    key={ps.id}
                    type="button"
                    onClick={() => {
                      const nextSys = value.partSystemId === ps.id ? null : ps.id;
                      const curSub = value.partSubsystemId
                        ? taxonomy.part_subsystems?.find((s) => s.id === value.partSubsystemId)
                        : null;
                      const keepSub = Boolean(nextSys && curSub && curSub.part_system_id === nextSys);
                      onChange({ ...value, partSystemId: nextSys, partSubsystemId: keepSub ? value.partSubsystemId : null });
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                      value.partSystemId === ps.id
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
                    }`}
                  >
                    {lang === 'ar' ? ps.name_ar : ps.name_en}
                  </button>
                ))}
              </div>

              {/* Step 3: Makes */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 w-16 shrink-0">
                  {t(lang, '3. Make', '3. الشركة')}
                </span>
                {filteredMakes.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMake(value.makeId === m.id ? null : m.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                      value.makeId === m.id
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
                    }`}
                  >
                    {lang === 'ar' ? m.name_ar : m.name_en}
                  </button>
                ))}
              </div>

              {/* Step 4: Models (when make selected) & Years */}
              {value.makeId && filteredModels.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 w-16 shrink-0">
                    {t(lang, '4. Model', '4. الموديل')}
                  </span>
                  {filteredModels.map((md) => (
                    <button
                      key={md.id}
                      type="button"
                      onClick={() => setModel(value.modelId === md.id ? null : md.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                        value.modelId === md.id
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
                      }`}
                    >
                      {lang === 'ar' ? md.name_ar : md.name_en}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 w-16 shrink-0">
                  {t(lang, 'Year', 'السنة')}
                </span>
                {taxonomy.years.slice(0, 12).map((y) => (
                  <button
                    key={y}
                    type="button"
                    onClick={() => onChange({ ...value, year: value.year === y ? null : y })}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold tabular-nums border transition ${
                      value.year === y
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-white'
                    }`}
                  >
                    {y}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {/* Reverse Order: 1. Year → 2. Make → 3. Model → 4. Part System */}
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 w-16 shrink-0">
                  {t(lang, '1. Year', '1. السنة')}
                </span>
                {taxonomy.years.slice(0, 12).map((y) => (
                  <button
                    key={y}
                    type="button"
                    onClick={() => onChange({ ...value, year: value.year === y ? null : y })}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold tabular-nums border transition ${
                      value.year === y
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-white'
                    }`}
                  >
                    {y}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 w-16 shrink-0">
                  {t(lang, '2. Make', '2. الشركة')}
                </span>
                {filteredMakes.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMake(value.makeId === m.id ? null : m.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                      value.makeId === m.id
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
                    }`}
                  >
                    {lang === 'ar' ? m.name_ar : m.name_en}
                  </button>
                ))}
              </div>

              {value.makeId && filteredModels.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 w-16 shrink-0">
                    {t(lang, '3. Model', '3. الموديل')}
                  </span>
                  {filteredModels.map((md) => (
                    <button
                      key={md.id}
                      type="button"
                      onClick={() => setModel(value.modelId === md.id ? null : md.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                        value.modelId === md.id
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
                      }`}
                    >
                      {lang === 'ar' ? md.name_ar : md.name_en}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 w-16 shrink-0">
                  {t(lang, '4. System', '4. القسم')}
                </span>
                {taxonomy.part_systems.map((ps) => (
                  <button
                    key={ps.id}
                    type="button"
                    onClick={() => {
                      const nextSys = value.partSystemId === ps.id ? null : ps.id;
                      const curSub = value.partSubsystemId
                        ? taxonomy.part_subsystems?.find((s) => s.id === value.partSubsystemId)
                        : null;
                      const keepSub = Boolean(nextSys && curSub && curSub.part_system_id === nextSys);
                      onChange({ ...value, partSystemId: nextSys, partSubsystemId: keepSub ? value.partSubsystemId : null });
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                      value.partSystemId === ps.id
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
                    }`}
                  >
                    {lang === 'ar' ? ps.name_ar : ps.name_en}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
