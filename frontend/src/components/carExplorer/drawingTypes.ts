import type { ReactNode } from 'react';

/*
 * Car Structure drawings are DATA: SVG path strings in one local frame (LOCAL_W x LOCAL_H).
 * Canvas.tsx draws every view the same way, so all body types share one style.
 *
 * All drawings are original work made for this product from simple proportions
 * (no traced photos, no carmaker catalog art, no stock images, no logos or badges).
 */

export const LOCAL_W = 520;
export const LOCAL_H = 235;

/** Look of a path. The colours live in style.ts. */
export type PaintKind =
  | 'shadow' // soft ground shadow
  | 'cavity' // dark wheel arch / opening
  | 'body' // painted body panel
  | 'glass'
  | 'pillar' // black window frame / pillar trim
  | 'dark' // black plastic: grille, intakes, bumper lower parts
  | 'headlamp'
  | 'taillamp'
  | 'foglamp'
  | 'plate' // number plate area (always blank)
  | 'tyre'
  | 'rim'
  | 'hub'
  | 'seam' // thin dark line (panel gap), stroke only
  | 'line' // thin light line (trim, wiper), stroke only
  | 'part' // mechanical part (engine bay, underbody)
  | 'part-dark'
  | 'frame' // outline of the car for top/bottom views, stroke only
  | 'seat'
  | 'trim'; // interior trim

/** A non-clickable piece of the drawing. */
export interface Decor {
  d: string;
  paint: PaintKind;
  transform?: string;
  /** Side views: exists on the drawn (left) side only, so it is left out of the mirrored right side. */
  oneSide?: boolean;
}

/** A clickable part of the car, linked to a zone by its hotspot key / zone code. */
export interface ZoneShape {
  zone: string;
  /** Outline of the part. Several sub-paths are fine (e.g. both front brakes). */
  d: string;
  paint: PaintKind;
  transform?: string;
  /** Where the label's leader line ends (local frame). */
  anchor: [number, number];
  shortEn: string;
  shortAr: string;
  oneSide?: boolean;
  /** Art drawn right after the part (glass in a door, slats in a grille). Clicks go through to the part. */
  details?: Decor[];
}

/** A zone with a label but no own shape (older wide zones, e.g. "Body – General"). */
export interface ZoneAnchor {
  zone: string;
  anchor: [number, number];
  shortEn: string;
  shortAr: string;
}

export interface ViewDrawing {
  /** Drawn first (shadows, arch cavities, base body). */
  under: Decor[];
  /** Clickable parts, in drawing order (small parts last so they stay on top). */
  zones: ZoneShape[];
  /** Drawn over the parts (glass, lamps, seams, wheels). Never catches clicks. */
  over: Decor[];
  /** Zones that only get a label and an anchor dot. */
  anchors?: ZoneAnchor[];
  /** Draw the art mirrored left-right (the right side is the left side mirrored). Anchors are already mirrored. */
  mirrored?: boolean;
  /** Scale and vertical offset in the outer frame (default: layout.ts DEFAULT_PLACEMENT) */
  placement?: { scale: number; offsetY: number };
  /** Older hand-made art for views not yet redrawn as parts (drawn under everything). */
  art?: ReactNode;
}
