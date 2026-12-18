import type { ViewDrawing } from '../drawingTypes';
import { MIRROR_X } from '../layout';
import { mirrorSideView } from '../mirror';
import { ellipse, roundRect, sideWheel } from './common';

/*
 * Generic high-roof van (passenger / panel van with a short nose). Original drawing made for this product
 * from plain proportions (about 5.3 m long, 2.25 m high, 3.0 m wheelbase). It is deliberately not any
 * real model: no badges, no maker grille shape, no signature lamp graphics.
 * Sliding side door on both sides (the right side view is the left side mirrored), lift-up rear door.
 *
 * Local frame 520 x 235, ground at y = 197. Side view: nose on the LEFT, this is the van's LH (driver) side.
 */

const GROUND = 197;
const TYRE_R = 28;
const RIM_R = 18;
const WHEEL_Y = GROUND - TYRE_R;
const FRONT_X = 120;
const REAR_X = 370;

/* ------------------------------- Left side (LH) ------------------------------- */

const SIDE_BODY =
  'M 48 178 C 42 176 40 168 40 158 L 42 124 C 42 116 46 112 54 110 L 96 100 C 104 98 110 96 114 94 ' +
  'L 152 26 C 156 18 162 14 172 14 L 464 14 C 474 14 480 20 480 30 L 482 166 C 482 174 478 178 472 178 ' +
  'L 404 178 L 404 169 A 34 34 0 0 0 336 169 L 336 178 L 154 178 L 154 169 A 34 34 0 0 0 86 169 L 86 178 Z';

const LEFT_SIDE: ViewDrawing = {
  under: [
    { d: ellipse(262, GROUND, 228, 5), paint: 'shadow' },
    { d: 'M 86 179 L 86 169 A 34 34 0 0 1 154 169 L 154 179 Z', paint: 'cavity' },
    { d: 'M 336 179 L 336 169 A 34 34 0 0 1 404 169 L 404 179 Z', paint: 'cavity' },
    { d: SIDE_BODY, paint: 'body' },
    // Small fixed glass between the windshield pillar and the front door
    { d: 'M 120 98 L 152 38 L 154 98 Z', paint: 'glass' },
  ],
  zones: [
    {
      zone: 'lft_fender_front',
      d: 'M 58 118 L 96 108 L 132 100 L 132 137.2 A 34 34 0 0 0 86 169 L 86 160 C 74 158 62 156 60 150 C 58 140 58 128 58 118 Z',
      paint: 'body',
      anchor: [106, 124],
      shortEn: 'Front Fender LH',
      shortAr: 'رفرف أمامي يسار',
    },
    {
      zone: 'lft_door_front',
      d: 'M 158 178 L 154 178 L 154 169 A 34 34 0 0 0 132 137.2 L 132 100 L 160 40 C 162 36 166 34 170 34 L 212 34 L 212 178 Z',
      paint: 'body',
      anchor: [186, 144],
      shortEn: 'Front Door LH',
      shortAr: 'باب أمامي يسار',
      details: [
        { d: 'M 142 96 L 164 48 C 166 44 168 42 172 42 L 206 42 L 206 96 Z', paint: 'glass' },
        { d: 'M 206 41 L 212 41 L 212 98 L 206 98 Z', paint: 'pillar' },
        { d: 'M 136 100 L 212 100', paint: 'line' },
        { d: roundRect(180, 108, 22, 5, 2.5), paint: 'dark' },
      ],
    },
    {
      // Van: the sliding side door
      zone: 'lft_door_rear',
      d: 'M 212 178 L 212 34 L 300 34 L 300 178 Z',
      paint: 'body',
      anchor: [256, 144],
      shortEn: 'Sliding Door LH',
      shortAr: 'باب جرار يسار',
      details: [
        { d: roundRect(218, 42, 76, 54, 3), paint: 'glass' },
        { d: 'M 212 100 L 300 100', paint: 'line' },
        { d: roundRect(222, 108, 22, 5, 2.5), paint: 'dark' },
      ],
    },
    {
      zone: 'lft_quarter',
      d:
        'M 300 34 L 468 34 C 472 34 474 36 474 40 L 476 178 L 404 178 L 404 169 ' +
        'A 34 34 0 0 0 336 169 L 336 178 L 300 178 Z',
      paint: 'body',
      anchor: [444, 136],
      shortEn: 'Rear Side Panel LH',
      shortAr: 'الجنب الخلفي يسار',
      details: [
        { d: roundRect(306, 42, 76, 54, 3), paint: 'glass' },
        { d: roundRect(388, 42, 78, 54, 3), paint: 'glass' },
      ],
    },
    {
      // One side only: never mirrored to the right side view
      zone: 'bdy_fuel_door',
      d: roundRect(310, 110, 15, 12, 3),
      paint: 'body',
      anchor: [317.5, 116],
      shortEn: 'Fuel Door',
      shortAr: 'باب البنزين',
      oneSide: true,
    },
    {
      zone: 'lft_mirror',
      d:
        'M 138 98 L 132 98 L 132 106 C 132 109 130 110 127 110 L 122 110 C 119 110 118 108 118 105 ' +
        'L 118 76 C 118 73 119 72 122 72 L 128 72 C 131 72 132 73 132 76 L 132 92 L 140 92 Z',
      paint: 'dark',
      anchor: [125, 86],
      shortEn: 'Side Mirror LH',
      shortAr: 'مراية يسار',
    },
  ],
  over: [
    // Sliding door rail, lamps, bumpers, sill and wheels
    { d: 'M 300 98 L 470 98 L 470 101 L 300 101 Z', paint: 'dark' },
    { d: 'M 42 124 C 42 117 46 113 54 111 L 80 105 L 82 118 L 42 126 Z', paint: 'headlamp' },
    { d: 'M 476 104 L 481 104 L 481.5 142 L 476.5 142 Z', paint: 'taillamp' },
    { d: 'M 41 160 L 84 160 L 86 170 L 86 178 L 48 178 C 43 176 41 170 41 164 Z', paint: 'dark' },
    { d: 'M 404 170 L 482 170 C 482 175 479 178 474 178 L 404 178 Z', paint: 'dark' },
    { d: 'M 154 178 L 336 178 L 334 182 L 156 182 Z', paint: 'dark' },
    ...sideWheel(FRONT_X, WHEEL_Y, TYRE_R, RIM_R),
    ...sideWheel(REAR_X, WHEEL_Y, TYRE_R, RIM_R),
  ],
};

