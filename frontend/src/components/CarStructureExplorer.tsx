import { useEffect, useMemo, useState } from 'react';
import { Car, Check, Cog, Gauge, Layers, MapPin, Plus, RotateCcw, Wrench, X } from 'lucide-react';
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
import { CatalogItem, DiagramView, Lang, PartSubsystem, TaxonomyData } from '../types';
import { FitmentFilterState, matchesFitmentFilter } from './FitmentFilterBar';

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

// Pin badge colours per zone tone (SVG fills)
const TONE_FILL = { ok: '#10b981', warn: '#f59e0b', out: '#ef4444' } as const;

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

interface HotspotCoord {
  key: string;
  x: number;
  y: number;
  labelX?: number;
  labelY?: number;
  shortEn: string;
  shortAr: string;
}

const VIEW_TABS: { key: DiagramView; labelEn: string; labelAr: string; icon: typeof Car }[] = [
  { key: 'exterior', labelEn: 'Exterior & Body', labelAr: 'الخارجية والبودي', icon: Car },
  { key: 'interior', labelEn: 'Interior & Cabin', labelAr: 'المقصورة والداخلية', icon: Gauge },
  { key: 'engine', labelEn: 'Engine Structure', labelAr: 'هيكل المحرك', icon: Cog },
  { key: 'chassis', labelEn: 'Chassis, Gear & Brakes', labelAr: 'الشاصي والقير والفرامل', icon: Wrench },
];

