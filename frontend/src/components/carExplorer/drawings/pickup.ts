import type { ViewDrawing } from '../drawingTypes';
import { MIRROR_X } from '../layout';
import { mirrorSideView } from '../mirror';
import { ellipse, roundRect, sideWheel } from './common';

/*
 * Generic double-cab pickup (4 doors, open cargo bed, bed tailgate). Original drawing made for this product
 * from plain proportions (about 5.3 m long, 1.8 m high, 3.1 m wheelbase). It is deliberately not any real
 * model: no badges, no maker grille shape, no signature lamp graphics.
 *
 * Same local frame and style as the sedan: 520 x 235, ground at y = 197.
 * Side view: nose on the LEFT, this is the car's LH (driver) side. The bed side uses the rear fender zone.
 */

const GROUND = 197;
const WHEEL_Y = 165;
const FRONT_X = 122;
const REAR_X = 392;
const TYRE_R = 32;
const RIM_R = 21;

/* ------------------------------- Left side (LH) ------------------------------- */

const SIDE_BODY =
  'M 44 166 C 38 154 37 130 40 118 C 42 110 48 104 58 103 L 108 98 L 172 92 ' +
  'C 190 74 206 56 220 48 C 224 46 230 45 238 45 L 326 45 C 332 45 336 48 337 54 L 339 100 ' +
  'L 476 100 C 481 100 484 103 484 108 L 485 158 C 485 166 481 170 474 170 L 430 170 L 430 165 ' +
  'A 38 38 0 0 0 354 165 L 354 170 L 160 170 L 160 165 A 38 38 0 0 0 84 165 L 84 172 ' +
  'L 54 172 C 48 172 45 170 44 166 Z';

// Dark plastic trim around the wheel arches
const archTrim = (cx: number) =>
  `M ${cx - 43} ${WHEEL_Y} A 43 43 0 0 1 ${cx + 43} ${WHEEL_Y} L ${cx + 38} ${WHEEL_Y} ` +
  `A 38 38 0 0 0 ${cx - 38} ${WHEEL_Y} Z`;

