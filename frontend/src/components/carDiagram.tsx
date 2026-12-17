import type { DiagramView } from '../types';

/*
 * Drawings and hotspot positions for the Car Structure explorer.
 * All drawings are original, simple SVG shapes made for this app (no traced or copied diagrams).
 *
 * Every view is drawn in the same LOCAL frame (520 x 235). The explorer shows it inside a bigger
 * OUTER frame (DIAGRAM_W x DIAGRAM_H): the drawing sits in the middle, and the zone labels sit in
 * two columns on the left and right, joined to their pins by leader lines, so labels never overlap.
 */

export const DIAGRAM_W = 920;
export const DIAGRAM_H = 340;
const SCALE = 1.2;
const OFFSET_X = 142;
const OFFSET_Y = 22;
const LOCAL_CENTER_X = 260;

/** Number circle of the left / right label columns (outer x). Text goes outside of it. */
export const LEFT_COL_X = 196;
export const RIGHT_COL_X = DIAGRAM_W - LEFT_COL_X;
const LABEL_TOP = 24;
const LABEL_BOTTOM = DIAGRAM_H - 34; // room for the caption line
const LABEL_GAP = 30;

export function toOuter(x: number, y: number): { x: number; y: number } {
  return { x: OFFSET_X + x * SCALE, y: OFFSET_Y + y * SCALE };
}

export const DRAWING_TRANSFORM = `translate(${OFFSET_X} ${OFFSET_Y}) scale(${SCALE})`;

export interface HotspotCoord {
  key: string;
  /** Pin position in the LOCAL frame */
  x: number;
  y: number;
  shortEn: string;
  shortAr: string;
}

// Side view pins are drawn for the left side (nose on the left). The right side view mirrors them.
const LEFT_SIDE: HotspotCoord[] = [
  { key: 'lft_mirror', x: 188, y: 90, shortEn: 'Side Mirror LH', shortAr: 'مراية يسار' },
  { key: 'lft_fender_front', x: 146, y: 122, shortEn: 'Front Fender LH', shortAr: 'رفرف أمامي يسار' },
  { key: 'lft_door_front', x: 240, y: 146, shortEn: 'Front Door LH', shortAr: 'باب أمامي يسار' },
  { key: 'lft_door_rear', x: 330, y: 138, shortEn: 'Rear Door LH', shortAr: 'باب خلفي يسار' },
  { key: 'lft_quarter', x: 418, y: 124, shortEn: 'Rear Fender LH', shortAr: 'رفرف خلفي يسار' },
];

const RIGHT_SIDE: HotspotCoord[] = LEFT_SIDE.map((h) => ({
  key: h.key.replace(/^lft_/, 'rgt_'),
  x: 2 * LOCAL_CENTER_X - h.x,
  y: h.y,
  shortEn: h.shortEn.replace(/LH$/, 'RH'),
  shortAr: h.shortAr.replace(/يسار$/, 'يمين'),
}));