/* ----------------------------- Front and rear views ----------------------------- */

// Tall and boxy: almost straight sides up to the high roof
const END_BODY =
  'M 150 190 C 144 188 142 180 142 168 L 144 112 C 144 108 146 106 150 104 L 156 26 ' +
  'C 157 17 163 12 172 12 L 348 12 C 357 12 363 17 364 26 L 370 104 C 374 106 376 108 376 112 ' +
  'L 378 168 C 378 180 376 188 370 190 Z';

const END_TYRE = 'M 152 162 L 182 162 L 182 194 Q 182 198 178 198 L 156 198 Q 152 198 152 194 Z';
// Tall van mirror on an arm
const END_MIRROR =
  'M 154 92 L 138 90 L 138 72 C 138 68 136 66 132 66 L 126 66 C 122 66 120 68 120 72 L 120 104 ' +
  'C 120 108 122 110 126 110 L 132 110 C 136 110 138 108 138 104 L 138 98 L 154 98 Z';

const endUnder: ViewDrawing['under'] = [
  { d: ellipse(260, 199, 130, 5), paint: 'shadow' },
  { d: END_TYRE, paint: 'tyre' },
  { d: END_TYRE, paint: 'tyre', transform: MIRROR_X },
  { d: END_MIRROR, paint: 'dark' },
  { d: END_MIRROR, paint: 'dark', transform: MIRROR_X },
  { d: END_BODY, paint: 'body' },
];

// Front and rear views are narrow, so they are drawn bigger than the side views
const END_PLACEMENT = { scale: 1.32, offsetY: 8 };

const HEADLAMP = 'M 150 120 L 196 122 L 196 142 L 154 142 C 151 142 150 140 150 137 Z';