const LEFT_SIDE: ViewDrawing = {
  under: [
    { d: ellipse(264, GROUND, 226, 5), paint: 'shadow' },
    { d: 'M 84 171 L 84 165 A 38 38 0 0 1 160 165 L 160 171 Z', paint: 'cavity' },
    { d: 'M 354 171 L 354 165 A 38 38 0 0 1 430 165 L 430 171 Z', paint: 'cavity' },
    { d: SIDE_BODY, paint: 'body' },
  ],
  zones: [
    {
      zone: 'lft_fender_front',
      d: 'M 86 100 L 172 93 L 172 170 L 160 170 L 160 165 A 38 38 0 0 0 84 165 L 84 160 C 82 140 82 118 86 100 Z',
      paint: 'body',
      anchor: [130, 110],
      shortEn: 'Front Fender LH',
      shortAr: 'رفرف أمامي يسار',
    },
    {
      zone: 'lft_door_front',
      d: 'M 172 170 L 172 94 C 188 78 204 60 218 50 L 264 48 L 264 170 Z',
      paint: 'body',
      anchor: [222, 140],
      shortEn: 'Front Door LH',
      shortAr: 'باب أمامي يسار',
      details: [
        { d: 'M 184 94 C 196 82 208 68 222 56 L 258 54 L 258 94 Z', paint: 'glass' },
        { d: 'M 258 53 L 264 53 L 264 96 L 258 96 Z', paint: 'pillar' },
        { d: 'M 176 98 L 264 98', paint: 'line' },
        { d: roundRect(232, 110, 22, 5, 2.5), paint: 'dark' },
      ],
    },
    {
      zone: 'lft_door_rear',
      d: 'M 264 170 L 264 48 L 330 48 C 333 49 335 52 335 56 L 337 170 Z',
      paint: 'body',
      anchor: [300, 140],
      shortEn: 'Rear Door LH',
      shortAr: 'باب خلفي يسار',
      details: [
        { d: 'M 270 54 L 326 54 C 328 54 329 56 329 58 L 330 94 L 270 94 Z', paint: 'glass' },
        { d: 'M 264 53 L 270 53 L 270 96 L 264 96 Z', paint: 'pillar' },
        { d: 'M 264 98 L 336 98', paint: 'line' },
        { d: roundRect(302, 110, 22, 5, 2.5), paint: 'dark' },
      ],
    },
    {
      // The bed side of a pickup = the rear fender / quarter zone
      zone: 'lft_quarter',
      d:
        'M 343 104 L 476 104 C 479 104 480 106 480 109 L 480 162 C 480 165 478 166 475 166 L 434 166 ' +
        'L 430 165 A 38 38 0 0 0 354 165 L 354 170 L 343 170 Z',
      paint: 'body',
      anchor: [458, 126],
      shortEn: 'Bed Side LH',
      shortAr: 'جانب الحوض يسار',
    },
    {
      // One side only: never mirrored to the right side view
      zone: 'bdy_fuel_door',
      d: roundRect(356, 110, 14, 12, 3),
      paint: 'body',
      anchor: [363, 116],
      shortEn: 'Fuel Door',
      shortAr: 'باب البنزين',
      oneSide: true,
    },
    {
      zone: 'lft_mirror',
      d: 'M 176 98 L 180 84 C 182 79 187 77 194 77 L 208 78 C 213 79 215 83 214 87 L 210 98 Z',
      paint: 'body',
      anchor: [195, 87],
      shortEn: 'Side Mirror LH',
      shortAr: 'مراية يسار',
      details: [{ d: 'M 183 93 L 210 93', paint: 'seam' }],
    },
  ],
  over: [
    // Bed rail, cab/bed gap, lamps, bumpers, arch trims, side step and wheels
    { d: roundRect(343, 98.5, 139, 4, 1.5), paint: 'dark' },
    { d: 'M 341 100 L 341 170', paint: 'seam' },
    { d: 'M 42 116 C 44 109 50 105 60 104 L 92 100.5 L 88 114 C 74 115 58 116 42 119 Z', paint: 'headlamp' },
    { d: 'M 477 106 C 481 106 484 107 484.5 110 L 485 140 L 476 140 C 476 128 476 116 477 106 Z', paint: 'taillamp' },
    { d: 'M 42 150 C 54 148 70 147 86 147 L 86 160 C 72 160 58 161 46 163 Z', paint: 'dark' },
    { d: 'M 434 166 L 488 166 L 486 175 L 434 175 Z', paint: 'dark' },
    { d: archTrim(FRONT_X), paint: 'dark' },
    { d: archTrim(REAR_X), paint: 'dark' },
    { d: 'M 166 170 L 348 170 L 346 177 L 168 177 Z', paint: 'dark' },
    ...sideWheel(FRONT_X, WHEEL_Y, TYRE_R, RIM_R),
    ...sideWheel(REAR_X, WHEEL_Y, TYRE_R, RIM_R),
  ],
};

/* ----------------------------- Front and rear views ----------------------------- */

const END_BODY =
  'M 148 186 C 142 184 140 174 140 160 L 141 108 C 142 98 148 92 158 90 L 178 88 L 196 38 ' +
  'C 199 32 206 28 216 28 L 304 28 C 314 28 321 32 324 38 L 342 88 L 362 90 ' +
  'C 372 92 378 98 379 108 L 380 160 C 380 174 378 184 372 186 Z';

const END_TYRE = 'M 150 154 L 186 154 L 186 194 Q 186 199 181 199 L 155 199 Q 150 199 150 194 Z';
const END_MIRROR = 'M 182 86 L 146 80 C 136 79 130 84 130 91 L 132 100 L 178 100 Z';

