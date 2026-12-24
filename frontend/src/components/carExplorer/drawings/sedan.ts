import type { ViewDrawing } from '../drawingTypes';
import { MIRROR_X } from '../layout';
import { mirrorSideView } from '../mirror';
import { ellipse, roundRect, sideWheel } from './common';

/*
 * Generic 4-door sedan. Original drawing made for this product from plain proportions
 * (about 4.8 m long, 1.45 m high, 2.8 m wheelbase). It is deliberately not any real model:
 * no badges, no maker grille shape, no signature lamp graphics.
 *
 * Local frame 520 x 235, ground at y = 197. Side view: nose on the LEFT, this is the car's LH (driver) side.
 */

const GROUND = 197;
const WHEEL_Y = 166;
const FRONT_X = 142;
const REAR_X = 380;

/* ------------------------------- Left side (LH) ------------------------------- */

const SIDE_BODY =
  'M 60 172 C 54 160 52 140 56 130 C 58 124 64 120 74 118 L 120 112 L 186 106 ' +
  'C 210 92 236 76 262 70 C 300 64 340 64 362 70 C 390 80 412 96 428 104 L 462 108 ' +
  'C 470 110 474 116 474 124 L 476 150 C 476 164 472 172 466 176 L 415 176 L 415 166 ' +
  'A 35 35 0 0 0 345 166 L 345 176 L 177 176 L 177 166 A 35 35 0 0 0 107 166 L 107 176 ' +
  'L 70 176 C 64 176 61 174 60 172 Z';

const LEFT_SIDE: ViewDrawing = {
  under: [
    { d: ellipse(266, GROUND, 214, 5), paint: 'shadow' },
    { d: 'M 107 177 L 107 166 A 35 35 0 0 1 177 166 L 177 177 Z', paint: 'cavity' },
    { d: 'M 345 177 L 345 166 A 35 35 0 0 1 415 166 L 415 177 Z', paint: 'cavity' },
    { d: SIDE_BODY, paint: 'body' },
  ],
  zones: [
    {
      zone: 'lft_fender_front',
      d: 'M 98 121 L 186 111 L 186 176 L 177 176 L 177 166 A 35 35 0 0 0 107 166 L 107 160 C 101 150 98 136 98 121 Z',
      paint: 'body',
      anchor: [146, 122],
      shortEn: 'Front Fender LH',
      shortAr: 'رفرف أمامي يسار',
    },
    {
      zone: 'lft_door_front',
      d: 'M 186 176 L 186 110 L 192 107 C 214 94 238 80 262 74 C 274 72 286 71 294 71 L 294 176 Z',
      paint: 'body',
      anchor: [240, 144],
      shortEn: 'Front Door LH',
      shortAr: 'باب أمامي يسار',
      details: [
        { d: 'M 200 108 C 218 96 240 83 262 78 C 274 76 282 76 288 76 L 288 108 Z', paint: 'glass' },
        { d: 'M 288 75 L 294 74.5 L 294 109 L 288 109 Z', paint: 'pillar' },
        { d: 'M 194 111 L 294 111', paint: 'line' },
        { d: roundRect(256, 120, 22, 5, 2.5), paint: 'dark' },
      ],
    },
    {
      zone: 'lft_door_rear',
      d: 'M 294 176 L 294 71 C 318 70 338 70 352 72 L 398 108 L 390 125.2 A 42 42 0 0 0 338 166 L 338 176 Z',
      paint: 'body',
      anchor: [324, 144],
      shortEn: 'Rear Door LH',
      shortAr: 'باب خلفي يسار',
      details: [
        { d: 'M 300 76 C 318 75 334 75 348 76 L 388 107 L 300 108 Z', paint: 'glass' },
        { d: 'M 294 74.5 L 300 75 L 300 109 L 294 109 Z', paint: 'pillar' },
        { d: 'M 294 111 L 396 110', paint: 'line' },
        { d: roundRect(344, 120, 22, 5, 2.5), paint: 'dark' },
      ],
    },
    {
      zone: 'lft_quarter',
      d:
        'M 352 72 L 362 70 C 390 80 412 96 426 104 L 430 107 L 465 111 L 462 134 ' +
        'C 446 136 428 146 419 158 L 415 166 A 35 35 0 0 0 345 166 L 338 166 A 42 42 0 0 1 390 125.2 L 398 108 Z',
      paint: 'body',
      anchor: [444, 136],
      shortEn: 'Rear Fender LH',
      shortAr: 'رفرف خلفي يسار',
    },
    {
      // One side only: never mirrored to the right side view
      zone: 'bdy_fuel_door',
      d: roundRect(404, 113, 16, 12, 3),
      paint: 'body',
      anchor: [412, 119],
      shortEn: 'Fuel Door',
      shortAr: 'باب البنزين',
      oneSide: true,
    },
    {
      zone: 'lft_mirror',
      d: 'M 194 108 L 199 96 C 201 92 205 90 211 90 L 222 91 C 226 92 228 95 227 99 L 223 108 Z',
      paint: 'body',
      anchor: [211, 99],
      shortEn: 'Side Mirror LH',
      shortAr: 'مراية يسار',
      details: [{ d: 'M 203 104 L 222 104', paint: 'seam' }],
    },
  ],
  over: [
    // Lamps, bumper parts, sill and wheels
    { d: 'M 58 130 C 60 123 68 119 80 118 L 104 115.5 L 101 126 C 88 128 72 130 58 133 Z', paint: 'headlamp' },
    { d: 'M 462 111 C 470 112 474 117 474.5 123 L 475 132 L 456 131 C 455 124 457 116 462 111 Z', paint: 'taillamp' },
    { d: 'M 62 160 C 74 158 90 157 102 157 L 104 166 C 92 166 76 167 64 168 Z', paint: 'dark' },
    { d: 'M 428 170 L 468 170 L 466 175 L 428 175 Z', paint: 'dark' },
    { d: 'M 186 176 L 338 176 L 336 180 L 188 180 Z', paint: 'dark' },
    ...sideWheel(FRONT_X, WHEEL_Y),
    ...sideWheel(REAR_X, WHEEL_Y),
  ],
};