const HOTSPOTS: Record<DiagramView, HotspotCoord[]> = {
  exterior: [
    { key: 'ext_grille_bumper', x: 76, y: 162, shortEn: 'Grille / Bumper', shortAr: 'الشبك والصدام' },
    { key: 'ext_headlights', x: 108, y: 124, shortEn: 'Headlights', shortAr: 'المصابيح' },
    { key: 'ext_hood_fenders', x: 256, y: 138, shortEn: 'Hood & Doors', shortAr: 'الكبوت والأبواب' },
    { key: 'ext_mirrors_glass', x: 224, y: 84, shortEn: 'Mirrors & Glass', shortAr: 'المرايا والزجاج' },
    { key: 'ext_rear_tail', x: 438, y: 136, shortEn: 'Rear & Taillights', shortAr: 'الخلفية والأسطبات' },
  ],
  interior: [
    { key: 'int_dashboard', x: 260, y: 66, shortEn: 'Dashboard', shortAr: 'الطبلون' },
    { key: 'int_steering', x: 175, y: 84, shortEn: 'Steering / Airbag', shortAr: 'الدركسون' },
    { key: 'int_ac_vents', x: 342, y: 86, shortEn: 'Cabin AC / Blower', shortAr: 'مكيف المقصورة' },
    { key: 'int_switches', x: 112, y: 144, shortEn: 'Door Switches', shortAr: 'مفاتيح الأبواب' },
    { key: 'int_seats_trim', x: 260, y: 168, shortEn: 'Seats & Console', shortAr: 'المقاعد والديكور' },
  ],
  engine: [
    { key: 'eng_cooling', x: 260, y: 46, shortEn: 'Radiator & Cooling', shortAr: 'التبريد والرديتر' },
    { key: 'eng_block_head', x: 260, y: 116, shortEn: 'Cylinder Head', shortAr: 'رأس المحرك' },
    { key: 'eng_ignition_fuel', x: 260, y: 176, shortEn: 'Plugs & Coils', shortAr: 'البواجي والكويلات' },
    { key: 'eng_oil_filters', x: 145, y: 158, shortEn: 'Oil & Filters', shortAr: 'الزيوت والفلاتر' },
    { key: 'eng_belts_timing', x: 142, y: 82, shortEn: 'Belts & Intake', shortAr: 'السيور والهواء' },
    { key: 'eng_electrical_start', x: 388, y: 82, shortEn: 'Battery & Alternator', shortAr: 'البطارية والدينمو' },
    { key: 'eng_ac_compressor', x: 384, y: 162, shortEn: 'AC Compressor', shortAr: 'كمبروسر المكيف' },
  ],
  chassis: [
    { key: 'chs_brakes_front', x: 120, y: 66, shortEn: 'Front Brakes', shortAr: 'فرامل أمامية' },
    { key: 'chs_steering_rack', x: 156, y: 124, shortEn: 'Steering Rack', shortAr: 'دودة الدركسون' },
    { key: 'chs_suspension', x: 132, y: 184, shortEn: 'Suspension / Arms', shortAr: 'المقصات والتعليق' },
    { key: 'chs_transmission', x: 262, y: 124, shortEn: 'Gearbox / Trans.', shortAr: 'القير وناقل الحركة' },
    { key: 'chs_axles_wheels', x: 374, y: 124, shortEn: 'Axles & Hubs', shortAr: 'العكوس والفلنجات' },
    { key: 'chs_brakes_rear', x: 404, y: 184, shortEn: 'Rear Brakes', shortAr: 'فرامل خلفية' },
  ],
};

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

  const [view, setView] = useState<DiagramView>(activeSubObj?.diagram_view ?? 'exterior');
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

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
    const map: Record<DiagramView, number> = { exterior: 0, interior: 0, engine: 0, chassis: 0 };
    for (const sub of taxonomy?.part_subsystems ?? []) {
      map[sub.diagram_view] = (map[sub.diagram_view] ?? 0) + (statsBySubsystemId[sub.id]?.inStock ?? 0);
    }
    return map;
  }, [taxonomy, statsBySubsystemId]);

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
    () => (taxonomy?.part_subsystems ?? []).filter((s) => s.diagram_view === view),
    [taxonomy, view]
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

  if (!taxonomy) return null;

  const currentHotspots = HOTSPOTS[view];

  return (
    <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 text-white rounded-2xl p-3.5 shadow-lg ring-1 ring-slate-700/80 space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-extrabold tracking-tight text-white">
              {t(lang, 'Interactive Car Structure', 'هيكل السيارة التفاعلي')}
            </h3>
            <p className="text-[10px] text-slate-400">
              {t(
                lang,
                'Click any zone on the car, cabin, engine, or chassis to filter matching parts',
                'اضغط على أي جزء في الهيكل أو المقصورة أو المحرك أو الشاصي لتصفية القطع المطابقة'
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

      {/* 4 Structure View Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {VIEW_TABS.map((tab) => {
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

      {/* Interactive SVG Diagram + Clickable Sub-Assembly List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        {/* Left/Main: Interactive SVG Schematic */}
        <div className="lg:col-span-7 bg-slate-950/70 rounded-xl ring-1 ring-slate-800 p-2.5 flex flex-col justify-between relative overflow-hidden">
          <svg
            viewBox="0 0 520 235"
            className="w-full h-52 sm:h-56 select-none"
            role="img"
            aria-label={t(lang, 'Car structure diagram', 'مخطط هيكل السيارة')}
          >
            <defs>
              <pattern id="carGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1e293b" strokeWidth="0.7" />
              </pattern>
              <linearGradient id="carBodyGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#334155" />
                <stop offset="100%" stopColor="#1e293b" />
              </linearGradient>
            </defs>
            <rect x="0" y="0" width="520" height="235" fill="url(#carGrid)" rx="10" />

            {/* VIEW 1: EXTERIOR SIDE PROFILE */}
            {view === 'exterior' && (
              <g>
                {/* Ground shadow */}
                <ellipse cx="260" cy="198" rx="205" ry="10" fill="#0f172a" />
                {/* Car Body Silhouette */}
                <path
                  d="M 65 162 L 72 134 C 78 118 102 110 144 105 L 194 68 C 212 56 244 52 292 52 L 352 54 C 384 56 410 76 434 104 L 456 112 C 466 116 470 128 468 148 L 464 166 L 424 168 A 34 34 0 0 0 356 168 L 166 168 A 34 34 0 0 0 98 168 Z"
                  fill="url(#carBodyGrad)"
                  stroke="#64748b"
                  strokeWidth="2.2"
                />
                {/* Windshield & Side Windows */}
                <path
                  d="M 164 104 L 204 72 C 218 62 242 60 284 60 L 284 104 Z"
                  fill="#0f172a"
                  stroke="#38bdf8"
                  strokeWidth="1.4"
                  opacity="0.85"
                />
                <path
                  d="M 294 60 L 348 62 C 374 64 394 80 412 104 L 294 104 Z"
                  fill="#0f172a"
                  stroke="#38bdf8"
                  strokeWidth="1.4"
                  opacity="0.85"
                />
                {/* Door seam & handle */}
                <line x1="288" y1="104" x2="288" y2="164" stroke="#475569" strokeWidth="1.5" />
                <line x1="176" y1="106" x2="176" y2="164" stroke="#475569" strokeWidth="1.2" />
                <rect x="248" y="118" width="22" height="5" rx="2.5" fill="#94a3b8" />
                <rect x="336" y="118" width="22" height="5" rx="2.5" fill="#94a3b8" />
                {/* Headlight & Taillight */}
                <path d="M 76 130 L 116 122 L 108 138 L 74 140 Z" fill="#fef08a" opacity="0.9" />
                <path d="M 442 114 L 466 120 L 466 138 L 440 136 Z" fill="#f87171" opacity="0.9" />
                {/* Grille */}
                <rect x="64" y="142" width="16" height="22" rx="4" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.2" />
                {/* Wheels */}
                <g>
                  <circle cx="132" cy="168" r="28" fill="#0f172a" stroke="#94a3b8" strokeWidth="3" />
                  <circle cx="132" cy="168" r="15" fill="#334155" stroke="#cbd5e1" strokeWidth="1.5" />
                  <circle cx="132" cy="168" r="5" fill="#94a3b8" />
                  <circle cx="390" cy="168" r="28" fill="#0f172a" stroke="#94a3b8" strokeWidth="3" />
                  <circle cx="390" cy="168" r="15" fill="#334155" stroke="#cbd5e1" strokeWidth="1.5" />
                  <circle cx="390" cy="168" r="5" fill="#94a3b8" />
                </g>
              </g>
            )}

            {/* VIEW 2: INTERIOR CABIN TOP-DOWN */}
            {view === 'interior' && (
              <g>
                {/* Outer cabin frame */}
                <rect x="92" y="24" width="336" height="190" rx="46" fill="url(#carBodyGrad)" stroke="#64748b" strokeWidth="2.2" />
                {/* Windshield curve */}
                <path d="M 122 50 Q 260 28 398 50 L 386 72 Q 260 54 134 72 Z" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.4" />
                {/* Dashboard bar */}
                <rect x="128" y="64" width="264" height="28" rx="8" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
                {/* Steering wheel */}
                <circle cx="176" cy="96" r="18" fill="none" stroke="#e2e8f0" strokeWidth="4" />
                <circle cx="176" cy="96" r="6" fill="#475569" />
                {/* Center infotainment & AC console */}
                <rect x="234" y="72" width="52" height="110" rx="8" fill="#0f172a" stroke="#475569" strokeWidth="1.5" />
                <rect x="242" y="78" width="36" height="22" rx="4" fill="#1d4ed8" opacity="0.6" />
                {/* Front Seats */}
                <rect x="142" y="126" width="66" height="66" rx="14" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" />
                <rect x="312" y="126" width="66" height="66" rx="14" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" />
                {/* Door switch panels */}
                <rect x="98" y="116" width="16" height="58" rx="5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.2" />
                <rect x="406" y="116" width="16" height="58" rx="5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.2" />
              </g>
            )}

            {/* VIEW 3: ENGINE STRUCTURE EXPLODED */}
            {view === 'engine' && (
              <g>
                {/* Engine Bay Outline */}
                <rect x="64" y="20" width="392" height="195" rx="20" fill="#0f172a" stroke="#475569" strokeWidth="2" strokeDasharray="6 4" />
                {/* Radiator / Cooling top */}
                <rect x="150" y="30" width="220" height="28" rx="6" fill="#1e3a5f" stroke="#38bdf8" strokeWidth="1.8" />
                <line x1="165" y1="38" x2="355" y2="38" stroke="#38bdf8" strokeWidth="1" opacity="0.6" />
                <line x1="165" y1="46" x2="355" y2="46" stroke="#38bdf8" strokeWidth="1" opacity="0.6" />
                {/* Main Engine Block & Cylinder Head */}
                <rect x="196" y="76" width="128" height="84" rx="12" fill="url(#carBodyGrad)" stroke="#cbd5e1" strokeWidth="2.2" />
                {/* 4 Cylinders / Coils */}
                {[214, 240, 266, 292].map((cx) => (
                  <g key={cx}>
                    <circle cx={cx} cy="118" r="10" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.5" />
                    <circle cx={cx} cy="118" r="3.5" fill="#f59e0b" />
                  </g>
                ))}
                {/* Belts & Air Intake (Left) */}
                <rect x="86" y="56" width="84" height="52" rx="10" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.6" />
                <circle cx="114" cy="82" r="12" fill="none" stroke="#cbd5e1" strokeWidth="2" />
                <circle cx="148" cy="82" r="8" fill="none" stroke="#cbd5e1" strokeWidth="2" />
                {/* Oil Filter & Sump (Bottom Left) */}
                <rect x="92" y="132" width="76" height="54" rx="10" fill="#1e293b" stroke="#f59e0b" strokeWidth="1.6" />
                {/* Battery & Alternator (Top Right) */}
                <rect x="350" y="56" width="84" height="52" rx="8" fill="#1e293b" stroke="#ef4444" strokeWidth="1.6" />
                <text x="372" y="88" fill="#f87171" fontSize="14" fontWeight="bold">+</text>
                <text x="406" y="88" fill="#94a3b8" fontSize="14" fontWeight="bold">-</text>
                {/* AC Compressor (Bottom Right) */}
                <rect x="348" y="134" width="84" height="52" rx="10" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.6" />
                {/* Ignition / Fuel Rail (Bottom Center) */}
                <rect x="196" y="172" width="128" height="28" rx="6" fill="#1e293b" stroke="#a78bfa" strokeWidth="1.6" />
                {/* Coolant hoses */}
                <path d="M 225 58 L 225 76 M 295 58 L 295 76" stroke="#38bdf8" strokeWidth="3" />
              </g>
            )}

            {/* VIEW 4: CHASSIS, GEAR & BRAKES X-RAY */}
            {view === 'chassis' && (
              <g>
                {/* Car Ghost Outline */}
                <rect x="78" y="34" width="364" height="168" rx="44" fill="none" stroke="#334155" strokeWidth="2" strokeDasharray="5 4" />
                {/* Frame Rails */}
                <line x1="120" y1="84" x2="404" y2="84" stroke="#64748b" strokeWidth="5" strokeLinecap="round" />
                <line x1="120" y1="152" x2="404" y2="152" stroke="#64748b" strokeWidth="5" strokeLinecap="round" />
                {/* Front & Rear Axles */}
                <line x1="128" y1="54" x2="128" y2="184" stroke="#94a3b8" strokeWidth="6" />
                <line x1="396" y1="54" x2="396" y2="184" stroke="#94a3b8" strokeWidth="6" />
                {/* Driveshaft */}
                <line x1="168" y1="118" x2="396" y2="118" stroke="#cbd5e1" strokeWidth="6" />
                {/* Gearbox / Transmission center */}
                <rect x="220" y="96" width="88" height="44" rx="10" fill="url(#carBodyGrad)" stroke="#38bdf8" strokeWidth="2" />
                {/* Steering Rack */}
                <rect x="144" y="88" width="20" height="60" rx="5" fill="#334155" stroke="#f59e0b" strokeWidth="1.6" />
                {/* Rear Differential */}
                <circle cx="384" cy="118" r="18" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" />
                {/* 4 Wheels + Brake Rotors */}
                {[
                  [128, 52],
                  [128, 184],
                  [396, 52],
                  [396, 184],
                ].map(([wx, wy], i) => (
                  <g key={i}>
                    <rect x={wx - 24} y={wy - 12} width="48" height="24" rx="7" fill="#0f172a" stroke="#94a3b8" strokeWidth="2" />
                    <circle cx={wx} cy={wy} r="7" fill="#ef4444" opacity="0.85" />
                  </g>
                ))}
              </g>
            )}

            {/* INTERACTIVE HOTSPOT PINS */}
            {currentHotspots.map((hs) => {
              const sub = subsystemsByKey[hs.key];
              const pinNumber = numberByKey[hs.key];
              if (!sub || pinNumber === undefined) return null;
              const isSelected = fitFilter.partSubsystemId === sub.id;
              const isHovered = hoveredKey === hs.key;
              const stats = statsBySubsystemId[sub.id];
              const tone = zoneTone(stats);
              const listed = stats?.listed ?? 0;
              return (
                <g
                  key={hs.key}
                  onClick={() => selectSubsystem(sub)}
                  onMouseEnter={() => setHoveredKey(hs.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  className="cursor-pointer"
                >
                  {/* Outer pulse ring when active/hovered */}
                  {(isSelected || isHovered) && (
                    <circle
                      cx={hs.x}
                      cy={hs.y}
                      r="20"
                      fill={isSelected ? '#3b82f6' : '#38bdf8'}
                      opacity="0.28"
                    />
                  )}
                  <circle
                    cx={hs.x}
                    cy={hs.y}
                    r="13"
                    fill={isSelected ? '#2563eb' : listed > 0 ? '#0f172a' : '#1e293b'}
                    stroke={isSelected ? '#93c5fd' : isHovered ? '#38bdf8' : listed > 0 ? '#38bdf8' : '#64748b'}
                    strokeWidth={isSelected ? 2.8 : 2}
                  />
                  <text
                    x={hs.x}
                    y={hs.y + 4}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="10"
                    fontWeight="bold"
                  >
                    {pinNumber}
                  </text>
                  {/* In-stock Pill: number of parts on the shelf; green = all fine, amber = some low/out, red = none */}
                  {tone !== 'none' && (
                    <g>
                      <title>
                        {t(
                          lang,
                          `${stats?.inStock ?? 0} of ${listed} parts in stock`,
                          `${stats?.inStock ?? 0} من ${listed} قطعة متوفرة`
                        )}
                      </title>
                      <circle cx={hs.x + 12} cy={hs.y - 10} r="8" fill={TONE_FILL[tone]} stroke="#0f172a" strokeWidth="1.5" />
                      <text
                        x={hs.x + 12}
                        y={hs.y - 7}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="8.5"
                        fontWeight="bold"
                      >
                        {stats?.inStock ?? 0}
                      </text>
                    </g>
                  )}
                  {/* Short Caption Pill */}
                  <rect
                    x={hs.x - 46}
                    y={hs.y + 16}
                    width="92"
                    height="16"
                    rx="5"
                    fill={isSelected ? '#1d4ed8' : '#0f172a'}
                    opacity="0.92"
                    stroke={isSelected ? '#60a5fa' : '#334155'}
                    strokeWidth="0.9"
                  />
                  <text
                    x={hs.x}
                    y={hs.y + 27}
                    textAnchor="middle"
                    fill="#f8fafc"
                    fontSize="8.5"
                    fontWeight="600"
                  >
                    {lang === 'ar' ? hs.shortAr : hs.shortEn}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right: Synchronized Sub-Assembly List */}
        <div className="lg:col-span-5 flex flex-col gap-1.5 max-h-60 overflow-y-auto pe-0.5">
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
                  <span className="font-semibold truncate">{lang === 'ar' ? sub.name_ar : sub.name_en}</span>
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
      </div>

      {/* Parts panel for the selected zone: stock status, qty, price, shelf, OEM, add to sale */}
      {activeSubObj && (
        <div className="bg-slate-950/70 rounded-xl ring-1 ring-slate-800 p-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h4 className="text-xs font-extrabold text-white truncate">
                {lang === 'ar' ? activeSubObj.name_ar : activeSubObj.name_en}
              </h4>
              <p className="text-[10px] text-slate-400">
                {t(
                  lang,
                  `${selectedZoneParts.length} ${selectedZoneParts.length === 1 ? 'part' : 'parts'} for the selected vehicle · stock at this branch`,
                  `${selectedZoneParts.length} قطعة للمركبة المحددة · المخزون في هذا الفرع`
                )}
              </p>
            </div>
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
                    <div className="min-w-0 flex-1 basis-48">
                      <div className="text-xs font-bold text-white truncate">
                        {lang === 'ar' ? it.name_ar : it.name_en}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[10px] text-slate-400">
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