const endUnder: ViewDrawing['under'] = [
  { d: ellipse(260, 199, 132, 5), paint: 'shadow' },
  { d: END_TYRE, paint: 'tyre' },
  { d: END_TYRE, paint: 'tyre', transform: MIRROR_X },
  { d: END_MIRROR, paint: 'body' },
  { d: END_MIRROR, paint: 'body', transform: MIRROR_X },
  { d: END_BODY, paint: 'body' },
];

// Front and rear views are narrow, so they are drawn bigger than the side views
const END_PLACEMENT = { scale: 1.32, offsetY: 8 };

const HEADLAMP = 'M 144 110 L 192 110 L 192 128 L 148 128 C 145 128 144 126 144 123 Z';
const FOG_LAMP = roundRect(152, 150, 26, 10, 4);
const TOW_HOOK = roundRect(180, 172, 10, 8, 2);

// Front view: the car's LH (driver) side is on the viewer's RIGHT
const FRONT: ViewDrawing = {
  under: endUnder,
  placement: END_PLACEMENT,
  zones: [
    {
      zone: 'frt_windshield',
      d: 'M 182 86 L 200 44 C 203 39 208 37 214 37 L 306 37 C 312 37 317 39 320 44 L 338 86 Z',
      paint: 'glass',
      anchor: [232, 62],
      shortEn: 'Windshield',
      shortAr: 'الزجاج الأمامي',
      details: [
        { d: 'M 196 83 L 250 76', paint: 'line' },
        { d: 'M 266 83 L 320 76', paint: 'line' },
      ],
    },
    {
      zone: 'frt_hood',
      d: 'M 160 96 L 176 90 L 344 90 L 360 96 C 344 102 306 104 260 104 C 214 104 176 102 160 96 Z',
      paint: 'body',
      anchor: [292, 97],
      shortEn: 'Hood',
      shortAr: 'الكبوت',
      details: [{ d: 'M 226 92 L 220 102 M 294 92 L 300 102', paint: 'seam' }],
    },
    {
      zone: 'frt_bumper',
      d:
        'M 141 132 L 198 132 L 198 154 L 322 154 L 322 132 L 379 132 L 380 166 ' +
        'C 380 179 375 186 365 186 L 155 186 C 145 186 140 179 140 166 Z',
      paint: 'body',
      anchor: [300, 178],
      shortEn: 'Front Bumper',
      shortAr: 'الصدام الأمامي',
      details: [
        { d: roundRect(236, 157, 48, 10, 1.5), paint: 'plate' },
        { d: 'M 196 170 L 324 170 L 320 182 L 200 182 Z', paint: 'dark' },
        { d: TOW_HOOK, paint: 'part' },
        { d: TOW_HOOK, paint: 'part', transform: MIRROR_X },
      ],
    },
    {
      zone: 'frt_grille',
      d: roundRect(196, 110, 128, 36, 4),
      paint: 'dark',
      anchor: [240, 129],
      shortEn: 'Grille',
      shortAr: 'الشبك',
      details: [{ d: 'M 198 119 L 322 119 M 198 128 L 322 128 M 198 137 L 322 137', paint: 'seam' }],
    },
    {
      zone: 'frt_headlight_r',
      d: HEADLAMP,
      paint: 'headlamp',
      anchor: [168, 119],
      shortEn: 'Headlight RH',
      shortAr: 'شمعة يمين',
      details: [{ d: 'M 150 119 L 188 119', paint: 'line' }],
    },
    {
      zone: 'frt_headlight_l',
      d: HEADLAMP,
      paint: 'headlamp',
      transform: MIRROR_X,
      anchor: [352, 119],
      shortEn: 'Headlight LH',
      shortAr: 'شمعة يسار',
      details: [{ d: 'M 150 119 L 188 119', paint: 'line', transform: MIRROR_X }],
    },
    {
      zone: 'frt_fog_r',
      d: FOG_LAMP,
      paint: 'foglamp',
      anchor: [165, 155],
      shortEn: 'Fog Lamp RH',
      shortAr: 'ضباب يمين',
    },
    {
      zone: 'frt_fog_l',
      d: FOG_LAMP,
      paint: 'foglamp',
      transform: MIRROR_X,
      anchor: [355, 155],
      shortEn: 'Fog Lamp LH',
      shortAr: 'ضباب يسار',
    },
  ],
  over: [],
};