/* ----------------------------- Front and rear views ----------------------------- */

const END_BODY =
  'M 150 188 C 144 186 142 176 142 160 L 144 128 C 146 118 154 112 166 108 L 178 100 L 200 44 ' +
  'C 204 38 212 34 222 34 L 298 34 C 308 34 316 38 320 44 L 342 100 L 354 108 ' +
  'C 366 112 374 118 376 128 L 378 160 C 378 176 376 186 370 188 Z';

const END_TYRE = 'M 152 160 L 184 160 L 184 194 Q 184 198 180 198 L 156 198 Q 152 198 152 194 Z';
const END_MIRROR = 'M 182 98 L 152 92 C 142 91 136 96 136 102 L 138 110 L 178 110 Z';

const endUnder: ViewDrawing['under'] = [
  { d: ellipse(260, 199, 128, 5), paint: 'shadow' },
  { d: END_TYRE, paint: 'tyre' },
  { d: END_TYRE, paint: 'tyre', transform: MIRROR_X },
  { d: END_MIRROR, paint: 'body' },
  { d: END_MIRROR, paint: 'body', transform: MIRROR_X },
  { d: END_BODY, paint: 'body' },
];

// Front and rear views are narrow, so they are drawn bigger than the side views
const END_PLACEMENT = { scale: 1.32, offsetY: 8 };

const LOWER_FASCIA =
  'M 145 140 L 208 141 L 214 152 L 306 152 L 312 141 L 375 140 L 376 168 ' +
  'C 376 181 371 188 361 188 L 159 188 C 149 188 144 181 144 168 Z';

