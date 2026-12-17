import type { BodyType, DiagramView } from '../../../types';
import { CarDrawing, HOTSPOTS } from '../../carDiagram';
import { DRAWN_BODIES, FALLBACK_BODY } from '../bodyType';
import type { ViewDrawing, ZoneAnchor } from '../drawingTypes';
import { artOnly } from './common';
import { SEDAN } from './sedan';

type ExteriorSet = { front: ViewDrawing; rear: ViewDrawing; left: ViewDrawing; right: ViewDrawing };

const EXTERIOR: Partial<Record<BodyType, ExteriorSet>> = {
  sedan: SEDAN,
};

// Older wide zones ("Body – General"): labels only, on the side view of the body
const GENERAL_ANCHORS: ZoneAnchor[] = [
  { zone: 'ext_grille_bumper', anchor: [80, 163], shortEn: 'Grille / Bumper', shortAr: 'الشبك والصدام' },
  { zone: 'ext_headlights', anchor: [90, 122], shortEn: 'Headlights', shortAr: 'المصابيح' },
  { zone: 'ext_hood_fenders', anchor: [240, 144], shortEn: 'Hood & Doors', shortAr: 'الكبوت والأبواب' },
  { zone: 'ext_mirrors_glass', anchor: [262, 92], shortEn: 'Mirrors & Glass', shortAr: 'المرايا والزجاج' },
  { zone: 'ext_rear_tail', anchor: [466, 124], shortEn: 'Rear & Taillights', shortAr: 'الخلفية والأسطبات' },
];

function legacy(view: 'interior' | 'engine' | 'chassis'): ViewDrawing {
  return {
    under: [],
    zones: [],
    over: [],
    art: <CarDrawing view={view} />,
    anchors: HOTSPOTS[view].map((h) => ({ zone: h.key, anchor: [h.x, h.y], shortEn: h.shortEn, shortAr: h.shortAr })),
  };
}

/** The drawing for one body type and view. Body types without drawings yet use the sedan. */
export function getDrawing(body: BodyType, view: DiagramView): ViewDrawing {
  const ext = EXTERIOR[DRAWN_BODIES.includes(body) ? body : FALLBACK_BODY] ?? SEDAN;
  switch (view) {
    case 'front':
    case 'rear':
    case 'left':
    case 'right':
      return ext[view];
    case 'exterior':
      return artOnly(ext.left, GENERAL_ANCHORS);
    case 'interior':
    case 'engine':
    case 'chassis':
      return legacy(view);
  }
}
