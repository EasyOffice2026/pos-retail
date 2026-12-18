import type { ViewDrawing } from '../drawingTypes';
import { MIRROR_X } from '../layout';
import { mirrorSideView } from '../mirror';
import { ellipse, roundRect, sideWheel } from './common';

/*
 * Generic 5-door hatchback. Original drawing made for this product from plain proportions
 * (about 4.2 m long, 1.48 m high, 2.6 m wheelbase). It is deliberately not any real model:
 * no badges, no maker grille shape, no signature lamp graphics.
 *
 * Local frame 520 x 235, ground at y = 197. Side view: nose on the LEFT, this is the car's LH (driver) side.
 */

const GROUND = 197;
const WHEEL_Y = 166;
const FRONT_X = 138;
const REAR_X = 368;

/* ------------------------------- Left side (LH) ------------------------------- */

const SIDE_BODY =
  'M 64 172 C 58 160 56 142 60 132 C 62 126 68 122 78 120 L 120 113 L 180 106 ' +
  'C 204 90 228 72 254 64 C 290 57 350 57 392 63 C 404 67 414 80 422 98 L 430 112 ' +
  'C 436 116 438 122 438 130 L 440 152 C 440 166 436 174 430 176 L 403 176 L 403 166 ' +
  'A 35 35 0 0 0 333 166 L 333 176 L 173 176 L 173 166 A 35 35 0 0 0 103 166 L 103 176 ' +
  'L 74 176 C 68 176 65 174 64 172 Z';

const LEFT_SIDE: ViewDrawing = {
  under: [
    { d: ellipse(252, GROUND, 196, 5), paint: 'shadow' },
    { d: 'M 103 177 L 103 166 A 35 35 0 0 1 173 166 L 173 177 Z', paint: 'cavity' },
    { d: 'M 333 177 L 333 166 A 35 35 0 0 1 403 166 L 403 177 Z', paint: 'cavity' },
    { d: SIDE_BODY, paint: 'body' },
  ],
  zones: [
    {
      zone: 'lft_fender_front',
      d: 'M 96 122 L 182 111 L 182 176 L 173 176 L 173 166 A 35 35 0 0 0 103 166 L 103 160 C 98 150 96 136 96 122 Z',
      paint: 'body',
      anchor: [140, 122],
      shortEn: 'Front Fender LH',
      shortAr: 'رفرف أمامي يسار',
    },
    {
      zone: 'lft_door_front',
      d: 'M 182 176 L 182 110 L 188 107 C 208 92 230 76 254 68 C 260 66 266 66 272 66 L 272 176 Z',
      paint: 'body',
      anchor: [226, 142],
      shortEn: 'Front Door LH',
      shortAr: 'باب أمامي يسار',
      details: [
        { d: 'M 196 107 C 214 95 234 81 256 73 C 260 72 264 71 266 71 L 266 107 Z', paint: 'glass' },
        { d: 'M 266 70 L 272 69.5 L 272 108 L 266 108 Z', paint: 'pillar' },
        { d: 'M 190 110 L 272 110', paint: 'line' },
        { d: roundRect(238, 120, 22, 5, 2.5), paint: 'dark' },
      ],
    },
    {
      zone: 'lft_door_rear',
      d: 'M 272 176 L 272 66 C 296 64 318 64 336 65 L 362 104 L 358 125.2 A 42 42 0 0 0 326 166 L 326 176 Z',
      paint: 'body',
      anchor: [296, 156],
      shortEn: 'Rear Door LH',
      shortAr: 'باب خلفي يسار',
      details: [
        { d: 'M 278 70 C 298 69 316 69 332 70 L 354 104 L 278 105 Z', paint: 'glass' },
        { d: 'M 272 69.5 L 278 70 L 278 106 L 272 106 Z', paint: 'pillar' },
        { d: 'M 272 110 L 360 109', paint: 'line' },
        { d: roundRect(306, 120, 22, 5, 2.5), paint: 'dark' },
      ],
    },
    {
      // Includes the small rear side window and the pillar behind it
      zone: 'lft_quarter',
      d:
        'M 336 65 L 372 61 C 382 61 388 62 392 63 C 404 67 414 80 422 98 L 430 112 L 436 136 ' +
        'C 420 138 408 148 404 160 L 403 166 A 35 35 0 0 0 333 166 L 326 166 A 42 42 0 0 1 358 125.2 L 362 104 Z',
      paint: 'body',
      anchor: [412, 128],
      shortEn: 'Rear Fender LH',
      shortAr: 'رفرف خلفي يسار',
      details: [{ d: 'M 344 66 L 370 66 C 378 74 384 86 388 100 L 366 101 Z', paint: 'glass' }],
    },
    {
      // One side only: never mirrored to the right side view
      zone: 'bdy_fuel_door',
      d: roundRect(384, 108, 15, 12, 3),
      paint: 'body',
      anchor: [391.5, 114],
      shortEn: 'Fuel Door',
      shortAr: 'باب البنزين',
      oneSide: true,
    },
    {
      zone: 'lft_mirror',
      d: 'M 190 108 L 195 96 C 197 92 201 90 207 90 L 218 91 C 222 92 224 95 223 99 L 219 108 Z',
      paint: 'body',
      anchor: [207, 99],
      shortEn: 'Side Mirror LH',
      shortAr: 'مراية يسار',
      details: [{ d: 'M 199 104 L 218 104', paint: 'seam' }],
    },
  ],
  over: [
    // Roof spoiler, lamps, bumper parts, sill and wheels
    { d: 'M 380 60.5 L 396 62 C 400 63 401 66 398 67.5 L 384 66 Z', paint: 'dark' },
    { d: 'M 60 132 C 62 125 70 121 82 120 L 108 116 L 105 127 C 92 129 76 131 60 134 Z', paint: 'headlamp' },
    { d: 'M 423 101 L 430 112 C 434 116 436 120 436.5 126 L 425 125 C 423 117 422 108 423 101 Z', paint: 'taillamp' },
    { d: 'M 64 160 C 76 158 90 157 100 157 L 101 166 C 90 166 76 167 66 168 Z', paint: 'dark' },
    { d: 'M 408 170 L 434 170 L 432 175 L 408 175 Z', paint: 'dark' },
    { d: 'M 182 176 L 326 176 L 324 180 L 184 180 Z', paint: 'dark' },
    ...sideWheel(FRONT_X, WHEEL_Y),
    ...sideWheel(REAR_X, WHEEL_Y),
  ],
};

