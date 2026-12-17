import { LOCAL_W, type ViewDrawing } from './drawingTypes';

/**
 * Right side view = left side view mirrored.
 * - Every clickable part must use an lft_ zone code; it becomes the matching rgt_ code (never the lft_ one).
 * - One-side parts and decor (e.g. the fuel door) are left out.
 * - Anchors are mirrored here; the art is mirrored by Canvas (mirrored: true).
 */
export function mirrorSideView(left: ViewDrawing): ViewDrawing {
  return {
    under: left.under.filter((d) => !d.oneSide),
    over: left.over.filter((d) => !d.oneSide),
    zones: left.zones
      .filter((z) => !z.oneSide)
      .map((z) => {
        if (!z.zone.startsWith('lft_')) {
          throw new Error(`Side view part "${z.zone}" must use an lft_ code or be marked oneSide`);
        }
        return {
          ...z,
          zone: z.zone.replace(/^lft_/, 'rgt_'),
          anchor: [LOCAL_W - z.anchor[0], z.anchor[1]] as [number, number],
          shortEn: z.shortEn.replace(/\bLH\b/, 'RH'),
          shortAr: z.shortAr.replace(/يسار/, 'يمين'),
        };
      }),
    anchors: [],
    mirrored: true,
  };
}