// Front view: the van's LH (driver) side is on the viewer's RIGHT
const FRONT: ViewDrawing = {
  under: endUnder,
  placement: END_PLACEMENT,
  zones: [
    {
      zone: 'frt_windshield',
      d: 'M 164 100 L 168 42 C 168.5 36 172 33 178 33 L 342 33 C 348 33 351.5 36 352 42 L 356 100 Z',
      paint: 'glass',
      anchor: [232, 64],
      shortEn: 'Windshield',
      shortAr: 'الزجاج الأمامي',
      details: [
        { d: 'M 176 96 L 246 88', paint: 'line' },
        { d: 'M 268 96 L 338 88', paint: 'line' },
      ],
    },
    {
      zone: 'frt_hood',
      d: 'M 150 109 L 156 104 L 364 104 L 370 109 C 346 116 304 118 260 118 C 216 118 174 116 150 109 Z',
      paint: 'body',
      anchor: [292, 110],
      shortEn: 'Hood',
      shortAr: 'الكبوت',
    },
    {
      zone: 'frt_bumper',
      d: 'M 145 148 L 375 148 L 376 172 C 376 184 371 190 361 190 L 159 190 C 149 190 144 184 144 172 Z',
      paint: 'body',
      anchor: [300, 182],
      shortEn: 'Front Bumper',
      shortAr: 'الصدام الأمامي',
      details: [
        { d: 'M 196 172 L 324 172 L 318 185 L 202 185 Z', paint: 'dark' },
        { d: roundRect(236, 156, 48, 10, 1.5), paint: 'plate' },
      ],
    },
    {
      zone: 'frt_grille',
      d: roundRect(202, 122, 116, 22, 4),
      paint: 'dark',
      anchor: [240, 133],
      shortEn: 'Grille',
      shortAr: 'الشبك',
      details: [{ d: 'M 206 129.5 L 314 129.5 M 206 136.5 L 314 136.5', paint: 'seam' }],
    },
    {
      zone: 'frt_headlight_r',
      d: HEADLAMP,
      paint: 'headlamp',
      anchor: [172, 131],
      shortEn: 'Headlight RH',
      shortAr: 'شمعة يمين',
      details: [{ d: 'M 158 132 L 190 132', paint: 'line' }],
    },
    {
      zone: 'frt_headlight_l',
      d: HEADLAMP,
      paint: 'headlamp',
      transform: MIRROR_X,
      anchor: [348, 131],
      shortEn: 'Headlight LH',
      shortAr: 'شمعة يسار',
      details: [{ d: 'M 158 132 L 190 132', paint: 'line', transform: MIRROR_X }],
    },
    {
      zone: 'frt_fog_r',
      d: roundRect(156, 158, 26, 10, 4),
      paint: 'foglamp',
      anchor: [169, 163],
      shortEn: 'Fog Lamp RH',
      shortAr: 'ضباب يمين',
    },
    {
      zone: 'frt_fog_l',
      d: roundRect(156, 158, 26, 10, 4),
      paint: 'foglamp',
      transform: MIRROR_X,
      anchor: [351, 163],
      shortEn: 'Fog Lamp LH',
      shortAr: 'ضباب يسار',
    },
  ],
  over: [],
};

// Tall tail lamps on the rear corners, beside the rear door
const TAIL_LAMP = 'M 155 60 L 168 60 L 168 142 L 149 142 L 149 106 Z';
const REFLECTOR = roundRect(156, 166, 22, 5, 2);

// Rear view: the van's LH side is on the viewer's LEFT
const REAR: ViewDrawing = {
  under: endUnder,
  placement: END_PLACEMENT,
  zones: [
    {
      // Van: the lift-up rear door (its glass is the Rear Glass part, drawn on top)
      zone: 'rer_trunk',
      d: 'M 176 20 L 344 20 C 348 20 350 22 350 26 L 350 150 L 170 150 L 170 26 C 170 22 172 20 176 20 Z',
      paint: 'body',
      anchor: [304, 128],
      shortEn: 'Rear Door',
      shortAr: 'الباب الخلفي',
      details: [
        { d: roundRect(236, 23, 48, 3.5, 1.5), paint: 'taillamp' },
        { d: roundRect(246, 104, 28, 5, 2), paint: 'dark' },
        { d: roundRect(232, 116, 56, 14, 1.5), paint: 'plate' },
      ],
    },
    {
      zone: 'rer_glass',
      d: roundRect(180, 30, 160, 64, 5),
      paint: 'glass',
      anchor: [232, 56],
      shortEn: 'Rear Glass',
      shortAr: 'الزجاج الخلفي',
      details: [
        { d: 'M 186 56 L 334 56 M 186 70 L 334 70', paint: 'line' },
        { d: 'M 262 90 L 230 72', paint: 'line' },
      ],
    },
    {
      zone: 'rer_taillight_l',
      d: TAIL_LAMP,
      paint: 'taillamp',
      anchor: [160, 100],
      shortEn: 'Tail Light LH',
      shortAr: 'أسطب يسار',
    },
    {
      zone: 'rer_taillight_r',
      d: TAIL_LAMP,
      paint: 'taillamp',
      transform: MIRROR_X,
      anchor: [360, 100],
      shortEn: 'Tail Light RH',
      shortAr: 'أسطب يمين',
    },
    {
      zone: 'rer_bumper',
      d: 'M 145 150 L 375 150 L 376 172 C 376 184 371 190 361 190 L 159 190 C 149 190 144 184 144 172 Z',
      paint: 'body',
      anchor: [236, 180],
      shortEn: 'Rear Bumper',
      shortAr: 'الصدام الخلفي',
      details: [
        // Rear step
        { d: 'M 196 154 L 324 154 L 324 161 L 196 161 Z', paint: 'dark' },
        { d: REFLECTOR, paint: 'taillamp' },
        { d: REFLECTOR, paint: 'taillamp', transform: MIRROR_X },
      ],
    },
    {
      zone: 'rer_exhaust',
      d: ellipse(334, 191, 11, 4.5),
      paint: 'part-dark',
      anchor: [334, 191],
      shortEn: 'Exhaust Pipe',
      shortAr: 'الشكمان',
    },
  ],
  over: [],
};

export const VAN = {
  front: FRONT,
  rear: REAR,
  left: LEFT_SIDE,
  right: mirrorSideView(LEFT_SIDE),
};