// Front view: the car's LH (driver) side is on the viewer's RIGHT
const FRONT: ViewDrawing = {
  under: endUnder,
  placement: END_PLACEMENT,
  zones: [
    {
      zone: 'frt_windshield',
      d: 'M 184 98 L 204 50 C 207 45 212 43 218 43 L 302 43 C 308 43 313 45 316 50 L 336 98 Z',
      paint: 'glass',
      anchor: [236, 66],
      shortEn: 'Windshield',
      shortAr: 'الزجاج الأمامي',
      details: [
        { d: 'M 198 95 L 252 88', paint: 'line' },
        { d: 'M 266 95 L 320 88', paint: 'line' },
      ],
    },
    {
      zone: 'frt_hood',
      d: 'M 168 108 L 180 101 L 340 101 L 352 108 C 338 115 306 118 260 118 C 214 118 182 115 168 108 Z',
      paint: 'body',
      anchor: [292, 109],
      shortEn: 'Hood',
      shortAr: 'الكبوت',
    },
    {
      zone: 'frt_bumper',
      d: LOWER_FASCIA,
      paint: 'body',
      anchor: [296, 184],
      shortEn: 'Front Bumper',
      shortAr: 'الصدام الأمامي',
      details: [
        { d: 'M 204 166 L 316 166 L 310 181 L 210 181 Z', paint: 'dark' },
        { d: roundRect(236, 154, 48, 10, 1.5), paint: 'plate' },
      ],
    },
    {
      zone: 'frt_grille',
      d:
        'M 216 122 L 304 122 C 308 122 310 125 309 129 L 304 146 C 303 149 300 150 296 150 ' +
        'L 224 150 C 220 150 217 149 216 146 L 211 129 C 210 125 212 122 216 122 Z',
      paint: 'dark',
      anchor: [240, 136],
      shortEn: 'Grille',
      shortAr: 'الشبك',
      details: [{ d: 'M 215 130 L 305 130 M 218 137 L 302 137 M 220 144 L 300 144', paint: 'seam' }],
    },
    {
      zone: 'frt_headlight_r',
      d: 'M 148 122 C 160 117 190 117 210 120 L 206 134 C 188 136 166 136 151 134 Z',
      paint: 'headlamp',
      anchor: [176, 127],
      shortEn: 'Headlight RH',
      shortAr: 'شمعة يمين',
      details: [{ d: 'M 156 129 L 202 129', paint: 'line' }],
    },
    {
      zone: 'frt_headlight_l',
      d: 'M 148 122 C 160 117 190 117 210 120 L 206 134 C 188 136 166 136 151 134 Z',
      paint: 'headlamp',
      transform: MIRROR_X,
      anchor: [344, 127],
      shortEn: 'Headlight LH',
      shortAr: 'شمعة يسار',
      details: [{ d: 'M 156 129 L 202 129', paint: 'line', transform: MIRROR_X }],
    },
    {
      zone: 'frt_fog_r',
      d: roundRect(157, 158, 28, 11, 4),
      paint: 'foglamp',
      anchor: [171, 163.5],
      shortEn: 'Fog Lamp RH',
      shortAr: 'ضباب يمين',
    },
    {
      zone: 'frt_fog_l',
      d: roundRect(157, 158, 28, 11, 4),
      paint: 'foglamp',
      transform: MIRROR_X,
      anchor: [349, 163.5],
      shortEn: 'Fog Lamp LH',
      shortAr: 'ضباب يسار',
    },
  ],
  over: [],
};

const TAIL_LAMP = 'M 147 116 L 206 117 L 202 134 L 151 136 C 148 136 146 134 146 131 Z';
const REFLECTOR = roundRect(154, 159, 22, 5, 2);

// Rear view: the car's LH side is on the viewer's LEFT
const REAR: ViewDrawing = {
  under: endUnder,
  placement: END_PLACEMENT,
  zones: [
    {
      zone: 'rer_glass',
      d: 'M 190 98 L 208 52 C 211 47 215 45 221 45 L 299 45 C 305 45 309 47 312 52 L 330 98 Z',
      paint: 'glass',
      anchor: [236, 72],
      shortEn: 'Rear Glass',
      shortAr: 'الزجاج الخلفي',
      details: [
        { d: roundRect(238, 48, 44, 3.5, 1.5), paint: 'taillamp' },
        { d: 'M 204 76 L 316 76 M 200 86 L 320 86', paint: 'line' },
      ],
    },
    {
      zone: 'rer_trunk',
      d: 'M 170 104 L 180 100 L 340 100 L 350 104 L 348 144 L 172 144 Z',
      paint: 'body',
      anchor: [292, 110],
      shortEn: 'Trunk Lid',
      shortAr: 'الشنطة',
      details: [{ d: roundRect(232, 118, 56, 14, 1.5), paint: 'plate' }],
    },
    {
      zone: 'rer_taillight_l',
      d: TAIL_LAMP,
      paint: 'taillamp',
      anchor: [172, 125],
      shortEn: 'Tail Light LH',
      shortAr: 'أسطب يسار',
    },
    {
      zone: 'rer_taillight_r',
      d: TAIL_LAMP,
      paint: 'taillamp',
      transform: MIRROR_X,
      anchor: [348, 125],
      shortEn: 'Tail Light RH',
      shortAr: 'أسطب يمين',
    },
    {
      zone: 'rer_bumper',
      d: 'M 145 144 L 375 144 L 376 168 C 376 181 371 188 361 188 L 159 188 C 149 188 144 181 144 168 Z',
      paint: 'body',
      anchor: [236, 178],
      shortEn: 'Rear Bumper',
      shortAr: 'الصدام الخلفي',
      details: [
        { d: 'M 206 172 L 314 172 L 308 184 L 212 184 Z', paint: 'dark' },
        { d: REFLECTOR, paint: 'taillamp' },
        { d: REFLECTOR, paint: 'taillamp', transform: MIRROR_X },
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

export const SEDAN = {
  front: FRONT,
  rear: REAR,
  left: LEFT_SIDE,
  right: mirrorSideView(LEFT_SIDE),
};