/* ----------------------------- Front and rear views ----------------------------- */

const END_BODY =
  'M 156 188 C 150 186 148 176 148 160 L 150 128 C 152 118 160 112 170 108 L 182 100 L 202 44 ' +
  'C 206 38 214 34 224 34 L 296 34 C 306 34 314 38 318 44 L 338 100 L 350 108 ' +
  'C 360 112 368 118 370 128 L 372 160 C 372 176 370 186 364 188 Z';

const END_TYRE = 'M 158 160 L 188 160 L 188 194 Q 188 198 184 198 L 162 198 Q 158 198 158 194 Z';
const END_MIRROR = 'M 186 98 L 158 92 C 148 91 142 96 142 102 L 144 110 L 182 110 Z';

const endUnder: ViewDrawing['under'] = [
  { d: ellipse(260, 199, 122, 5), paint: 'shadow' },
  { d: END_TYRE, paint: 'tyre' },
  { d: END_TYRE, paint: 'tyre', transform: MIRROR_X },
  { d: END_MIRROR, paint: 'body' },
  { d: END_MIRROR, paint: 'body', transform: MIRROR_X },
  { d: END_BODY, paint: 'body' },
];

// Front and rear views are narrow, so they are drawn bigger than the side views
const END_PLACEMENT = { scale: 1.32, offsetY: 8 };

const LOWER_FASCIA = 'M 151 136 L 369 136 L 370 168 C 370 181 366 188 356 188 L 164 188 C 154 188 150 181 150 168 Z';
const HEADLAMP = 'M 152 119 L 212 121 L 205 132 L 156 132 C 153 132 152 130 152 127 Z';

// Front view: the car's LH (driver) side is on the viewer's RIGHT
const FRONT: ViewDrawing = {
  under: endUnder,
  placement: END_PLACEMENT,
  zones: [
    {
      zone: 'frt_windshield',
      d: 'M 188 98 L 206 50 C 209 45 214 43 220 43 L 300 43 C 306 43 311 45 314 50 L 332 98 Z',
      paint: 'glass',
      anchor: [236, 66],
      shortEn: 'Windshield',
      shortAr: 'الزجاج الأمامي',
      details: [
        { d: 'M 200 95 L 252 88', paint: 'line' },
        { d: 'M 266 95 L 318 88', paint: 'line' },
      ],
    },
    {
      zone: 'frt_hood',
      d: 'M 172 108 L 184 101 L 336 101 L 348 108 C 334 115 304 118 260 118 C 216 118 186 115 172 108 Z',
      paint: 'body',
      anchor: [292, 109],
      shortEn: 'Hood',
      shortAr: 'الكبوت',
    },
    {
      zone: 'frt_bumper',
      d: LOWER_FASCIA,
      paint: 'body',
      anchor: [300, 183],
      shortEn: 'Front Bumper',
      shortAr: 'الصدام الأمامي',
      details: [
        // Wide lower intake with the plate on it
        { d: 'M 200 146 L 320 146 L 312 176 L 208 176 Z', paint: 'dark' },
        { d: roundRect(236, 154, 48, 10, 1.5), paint: 'plate' },
      ],
    },
    {
      // Slim upper grille between the headlights
      zone: 'frt_grille',
      d: 'M 216 122 L 304 122 L 299 132 L 221 132 Z',
      paint: 'dark',
      anchor: [240, 127],
      shortEn: 'Grille',
      shortAr: 'الشبك',
      details: [{ d: 'M 219 127 L 301 127', paint: 'seam' }],
    },
    {
      zone: 'frt_headlight_r',
      d: HEADLAMP,
      paint: 'headlamp',
      anchor: [176, 126],
      shortEn: 'Headlight RH',
      shortAr: 'شمعة يمين',
      details: [{ d: 'M 160 126 L 204 126', paint: 'line' }],
    },
    {
      zone: 'frt_headlight_l',
      d: HEADLAMP,
      paint: 'headlamp',
      transform: MIRROR_X,
      anchor: [344, 126],
      shortEn: 'Headlight LH',
      shortAr: 'شمعة يسار',
      details: [{ d: 'M 160 126 L 204 126', paint: 'line', transform: MIRROR_X }],
    },
    {
      zone: 'frt_fog_r',
      d: roundRect(160, 154, 24, 10, 4),
      paint: 'foglamp',
      anchor: [172, 159],
      shortEn: 'Fog Lamp RH',
      shortAr: 'ضباب يمين',
    },
    {
      zone: 'frt_fog_l',
      d: roundRect(160, 154, 24, 10, 4),
      paint: 'foglamp',
      transform: MIRROR_X,
      anchor: [348, 159],
      shortEn: 'Fog Lamp LH',
      shortAr: 'ضباب يسار',
    },
  ],
  over: [],
};