export const HOTSPOTS: Record<DiagramView, HotspotCoord[]> = {
  // Front view: the car's LH (driver) side is on the viewer's RIGHT
  front: [
    { key: 'frt_windshield', x: 260, y: 78, shortEn: 'Windshield', shortAr: 'الزجاج الأمامي' },
    { key: 'frt_hood', x: 260, y: 124, shortEn: 'Hood', shortAr: 'الكبوت' },
    { key: 'frt_headlight_l', x: 362, y: 148, shortEn: 'Headlight LH', shortAr: 'شمعة يسار' },
    { key: 'frt_headlight_r', x: 158, y: 148, shortEn: 'Headlight RH', shortAr: 'شمعة يمين' },
    { key: 'frt_grille', x: 236, y: 156, shortEn: 'Grille', shortAr: 'الشبك' },
    { key: 'frt_fog_l', x: 378, y: 188, shortEn: 'Fog Lamp LH', shortAr: 'ضباب يسار' },
    { key: 'frt_fog_r', x: 142, y: 188, shortEn: 'Fog Lamp RH', shortAr: 'ضباب يمين' },
    { key: 'frt_bumper', x: 260, y: 200, shortEn: 'Front Bumper', shortAr: 'الصدام الأمامي' },
  ],
  // Rear view: the car's LH side is on the viewer's LEFT
  rear: [
    { key: 'rer_glass', x: 260, y: 80, shortEn: 'Rear Glass', shortAr: 'الزجاج الخلفي' },
    { key: 'rer_trunk', x: 246, y: 117, shortEn: 'Trunk / Tailgate', shortAr: 'الشنطة' },
    { key: 'rer_taillight_l', x: 140, y: 134, shortEn: 'Tail Light LH', shortAr: 'أسطب يسار' },
    { key: 'rer_taillight_r', x: 380, y: 134, shortEn: 'Tail Light RH', shortAr: 'أسطب يمين' },
    { key: 'rer_bumper', x: 230, y: 184, shortEn: 'Rear Bumper', shortAr: 'الصدام الخلفي' },
    { key: 'rer_exhaust', x: 360, y: 204, shortEn: 'Exhaust Pipe', shortAr: 'الشكمان' },
  ],
  left: LEFT_SIDE,
  right: RIGHT_SIDE,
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
    { key: 'chs_transmission', x: 264, y: 104, shortEn: 'Gearbox / Trans.', shortAr: 'القير وناقل الحركة' },
    { key: 'chs_axles_wheels', x: 374, y: 124, shortEn: 'Axles & Hubs', shortAr: 'العكوس والفلنجات' },
    { key: 'chs_brakes_rear', x: 404, y: 184, shortEn: 'Rear Brakes', shortAr: 'فرامل خلفية' },
  ],
};

export interface Callout {
  key: string;
  side: 'left' | 'right';
  /** Pin centre (outer frame) */
  pinX: number;
  pinY: number;
  /** Label row centre (outer frame) */
  labelY: number;
}

/** Spread labels in one column: keep the pin's height when possible, but at least LABEL_GAP apart. */
function spreadColumn(ys: number[]): number[] {
  const out = [...ys];
  const n = out.length;
  if (n === 0) return out;
  const gap = Math.min(LABEL_GAP, n > 1 ? (LABEL_BOTTOM - LABEL_TOP) / (n - 1) : LABEL_GAP);
  out[0] = Math.max(out[0], LABEL_TOP);
  for (let i = 1; i < n; i++) out[i] = Math.max(out[i], out[i - 1] + gap);
  if (out[n - 1] > LABEL_BOTTOM) {
    out[n - 1] = LABEL_BOTTOM;
    for (let i = n - 2; i >= 0; i--) out[i] = Math.min(out[i], out[i + 1] - gap);
  }
  return out;
}

/**
 * Put each pin's label in the left or right column (by which half of the car the pin is on;
 * pins in the middle go to the shorter column) and spread the labels so they never overlap.
 */
export function layoutCallouts(pins: { key: string; x: number; y: number }[]): Record<string, Callout> {
  const left: { key: string; x: number; y: number }[] = [];
  const right: { key: string; x: number; y: number }[] = [];
  const middle: { key: string; x: number; y: number }[] = [];
  for (const p of pins) {
    if (p.x < LOCAL_CENTER_X - 5) left.push(p);
    else if (p.x > LOCAL_CENTER_X + 5) right.push(p);
    else middle.push(p);
  }
  for (const p of [...middle].sort((a, b) => a.y - b.y)) {
    (left.length <= right.length ? left : right).push(p);
  }

  const result: Record<string, Callout> = {};
  for (const [side, column] of [
    ['left', left],
    ['right', right],
  ] as const) {
    const sorted = column.map((p) => ({ key: p.key, ...toOuter(p.x, p.y) })).sort((a, b) => a.y - b.y);
    const ys = spreadColumn(sorted.map((p) => p.y));
    sorted.forEach((p, i) => {
      result[p.key] = { key: p.key, side, pinX: p.x, pinY: p.y, labelY: ys[i] };
    });
  }
  return result;
}

/* ----------------------------- Drawings (local frame) ----------------------------- */

const BODY = { fill: 'url(#carBodyGrad)', stroke: '#64748b', strokeWidth: 2.2 };
const GLASS = { fill: '#0f172a', stroke: '#38bdf8', strokeWidth: 1.4, opacity: 0.85 };

