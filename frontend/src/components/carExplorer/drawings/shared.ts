import type { ViewDrawing } from '../drawingTypes';
import { circle, ellipse, roundRect } from './common';

/*
 * Views shared by all body types: cabin, engine bay and underbody.
 * Original drawings made for this product; generic layouts, not any real model.
 */

/* ----------------------------- Interior (cabin from above) -----------------------------
 * Front of the car at the TOP. Kuwait is left-hand drive: the driver sits on the car's LEFT,
 * which is the viewer's LEFT in this view, so the steering wheel is on the left.
 */

const frontSeat = (x: number) => `${roundRect(x, 100, 62, 54, 12)} ${roundRect(x, 146, 62, 16, 7)} ${roundRect(x + 15, 160, 32, 9, 4)}`;
const DOOR_PANEL = `${roundRect(100, 88, 11, 54, 4)} ${roundRect(100, 146, 11, 54, 4)}`;

export const INTERIOR: ViewDrawing = {
  under: [
    { d: 'M 140 8 L 380 8 Q 424 10 426 54 L 426 186 Q 424 226 380 228 L 140 228 Q 96 226 94 186 L 94 54 Q 96 10 140 8 Z', paint: 'body' },
    { d: 'M 132 14 Q 260 4 388 14 L 398 30 Q 260 20 122 30 Z', paint: 'glass' },
    { d: 'M 126 222 Q 260 230 394 222 L 400 210 Q 260 218 120 210 Z', paint: 'glass' },
    { d: roundRect(112, 30, 296, 182, 18), paint: 'cavity' },
  ],
  zones: [
    {
      zone: 'int_dashboard',
      d: 'M 114 34 Q 260 22 406 34 L 406 66 Q 260 56 114 66 Z',
      paint: 'trim',
      anchor: [330, 47],
      shortEn: 'Dashboard',
      shortAr: 'الطبلون',
    },
    {
      zone: 'int_seats_trim',
      d:
        `${frontSeat(150)} ${frontSeat(308)} ` +
        // centre console with gear lever, rear bench
        `${roundRect(238, 70, 44, 98, 10)} ${roundRect(140, 176, 240, 30, 12)} ${roundRect(140, 172, 240, 10, 5)}`,
      paint: 'seat',
      anchor: [340, 128],
      shortEn: 'Seats & Console',
      shortAr: 'المقاعد والديكور',
      details: [
        { d: circle(260, 128, 7), paint: 'hub' },
        { d: 'M 220 180 L 220 202 M 300 180 L 300 202', paint: 'seam' },
      ],
    },
    {
      zone: 'int_switches',
      d: `${DOOR_PANEL} ${roundRect(409, 88, 11, 54, 4)} ${roundRect(409, 146, 11, 54, 4)}`,
      paint: 'trim',
      anchor: [105.5, 118],
      shortEn: 'Door Switches',
      shortAr: 'مفاتيح الأبواب',
      details: [
        { d: `${roundRect(102, 106, 7, 16, 2)} ${roundRect(411, 106, 7, 16, 2)}`, paint: 'part' },
      ],
    },
    {
      zone: 'int_ac_vents',
      d: `${roundRect(234, 38, 52, 32, 6)} ${roundRect(124, 42, 24, 11, 3)} ${roundRect(372, 42, 24, 11, 3)}`,
      paint: 'part',
      anchor: [260, 60],
      shortEn: 'Cabin AC / Blower',
      shortAr: 'مكيف المقصورة',
      details: [
        { d: 'M 240 45 L 280 45 M 240 50 L 280 50', paint: 'seam' },
        { d: roundRect(246, 55, 28, 10, 2), paint: 'glass' },
      ],
    },
    {
      // Driver side = car's LEFT = viewer's LEFT (LHD)
      zone: 'int_steering',
      d: ellipse(181, 80, 31, 11),
      paint: 'part-dark',
      anchor: [160, 80],
      shortEn: 'Steering / Airbag',
      shortAr: 'الدركسون',
      details: [
        { d: ellipse(181, 80, 23, 6), paint: 'cavity' },
        { d: ellipse(181, 80, 8, 5), paint: 'hub' },
      ],
    },
  ],
  over: [],
};

