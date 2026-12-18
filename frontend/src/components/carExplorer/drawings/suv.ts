import type { ViewDrawing } from '../drawingTypes';
import { MIRROR_X } from '../layout';
import { mirrorSideView } from '../mirror';
import { ellipse, roundRect, sideWheel } from './common';

/*
 * Generic mid-size SUV (5 doors, tailgate). Original drawing made for this product from plain proportions
 * (about 4.8 m long, 1.8 m high, 2.8 m wheelbase, high ground clearance). It is deliberately not any real model:
 * no badges, no maker grille shape, no signature lamp graphics.
 *
 * Same local frame and style as the sedan: 520 x 235, ground at y = 197.
 * Side view: nose on the LEFT, this is the car's LH (driver) side.
 */

const GROUND = 197;
const WHEEL_Y = 164;
const FRONT_X = 140;
const REAR_X = 386;
const TYRE_R = 33;
const RIM_R = 22;

/* ------------------------------- Left side (LH) ------------------------------- */

const SIDE_BODY =
  'M 56 168 C 50 156 48 132 52 120 C 54 112 60 108 70 106 L 120 100 L 192 94 ' +
  'C 212 74 228 54 242 46 C 248 43 256 42 266 42 L 440 42 C 452 42 460 46 464 54 L 474 98 ' +
  'L 476 150 C 476 164 472 172 464 174 L 425 174 L 425 164 A 39 39 0 0 0 347 164 L 347 174 ' +
  'L 179 174 L 179 164 A 39 39 0 0 0 101 164 L 101 174 L 66 174 C 60 174 57 171 56 168 Z';

// Dark plastic trim around the wheel arches (typical of any SUV, no maker shape)
const archTrim = (cx: number) =>
  `M ${cx - 44} ${WHEEL_Y} A 44 44 0 0 1 ${cx + 44} ${WHEEL_Y} L ${cx + 39} ${WHEEL_Y} ` +
  `A 39 39 0 0 0 ${cx - 39} ${WHEEL_Y} Z`;

const LEFT_SIDE: ViewDrawing = {
  under: [
    { d: ellipse(266, GROUND, 218, 5), paint: 'shadow' },
    { d: 'M 101 175 L 101 164 A 39 39 0 0 1 179 164 L 179 175 Z', paint: 'cavity' },
    { d: 'M 347 175 L 347 164 A 39 39 0 0 1 425 164 L 425 175 Z', paint: 'cavity' },
    { d: SIDE_BODY, paint: 'body' },
  ],
  zones: [
    {
      zone: 'lft_fender_front',
      d: 'M 100 103 L 192 95 L 192 174 L 179 174 L 179 164 A 39 39 0 0 0 101 164 L 101 160 C 99 146 98 124 100 103 Z',
      paint: 'body',
      anchor: [150, 110],
      shortEn: 'Front Fender LH',
      shortAr: 'رفرف أمامي يسار',
    },
    {
      zone: 'lft_door_front',
      d: 'M 192 174 L 192 96 C 210 78 226 58 240 48 L 304 46 L 304 174 Z',
      paint: 'body',
      anchor: [250, 138],
      shortEn: 'Front Door LH',
      shortAr: 'باب أمامي يسار',
      details: [
        { d: 'M 204 96 C 218 82 230 66 244 54 L 298 52 L 298 96 Z', paint: 'glass' },
        { d: 'M 298 51 L 304 51 L 304 98 L 298 98 Z', paint: 'pillar' },
        { d: 'M 196 100 L 304 100', paint: 'line' },
        { d: roundRect(268, 112, 22, 5, 2.5), paint: 'dark' },
      ],
    },
    {
      zone: 'lft_door_rear',
      d: 'M 304 174 L 304 46 L 398 46 L 398 122.7 A 43 43 0 0 0 343 164 L 343 174 Z',
      paint: 'body',
      anchor: [330, 140],
      shortEn: 'Rear Door LH',
      shortAr: 'باب خلفي يسار',
      details: [
        { d: 'M 310 52 L 386 52 C 390 52 392 54 392 58 L 392 96 L 310 96 Z', paint: 'glass' },
        { d: 'M 304 51 L 310 51 L 310 98 L 304 98 Z', paint: 'pillar' },
        { d: 'M 304 100 L 398 100', paint: 'line' },
        { d: roundRect(356, 112, 22, 5, 2.5), paint: 'dark' },
      ],
    },
    {
      zone: 'lft_quarter',
      d:
        'M 398 46 L 440 46 C 450 46 457 49 460 56 L 470 98 L 470 132 C 454 134 436 142 428 152 ' +
        'L 425 164 A 39 39 0 0 0 347 164 L 343 164 A 43 43 0 0 1 398 122.7 Z',
      paint: 'body',
      anchor: [442, 128],
      shortEn: 'Rear Fender LH',
      shortAr: 'رفرف خلفي يسار',
      details: [
        { d: 'M 404 52 L 436 52 C 446 52 452 55 455 60 L 462 96 L 404 96 Z', paint: 'glass' },
        { d: 'M 398 100 L 468 100', paint: 'line' },
      ],
    },
    {
      // One side only: never mirrored to the right side view
      zone: 'bdy_fuel_door',
      d: roundRect(408, 106, 16, 12, 3),
      paint: 'body',
      anchor: [416, 112],
      shortEn: 'Fuel Door',
      shortAr: 'باب البنزين',
      oneSide: true,
    },
    {
      zone: 'lft_mirror',
      d: 'M 194 100 L 198 86 C 200 81 205 79 212 79 L 226 80 C 231 81 233 85 232 89 L 228 100 Z',
      paint: 'body',
      anchor: [213, 89],
      shortEn: 'Side Mirror LH',
      shortAr: 'مراية يسار',
      details: [{ d: 'M 201 95 L 228 95', paint: 'seam' }],
    },
  ],
  over: [
    // Roof rails, lamps, bumpers, arch trims, side step and wheels
    { d: roundRect(270, 37, 166, 3.5, 1.5), paint: 'dark' },
    { d: 'M 54 118 C 56 111 62 107 72 106 L 104 102.5 L 100 116 C 86 117 70 118 54 121 Z', paint: 'headlamp' },
    { d: 'M 465 98 C 470 98 473 100 474 104 L 475.5 134 L 463 134 C 463 120 463 108 465 98 Z', paint: 'taillamp' },
    { d: 'M 54 152 C 66 150 84 149 100 149 L 101 162 C 86 162 70 163 58 165 Z', paint: 'dark' },
    { d: 'M 430 164 L 472 164 L 470 171 L 430 171 Z', paint: 'dark' },
    { d: archTrim(FRONT_X), paint: 'dark' },
    { d: archTrim(REAR_X), paint: 'dark' },
    { d: 'M 184 174 L 342 174 L 340 180 L 186 180 Z', paint: 'dark' },
    ...sideWheel(FRONT_X, WHEEL_Y, TYRE_R, RIM_R),
    ...sideWheel(REAR_X, WHEEL_Y, TYRE_R, RIM_R),
  ],
};