/** Car seen from the left side (nose on the left). Also used, mirrored, for the right side. */
function SideBody() {
  return (
    <g>
      <ellipse cx="260" cy="198" rx="205" ry="10" fill="#0f172a" />
      <path
        d="M 65 162 L 72 134 C 78 118 102 110 144 105 L 194 68 C 212 56 244 52 292 52 L 352 54 C 384 56 410 76 434 104 L 456 112 C 466 116 470 128 468 148 L 464 166 L 424 168 A 34 34 0 0 0 356 168 L 166 168 A 34 34 0 0 0 98 168 Z"
        {...BODY}
      />
      <path d="M 164 104 L 204 72 C 218 62 242 60 284 60 L 284 104 Z" {...GLASS} />
      <path d="M 294 60 L 348 62 C 374 64 394 80 412 104 L 294 104 Z" {...GLASS} />
      {/* Door seams: front door 176-288, rear door 288-384 */}
      <line x1="288" y1="104" x2="288" y2="164" stroke="#475569" strokeWidth="1.5" />
      <line x1="176" y1="106" x2="176" y2="164" stroke="#475569" strokeWidth="1.2" />
      <path d="M 384 104 L 384 128 L 370 150 L 370 164" fill="none" stroke="#475569" strokeWidth="1.2" />
      <rect x="248" y="118" width="22" height="5" rx="2.5" fill="#94a3b8" />
      <rect x="336" y="118" width="22" height="5" rx="2.5" fill="#94a3b8" />
      {/* Side mirror */}
      <path d="M 176 104 L 182 90 C 184 86 188 85 192 85 L 200 86 L 198 104 Z" fill="#334155" stroke="#94a3b8" strokeWidth="1.2" />
      {/* Lamps & grille */}
      <path d="M 76 130 L 116 122 L 108 138 L 74 140 Z" fill="#fef08a" opacity="0.9" />
      <path d="M 442 114 L 466 120 L 466 138 L 440 136 Z" fill="#f87171" opacity="0.9" />
      <rect x="64" y="142" width="16" height="22" rx="4" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.2" />
      {/* Wheels */}
      {[132, 390].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="168" r="28" fill="#0f172a" stroke="#94a3b8" strokeWidth="3" />
          <circle cx={cx} cy="168" r="15" fill="#334155" stroke="#cbd5e1" strokeWidth="1.5" />
          <circle cx={cx} cy="168" r="5" fill="#94a3b8" />
        </g>
      ))}
    </g>
  );
}

/** Shared lower body and tyres for the front and rear views. */
function EndBody() {
  return (
    <g>
      <ellipse cx="260" cy="214" rx="180" ry="8" fill="#0f172a" />
      <rect x="118" y="176" width="34" height="36" rx="6" fill="#0b1220" stroke="#94a3b8" strokeWidth="2" />
      <rect x="368" y="176" width="34" height="36" rx="6" fill="#0b1220" stroke="#94a3b8" strokeWidth="2" />
      <path
        d="M 112 196 L 108 146 C 108 128 116 116 132 112 L 388 112 C 404 116 412 128 412 146 L 408 196 C 408 202 404 206 398 206 L 122 206 C 116 206 112 202 112 196 Z"
        {...BODY}
      />
      <path
        d="M 150 112 L 176 54 C 180 46 188 42 198 42 L 322 42 C 332 42 340 46 344 54 L 370 112 Z"
        fill="url(#carBodyGrad)"
        stroke="#64748b"
        strokeWidth="2"
      />
    </g>
  );
}