/* ------------------------- Engine bay (from above, front at the top) ------------------------- */

const COILS = [214, 240, 266, 292].map((x) => roundRect(x, 96, 14, 24, 4)).join(' ');

export const ENGINE_BAY: ViewDrawing = {
  under: [
    { d: 'M 80 222 L 80 42 Q 80 14 112 12 L 408 12 Q 440 14 440 42 L 440 222 Z', paint: 'cavity' },
    { d: 'M 80 222 L 80 42 Q 80 14 112 12 L 408 12 Q 440 14 440 42 L 440 222', paint: 'frame' },
    { d: 'M 80 222 L 440 222', paint: 'line' },
    { d: `${circle(112, 192, 15)} ${circle(408, 192, 15)}`, paint: 'part-dark' },
  ],
  zones: [
    {
      zone: 'eng_cooling',
      d: `${roundRect(140, 20, 240, 24, 5)} ${roundRect(392, 52, 26, 34, 7)}`,
      paint: 'part',
      anchor: [260, 32],
      shortEn: 'Radiator & Cooling',
      shortAr: 'التبريد والرديتر',
      details: [
        {
          d: Array.from({ length: 19 }, (_, i) => `M ${152 + i * 12} 23 L ${152 + i * 12} 41`).join(' '),
          paint: 'seam',
        },
        { d: 'M 398 64 L 412 64', paint: 'line' },
      ],
    },
    {
      zone: 'eng_block_head',
      d: roundRect(186, 64, 148, 100, 16),
      paint: 'part',
      anchor: [236, 148],
      shortEn: 'Cylinder Head',
      shortAr: 'رأس المحرك',
      details: [
        { d: roundRect(200, 76, 120, 70, 12), paint: 'part-dark' },
        { d: 'M 206 132 L 314 132', paint: 'line' },
      ],
    },
    {
      zone: 'eng_ignition_fuel',
      d: COILS,
      paint: 'part',
      anchor: [273, 108],
      shortEn: 'Plugs & Coils',
      shortAr: 'البواجي والكويلات',
    },
    {
      zone: 'eng_oil_filters',
      // oil filler cap on the head + oil filter
      d: `${circle(316, 86, 7)} ${circle(210, 182, 12)}`,
      paint: 'part',
      anchor: [210, 182],
      shortEn: 'Oil & Filters',
      shortAr: 'الزيوت والفلاتر',
      details: [{ d: circle(210, 182, 5), paint: 'hub' }],
    },
    {
      zone: 'eng_belts_timing',
      // belt drive at the end of the engine + air filter box and intake
      d: `${roundRect(338, 70, 30, 96, 14)} ${roundRect(96, 120, 72, 50, 10)}`,
      paint: 'part-dark',
      anchor: [132, 145],
      shortEn: 'Belts & Intake',
      shortAr: 'السيور والهواء',
      details: [
        { d: `${circle(353, 84, 9)} ${circle(353, 120, 7)} ${circle(353, 151, 9)}`, paint: 'rim' },
        { d: 'M 104 132 L 160 132 M 104 145 L 160 145 M 104 158 L 160 158', paint: 'seam' },
        { d: 'M 168 145 L 186 140', paint: 'line' },
      ],
    },
    {
      zone: 'eng_electrical_start',
      d: `${roundRect(96, 56, 70, 46, 6)} ${circle(392, 132, 12)}`,
      paint: 'part-dark',
      anchor: [131, 79],
      shortEn: 'Battery & Alternator',
      shortAr: 'البطارية والدينمو',
      details: [
        { d: `${circle(110, 66, 4.5)} ${circle(152, 66, 4.5)}`, paint: 'hub' },
        { d: 'M 107 66 L 113 66 M 110 63 L 110 69 M 149 66 L 155 66', paint: 'line' },
        { d: circle(392, 132, 5), paint: 'hub' },
      ],
    },
    {
      zone: 'eng_ac_compressor',
      d: circle(352, 192, 13),
      paint: 'part',
      anchor: [352, 192],
      shortEn: 'AC Compressor',
      shortAr: 'كمبروسر المكيف',
      details: [{ d: circle(352, 192, 5), paint: 'hub' }],
    },
  ],
  over: [],
};