/* ----------------------------- Front and rear views ----------------------------- */

// Taller and more upright than the sedan; tyres show below the body (high ground clearance)
const END_BODY =
  'M 150 186 C 144 184 142 174 142 160 L 143 112 C 144 102 150 96 160 94 L 176 90 L 194 36 ' +
  'C 197 30 204 26 214 26 L 306 26 C 316 26 323 30 326 36 L 344 90 L 360 94 ' +
  'C 370 96 376 102 377 112 L 378 160 C 378 174 376 184 370 186 Z';

const END_TYRE = 'M 150 154 L 186 154 L 186 194 Q 186 199 181 199 L 155 199 Q 150 199 150 194 Z';
const END_MIRROR = 'M 180 88 L 148 82 C 138 81 132 86 132 93 L 134 101 L 176 101 Z';
const RAIL_POST = roundRect(204, 21, 8, 5, 1.5);

const endUnder: ViewDrawing['under'] = [
  { d: ellipse(260, 199, 130, 5), paint: 'shadow' },
  { d: END_TYRE, paint: 'tyre' },
  { d: END_TYRE, paint: 'tyre', transform: MIRROR_X },
  { d: END_MIRROR, paint: 'body' },
  { d: END_MIRROR, paint: 'body', transform: MIRROR_X },
  { d: RAIL_POST, paint: 'dark' },
  { d: RAIL_POST, paint: 'dark', transform: MIRROR_X },
  { d: END_BODY, paint: 'body' },
];

// Front and rear views are narrow, so they are drawn bigger than the side views
const END_PLACEMENT = { scale: 1.32, offsetY: 8 };

const HEADLAMP = 'M 146 112 C 156 107 186 108 208 112 L 204 126 C 186 128 166 128 148 126 Z';
const FOG_LAMP = roundRect(154, 154, 28, 10, 4);

