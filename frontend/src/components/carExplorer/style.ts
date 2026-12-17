import type { PaintKind } from './drawingTypes';

/** One palette for every drawing (dark theme): flat technical illustration, thin outlines, no gradients except glass. */
export interface Paint {
  fill: string;
  stroke: string;
  strokeWidth: number;
  opacity?: number;
}

export const PAINT: Record<PaintKind, Paint> = {
  shadow: { fill: '#020617', stroke: 'none', strokeWidth: 0, opacity: 0.75 },
  cavity: { fill: '#060a12', stroke: 'none', strokeWidth: 0 },
  body: { fill: '#2f3d52', stroke: '#8ea0b8', strokeWidth: 1.3 },
  glass: { fill: 'url(#carGlass)', stroke: '#6b8fb0', strokeWidth: 1 },
  pillar: { fill: '#0c121c', stroke: 'none', strokeWidth: 0 },
  dark: { fill: '#121a26', stroke: '#56667c', strokeWidth: 1 },
  headlamp: { fill: '#dbe6f2', stroke: '#8ea0b8', strokeWidth: 1, opacity: 0.92 },
  taillamp: { fill: '#c2414b', stroke: '#e07a82', strokeWidth: 1 },
  foglamp: { fill: '#e8e4c8', stroke: '#8ea0b8', strokeWidth: 1, opacity: 0.85 },
  plate: { fill: '#cbd5e1', stroke: '#64748b', strokeWidth: 0.8, opacity: 0.55 },
  tyre: { fill: '#0b0f16', stroke: '#4a5568', strokeWidth: 1.2 },
  rim: { fill: '#4b5a6e', stroke: '#9aabc0', strokeWidth: 1 },
  hub: { fill: '#1c2532', stroke: '#9aabc0', strokeWidth: 0.8 },
  seam: { fill: 'none', stroke: '#0e1520', strokeWidth: 1.4 },
  line: { fill: 'none', stroke: '#93a4ba', strokeWidth: 1.2 },
  part: { fill: '#344358', stroke: '#9aabc0', strokeWidth: 1.2 },
  'part-dark': { fill: '#1a2331', stroke: '#7d8ea5', strokeWidth: 1.2 },
  frame: { fill: 'none', stroke: '#3c4a5e', strokeWidth: 1.6 },
  seat: { fill: '#3a475b', stroke: '#94a3b8', strokeWidth: 1.1 },
  trim: { fill: '#253244', stroke: '#7d8ea5', strokeWidth: 1.1 },
};

/** Clickable parts: tint drawn over the part on hover / when selected (also over the glass and lamps). */
export const HIGHLIGHT = {
  hover: { fill: '#38bdf8', fillOpacity: 0.22, stroke: '#7dd3fc', strokeWidth: 2 },
  selected: { fill: '#3b82f6', fillOpacity: 0.38, stroke: '#bfdbfe', strokeWidth: 2.4 },
} as const;

/** Stock badge colours per zone tone */
export const TONE_FILL = { ok: '#10b981', warn: '#f59e0b', out: '#ef4444' } as const;