/* ------------------------ Underbody (from below, front on the left) ------------------------ */

const TYRES = [130, 392]
  .flatMap((x) => [roundRect(x - 28, 26, 56, 28, 8), roundRect(x - 28, 182, 56, 28, 8)])
  .join(' ');
const brakePair = (x: number) => `${roundRect(x - 14, 34, 28, 12, 4)} ${roundRect(x - 14, 190, 28, 12, 4)}`;

export const UNDERBODY: ViewDrawing = {
  under: [
    { d: roundRect(56, 22, 412, 192, 46), paint: 'cavity' },
    { d: roundRect(56, 22, 412, 192, 46), paint: 'frame' },
    { d: TYRES, paint: 'tyre' },
    // engine (front), fuel tank, exhaust with silencer
    { d: roundRect(156, 82, 62, 70, 10), paint: 'part-dark' },
    { d: roundRect(306, 74, 54, 72, 10), paint: 'part-dark' },
    { d: 'M 200 160 L 296 160 L 296 166 L 200 166 Z M 360 160 L 410 160 L 410 166 L 360 166 Z', paint: 'part-dark' },
    { d: roundRect(296, 152, 64, 22, 9), paint: 'part-dark' },
    { d: roundRect(410, 154, 36, 18, 7), paint: 'part-dark' },
  ],
  zones: [
    {
      zone: 'chs_suspension',
      d:
        'M 142 54 L 178 84 L 178 96 L 142 64 Z M 142 182 L 178 152 L 178 140 L 142 172 Z ' +
        'M 380 54 L 340 70 L 340 78 L 380 64 Z M 380 182 L 340 166 L 340 158 L 380 172 Z',
      paint: 'part',
      anchor: [160, 73],
      shortEn: 'Suspension / Arms',
      shortAr: 'المقصات والتعليق',
    },
    {
      zone: 'chs_axles_wheels',
      d:
        `${roundRect(386, 56, 12, 124, 5)} ` +
        'M 132 58 L 186 104 L 182 109 L 128 63 Z M 132 178 L 186 132 L 182 127 L 128 173 Z',
      paint: 'part-dark',
      anchor: [392, 118],
      shortEn: 'Axles & Hubs',
      shortAr: 'العكوس والفلنجات',
    },
    {
      zone: 'chs_steering_rack',
      d: roundRect(146, 74, 10, 88, 4),
      paint: 'part',
      anchor: [151, 136],
      shortEn: 'Steering Rack',
      shortAr: 'دودة الدركسون',
      details: [{ d: 'M 151 74 L 140 52 M 151 162 L 140 184', paint: 'line' }],
    },
    {
      zone: 'chs_transmission',
      d: roundRect(218, 92, 70, 50, 12),
      paint: 'part',
      anchor: [270, 104],
      shortEn: 'Gearbox / Trans.',
      shortAr: 'القير وناقل الحركة',
      details: [{ d: 'M 232 104 L 274 104 M 232 117 L 274 117 M 232 130 L 274 130', paint: 'seam' }],
    },
    {
      zone: 'chs_brakes_front',
      d: brakePair(130),
      paint: 'taillamp',
      anchor: [130, 40],
      shortEn: 'Front Brakes',
      shortAr: 'فرامل أمامية',
    },
    {
      zone: 'chs_brakes_rear',
      d: brakePair(392),
      paint: 'taillamp',
      anchor: [392, 40],
      shortEn: 'Rear Brakes',
      shortAr: 'فرامل خلفية',
    },
  ],
  over: [],
};