// Tall lamps at the rear corners of the bed, beside the tailgate
const TAIL_LAMP = 'M 146 98 L 168 98 L 168 142 L 150 142 C 147 142 146 140 146 137 Z';

// Rear view (seen a little from above, so the bed floor shows): the car's LH side is on the viewer's LEFT.
// rer_trunk is labelled "Bed tailgate" for this body.
const REAR: ViewDrawing = {
  under: endUnder,
  placement: END_PLACEMENT,
  zones: [
    {
      zone: 'rer_glass',
      d: 'M 196 70 L 204 46 C 206 42 210 40 216 40 L 304 40 C 310 40 314 42 316 46 L 324 70 Z',
      paint: 'glass',
      anchor: [232, 56],
      shortEn: 'Rear Glass',
      shortAr: 'الزجاج الخلفي',
      details: [
        { d: roundRect(242, 31, 36, 3.5, 1.5), paint: 'taillamp' },
        { d: 'M 240 41 L 240 69 M 280 41 L 280 69', paint: 'line' },
      ],
    },
    {
      zone: 'rer_cargo_bed',
      d: 'M 170 84 L 350 84 L 356 98 L 164 98 Z',
      paint: 'part-dark',
      anchor: [300, 91],
      shortEn: 'Cargo Bed',
      shortAr: 'الحوض',
      details: [{ d: 'M 200 86 L 196 97 M 240 86 L 238 97 M 280 86 L 282 97 M 320 86 L 324 97', paint: 'seam' }],
    },
    {
      zone: 'rer_trunk',
      d: 'M 172 100 L 348 100 L 348 150 L 172 150 Z',
      paint: 'body',
      anchor: [296, 138],
      shortEn: 'Bed Tailgate',
      shortAr: 'باب الحوض',
      details: [
        { d: roundRect(244, 106, 32, 6, 2), paint: 'dark' },
        { d: roundRect(184, 117, 152, 26, 3), paint: 'seam' },
      ],
    },
    {
      zone: 'rer_taillight_l',
      d: TAIL_LAMP,
      paint: 'taillamp',
      anchor: [157, 112],
      shortEn: 'Tail Light LH',
      shortAr: 'أسطب يسار',
    },
    {
      zone: 'rer_taillight_r',
      d: TAIL_LAMP,
      paint: 'taillamp',
      transform: MIRROR_X,
      anchor: [363, 112],
      shortEn: 'Tail Light RH',
      shortAr: 'أسطب يمين',
    },
    {
      zone: 'rer_bumper',
      d: 'M 142 152 L 378 152 L 380 170 C 380 180 376 186 366 186 L 154 186 C 144 186 140 180 140 170 Z',
      paint: 'body',
      anchor: [236, 176],
      shortEn: 'Rear Bumper',
      shortAr: 'الصدام الخلفي',
      details: [
        { d: roundRect(236, 156, 48, 12, 1.5), paint: 'plate' },
        { d: 'M 214 172 L 306 172 L 302 181 L 218 181 Z', paint: 'dark' },
      ],
    },
    {
      zone: 'rer_exhaust',
      d: ellipse(334, 189, 12, 5),
      paint: 'part-dark',
      anchor: [334, 189],
      shortEn: 'Exhaust Pipe',
      shortAr: 'الشكمان',
    },
  ],
  over: [],
};

export const PICKUP = {
  front: FRONT,
  rear: REAR,
  left: LEFT_SIDE,
  right: mirrorSideView(LEFT_SIDE),
};