function FrontView() {
  return (
    <g>
      <EndBody />
      <path d="M 164 108 L 186 58 C 189 52 194 50 200 50 L 320 50 C 326 50 331 52 334 58 L 356 108 Z" {...GLASS} />
      <line x1="200" y1="104" x2="250" y2="96" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
      <line x1="270" y1="104" x2="320" y2="96" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
      {/* Mirrors */}
      <path d="M 150 100 L 124 96 C 118 96 116 100 116 104 L 118 112 L 146 112 Z" fill="#334155" stroke="#94a3b8" strokeWidth="1.2" />
      <path d="M 370 100 L 396 96 C 402 96 404 100 404 104 L 402 112 L 374 112 Z" fill="#334155" stroke="#94a3b8" strokeWidth="1.2" />
      {/* Hood edge */}
      <path d="M 128 134 Q 260 124 392 134" fill="none" stroke="#475569" strokeWidth="1.5" />
      {/* Headlights */}
      <path d="M 122 138 L 196 140 L 190 158 L 126 156 Z" fill="#fef08a" opacity="0.9" />
      <path d="M 398 138 L 324 140 L 330 158 L 394 156 Z" fill="#fef08a" opacity="0.9" />
      {/* Grille */}
      <rect x="206" y="140" width="108" height="28" rx="8" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.4" />
      {[148, 155, 162].map((y) => (
        <line key={y} x1="214" y1={y} x2="306" y2={y} stroke="#475569" strokeWidth="1.2" />
      ))}
      {/* Bumper, plate, lower intake, fog lamps */}
      <path d="M 114 172 L 406 172 L 404 198 C 404 202 400 204 396 204 L 124 204 C 120 204 116 202 116 198 Z" fill="#1e293b" stroke="#64748b" strokeWidth="1.6" />
      <rect x="236" y="175" width="48" height="9" rx="2" fill="#e2e8f0" opacity="0.75" />
      <rect x="200" y="188" width="120" height="10" rx="5" fill="#0f172a" stroke="#475569" strokeWidth="1" />
      <circle cx="142" cy="188" r="8" fill="#fde68a" opacity="0.85" stroke="#94a3b8" strokeWidth="1" />
      <circle cx="378" cy="188" r="8" fill="#fde68a" opacity="0.85" stroke="#94a3b8" strokeWidth="1" />
    </g>
  );
}

function RearView() {
  return (
    <g>
      <EndBody />
      <path d="M 172 108 L 190 60 C 193 54 198 52 204 52 L 316 52 C 322 52 327 54 330 60 L 348 108 Z" {...GLASS} />
      <line x1="236" y1="102" x2="290" y2="88" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
      {/* Trunk lid / tailgate */}
      <path d="M 140 114 L 380 114 L 384 152 L 136 152 Z" fill="#1e293b" stroke="#64748b" strokeWidth="1.4" />
      <rect x="232" y="128" width="56" height="14" rx="2" fill="#e2e8f0" opacity="0.75" />
      {/* Tail lights: viewer's left = car's LH */}
      <path d="M 112 120 L 170 122 L 166 148 L 110 146 Z" fill="#f87171" opacity="0.9" />
      <path d="M 408 120 L 350 122 L 354 148 L 410 146 Z" fill="#f87171" opacity="0.9" />
      {/* Bumper, reflectors, exhaust */}
      <path d="M 114 162 L 406 162 L 404 198 C 404 202 400 204 396 204 L 124 204 C 120 204 116 202 116 198 Z" fill="#1e293b" stroke="#64748b" strokeWidth="1.6" />
      <rect x="124" y="174" width="22" height="6" rx="2" fill="#ef4444" opacity="0.8" />
      <rect x="374" y="174" width="22" height="6" rx="2" fill="#ef4444" opacity="0.8" />
      <ellipse cx="360" cy="206" rx="12" ry="5" fill="#0b1220" stroke="#94a3b8" strokeWidth="1.6" />
    </g>
  );
}

function InteriorView() {
  return (
    <g>
      <rect x="92" y="24" width="336" height="190" rx="46" fill="url(#carBodyGrad)" stroke="#64748b" strokeWidth="2.2" />
      <path d="M 122 50 Q 260 28 398 50 L 386 72 Q 260 54 134 72 Z" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.4" />
      <rect x="128" y="64" width="264" height="28" rx="8" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
      <circle cx="176" cy="96" r="18" fill="none" stroke="#e2e8f0" strokeWidth="4" />
      <circle cx="176" cy="96" r="6" fill="#475569" />
      <rect x="234" y="72" width="52" height="110" rx="8" fill="#0f172a" stroke="#475569" strokeWidth="1.5" />
      <rect x="242" y="78" width="36" height="22" rx="4" fill="#1d4ed8" opacity="0.6" />
      <rect x="142" y="126" width="66" height="66" rx="14" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" />
      <rect x="312" y="126" width="66" height="66" rx="14" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" />
      <rect x="98" y="116" width="16" height="58" rx="5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.2" />
      <rect x="406" y="116" width="16" height="58" rx="5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.2" />
    </g>
  );
}