// Front view: the car's LH (driver) side is on the viewer's RIGHT
const FRONT: ViewDrawing = {
  under: endUnder,
  placement: END_PLACEMENT,
  zones: [
    {
      zone: 'frt_windshield',
      d: 'M 180 88 L 198 42 C 201 37 206 35 212 35 L 308 35 C 314 35 319 37 322 42 L 340 88 Z',
      paint: 'glass',
      anchor: [232, 62],
      shortEn: 'Windshield',
      shortAr: 'الزجاج الأمامي',
      details: [
        { d: 'M 194 85 L 250 78', paint: 'line' },
        { d: 'M 266 85 L 322 78', paint: 'line' },
      ],
    },
    {
      zone: 'frt_hood',
      d: 'M 162 98 L 178 92 L 342 92 L 358 98 C 342 106 306 109 260 109 C 214 109 178 106 162 98 Z',
      paint: 'body',
      anchor: [292, 100],
      shortEn: 'Hood',
      shortAr: 'الكبوت',
    },
    {
      zone: 'frt_bumper',
      d:
        'M 144 134 L 206 135 L 212 150 L 308 150 L 314 135 L 376 134 L 377 166 ' +
        'C 377 179 372 186 362 186 L 158 186 C 148 186 143 179 143 166 Z',
      paint: 'body',
      anchor: [296, 180],
      shortEn: 'Front Bumper',
      shortAr: 'الصدام الأمامي',
      details: [
        { d: 'M 206 163 L 314 163 L 309 174 L 211 174 Z', paint: 'dark' },
        { d: roundRect(236, 152, 48, 9, 1.5), paint: 'plate' },
        { d: 'M 218 177 L 302 177 L 298 185 L 222 185 Z', paint: 'part' },
      ],
    },
    {
      zone: 'frt_grille',
      d:
        'M 214 112 L 306 112 C 310 112 312 115 311 119 L 307 142 C 306 146 303 147 299 147 ' +
        'L 221 147 C 217 147 214 146 213 142 L 209 119 C 208 115 210 112 214 112 Z',
      paint: 'dark',
      anchor: [240, 130],
      shortEn: 'Grille',
      shortAr: 'الشبك',
      details: [{ d: 'M 211 123 L 309 123 M 213 134 L 307 134 M 260 112 L 260 147', paint: 'seam' }],
    },
    {
      zone: 'frt_headlight_r',
      d: HEADLAMP,
      paint: 'headlamp',
      anchor: [174, 118],
      shortEn: 'Headlight RH',
      shortAr: 'شمعة يمين',
      details: [{ d: 'M 154 119 L 200 119', paint: 'line' }],
    },
    {
      zone: 'frt_headlight_l',
      d: HEADLAMP,
      paint: 'headlamp',
      transform: MIRROR_X,
      anchor: [346, 118],
      shortEn: 'Headlight LH',
      shortAr: 'شمعة يسار',
      details: [{ d: 'M 154 119 L 200 119', paint: 'line', transform: MIRROR_X }],
    },
    {
      zone: 'frt_fog_r',
      d: FOG_LAMP,
      paint: 'foglamp',
      anchor: [168, 159],
      shortEn: 'Fog Lamp RH',
      shortAr: 'ضباب يمين',
    },
    {
      zone: 'frt_fog_l',
      d: FOG_LAMP,
      paint: 'foglamp',
      transform: MIRROR_X,
      anchor: [352, 159],
      shortEn: 'Fog Lamp LH',
      shortAr: 'ضباب يسار',
    },
  ],
  over: [],
};

// Tall lamps at the rear corners, beside the tailgate
const TAIL_LAMP = 'M 148 100 L 172 96 L 172 136 L 151 138 C 148 138 146 136 146 133 L 146 104 C 146 102 147 100 148 100 Z';
const REFLECTOR = roundRect(152, 156, 22, 5, 2);

// Rear view: the car's LH side is on the viewer's LEFT. rer_trunk is labelled "Tailgate" for this body.
const REAR: ViewDrawing = {
  under: endUnder,
  placement: END_PLACEMENT,
  zones: [
    {
      zone: 'rer_glass',
      d: 'M 186 86 L 200 42 C 203 37 207 35 213 35 L 307 35 C 313 35 317 37 320 42 L 334 86 Z',
      paint: 'glass',
      anchor: [232, 62],
      shortEn: 'Rear Glass',
      shortAr: 'الزجاج الخلفي',
      details: [
        { d: roundRect(240, 37, 40, 3.5, 1.5), paint: 'taillamp' },
        { d: 'M 196 64 L 324 64 M 192 75 L 328 75', paint: 'line' },
        { d: 'M 262 84 L 300 72', paint: 'seam' },
      ],
    },
    {
      zone: 'rer_trunk',
      d: 'M 176 92 L 188 88 L 332 88 L 344 92 L 344 146 L 176 146 Z',
      paint: 'body',
      anchor: [292, 100],
      shortEn: 'Tailgate',
      shortAr: 'الباب الخلفي',
      details: [
        { d: roundRect(244, 104, 32, 5, 2), paint: 'dark' },
        { d: roundRect(232, 116, 56, 14, 1.5), paint: 'plate' },
      ],
    },
    {
      zone: 'rer_taillight_l',
      d: TAIL_LAMP,
      paint: 'taillamp',
      anchor: [160, 116],
      shortEn: 'Tail Light LH',
      shortAr: 'أسطب يسار',
    },
    {
      zone: 'rer_taillight_r',
      d: TAIL_LAMP,
      paint: 'taillamp',
      transform: MIRROR_X,
      anchor: [360, 116],
      shortEn: 'Tail Light RH',
      shortAr: 'أسطب يمين',
    },
    {
      zone: 'rer_bumper',
      d: 'M 144 146 L 376 146 L 377 166 C 377 179 372 186 362 186 L 158 186 C 148 186 143 179 143 166 Z',
      paint: 'body',
      anchor: [236, 176],
      shortEn: 'Rear Bumper',
      shortAr: 'الصدام الخلفي',
      details: [
        { d: 'M 204 170 L 316 170 L 310 182 L 210 182 Z', paint: 'dark' },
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

export const SUV = {
  front: FRONT,
  rear: REAR,
  left: LEFT_SIDE,
  right: mirrorSideView(LEFT_SIDE),
};