// Tall tail lamps on the rear corners, beside the tailgate
const TAIL_LAMP = 'M 172 108 L 180 104 L 182 140 L 156 142 C 152 142 151 139 151 135 L 152 122 C 154 116 162 111 172 108 Z';
const REFLECTOR = roundRect(160, 160, 22, 5, 2);

// Rear view: the car's LH side is on the viewer's LEFT
const REAR: ViewDrawing = {
  under: [...endUnder, { d: 'M 206 40 L 314 40 C 318 40 320 42 318 46 L 202 46 C 200 42 202 40 206 40 Z', paint: 'dark' }],
  placement: END_PLACEMENT,
  zones: [
    {
      zone: 'rer_glass',
      d: 'M 196 94 L 210 52 C 213 47 217 46 223 46 L 297 46 C 303 46 307 47 310 52 L 324 94 Z',
      paint: 'glass',
      anchor: [236, 72],
      shortEn: 'Rear Glass',
      shortAr: 'الزجاج الخلفي',
      details: [
        { d: roundRect(240, 48, 40, 3.5, 1.5), paint: 'taillamp' },
        { d: 'M 206 70 L 314 70 M 202 80 L 318 80', paint: 'line' },
        { d: 'M 260 91 L 234 78', paint: 'line' },
      ],
    },
    {
      // Hatchback: the tailgate (lower panel; its glass is the Rear Glass part)
      zone: 'rer_trunk',
      d: 'M 184 98 L 336 98 L 335 148 L 185 148 Z',
      paint: 'body',
      anchor: [304, 140],
      shortEn: 'Tailgate',
      shortAr: 'الباب الخلفي',
      details: [
        { d: roundRect(232, 118, 56, 14, 1.5), paint: 'plate' },
        { d: roundRect(248, 108, 24, 4, 2), paint: 'dark' },
      ],
    },
    {
      zone: 'rer_taillight_l',
      d: TAIL_LAMP,
      paint: 'taillamp',
      anchor: [166, 124],
      shortEn: 'Tail Light LH',
      shortAr: 'أسطب يسار',
    },
    {
      zone: 'rer_taillight_r',
      d: TAIL_LAMP,
      paint: 'taillamp',
      transform: MIRROR_X,
      anchor: [354, 124],
      shortEn: 'Tail Light RH',
      shortAr: 'أسطب يمين',
    },
    {
      zone: 'rer_bumper',
      d: 'M 151 148 L 369 148 L 370 168 C 370 181 366 188 356 188 L 164 188 C 154 188 150 181 150 168 Z',
      paint: 'body',
      anchor: [236, 178],
      shortEn: 'Rear Bumper',
      shortAr: 'الصدام الخلفي',
      details: [
        { d: 'M 208 174 L 312 174 L 306 185 L 214 185 Z', paint: 'dark' },
        { d: REFLECTOR, paint: 'taillamp' },
        { d: REFLECTOR, paint: 'taillamp', transform: MIRROR_X },
      ],
    },
    {
      zone: 'rer_exhaust',
      d: ellipse(330, 189, 11, 5),
      paint: 'part-dark',
      anchor: [330, 189],
      shortEn: 'Exhaust Pipe',
      shortAr: 'الشكمان',
    },
  ],
  over: [],
};

export const HATCHBACK = {
  front: FRONT,
  rear: REAR,
  left: LEFT_SIDE,
  right: mirrorSideView(LEFT_SIDE),
};