function EngineView() {
  return (
    <g>
      <rect x="64" y="20" width="392" height="195" rx="20" fill="#0f172a" stroke="#475569" strokeWidth="2" strokeDasharray="6 4" />
      <rect x="150" y="30" width="220" height="28" rx="6" fill="#1e3a5f" stroke="#38bdf8" strokeWidth="1.8" />
      <line x1="165" y1="38" x2="355" y2="38" stroke="#38bdf8" strokeWidth="1" opacity="0.6" />
      <line x1="165" y1="46" x2="355" y2="46" stroke="#38bdf8" strokeWidth="1" opacity="0.6" />
      <rect x="196" y="76" width="128" height="84" rx="12" fill="url(#carBodyGrad)" stroke="#cbd5e1" strokeWidth="2.2" />
      {[214, 240, 266, 292].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="118" r="10" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.5" />
          <circle cx={cx} cy="118" r="3.5" fill="#f59e0b" />
        </g>
      ))}
      <rect x="86" y="56" width="84" height="52" rx="10" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.6" />
      <circle cx="114" cy="82" r="12" fill="none" stroke="#cbd5e1" strokeWidth="2" />
      <circle cx="148" cy="82" r="8" fill="none" stroke="#cbd5e1" strokeWidth="2" />
      <rect x="92" y="132" width="76" height="54" rx="10" fill="#1e293b" stroke="#f59e0b" strokeWidth="1.6" />
      <rect x="350" y="56" width="84" height="52" rx="8" fill="#1e293b" stroke="#ef4444" strokeWidth="1.6" />
      <text x="372" y="88" fill="#f87171" fontSize="14" fontWeight="bold">+</text>
      <text x="406" y="88" fill="#94a3b8" fontSize="14" fontWeight="bold">-</text>
      <rect x="348" y="134" width="84" height="52" rx="10" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.6" />
      <rect x="196" y="172" width="128" height="28" rx="6" fill="#1e293b" stroke="#a78bfa" strokeWidth="1.6" />
      <path d="M 225 58 L 225 76 M 295 58 L 295 76" stroke="#38bdf8" strokeWidth="3" />
    </g>
  );
}

function ChassisView() {
  return (
    <g>
      <rect x="78" y="34" width="364" height="168" rx="44" fill="none" stroke="#334155" strokeWidth="2" strokeDasharray="5 4" />
      <line x1="120" y1="84" x2="404" y2="84" stroke="#64748b" strokeWidth="5" strokeLinecap="round" />
      <line x1="120" y1="152" x2="404" y2="152" stroke="#64748b" strokeWidth="5" strokeLinecap="round" />
      <line x1="128" y1="54" x2="128" y2="184" stroke="#94a3b8" strokeWidth="6" />
      <line x1="396" y1="54" x2="396" y2="184" stroke="#94a3b8" strokeWidth="6" />
      <line x1="168" y1="118" x2="396" y2="118" stroke="#cbd5e1" strokeWidth="6" />
      <rect x="220" y="96" width="88" height="44" rx="10" fill="url(#carBodyGrad)" stroke="#38bdf8" strokeWidth="2" />
      <rect x="144" y="88" width="20" height="60" rx="5" fill="#334155" stroke="#f59e0b" strokeWidth="1.6" />
      <circle cx="384" cy="118" r="18" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" />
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
  );
}

/** The drawing for one view, in the LOCAL frame (wrap it with DRAWING_TRANSFORM). */
export function CarDrawing({ view }: { view: DiagramView }) {
  switch (view) {
    case 'front':
      return <FrontView />;
    case 'rear':
      return <RearView />;
    case 'left':
    case 'exterior':
      return <SideBody />;
    case 'right':
      return (
        <g transform={`translate(${2 * LOCAL_CENTER_X} 0) scale(-1 1)`}>
          <SideBody />
        </g>
      );
    case 'interior':
      return <InteriorView />;
    case 'engine':
      return <EngineView />;
    case 'chassis':
      return <ChassisView />;
  }
}
