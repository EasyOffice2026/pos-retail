import { LOCAL_W } from './drawingTypes';

/*
 * The drawing (LOCAL frame, 520 x 235) sits in the middle of a bigger OUTER frame (DIAGRAM_W x DIAGRAM_H).
 * Zone labels sit in two columns on the left and right, joined to their parts by leader lines,
 * so labels never cover the car and never overlap each other.
 */

export const DIAGRAM_W = 920;
export const DIAGRAM_H = 340;
const LOCAL_CENTER_X = LOCAL_W / 2;

/** How a view's local frame is placed in the outer frame. Narrow views (front, rear) can be drawn bigger. */
export interface Placement {
  scale: number;
  offsetY: number;
}
export const DEFAULT_PLACEMENT: Placement = { scale: 1.15, offsetY: 24 };

/** Number circle of the left / right label columns (outer x). Text goes outside of it, the stock badge inside. */
export const LEFT_COL_X = 184;
export const RIGHT_COL_X = DIAGRAM_W - LEFT_COL_X;
/** Distance from the number circle to the stock badge (towards the car). */
export const BADGE_DX = 24;
const LABEL_TOP = 24;
const LABEL_BOTTOM = DIAGRAM_H - 34; // room for the caption line
const LABEL_GAP = 30;

function offsetX(p: Placement): number {
  return DIAGRAM_W / 2 - LOCAL_CENTER_X * p.scale;
}

export function toOuter(x: number, y: number, p: Placement = DEFAULT_PLACEMENT): { x: number; y: number } {
  return { x: offsetX(p) + x * p.scale, y: p.offsetY + y * p.scale };
}

export function drawingTransform(p: Placement = DEFAULT_PLACEMENT): string {
  return `translate(${offsetX(p)} ${p.offsetY}) scale(${p.scale})`;
}

/** Left-right flip inside the local frame (right side view, and right-hand copies of lamps). */
export const MIRROR_X = `translate(${LOCAL_W} 0) scale(-1 1)`;

export interface Callout {
  key: string;
  side: 'left' | 'right';
  /** Anchor on the part (outer frame) */
  pinX: number;
  pinY: number;
  /** Label row centre (outer frame) */
  labelY: number;
}

/** Spread labels in one column: keep the anchor's height when possible, but at least LABEL_GAP apart. */
function spreadColumn(ys: number[]): number[] {
  const out = [...ys];
  const n = out.length;
  if (n === 0) return out;
  const gap = Math.min(LABEL_GAP, n > 1 ? (LABEL_BOTTOM - LABEL_TOP) / (n - 1) : LABEL_GAP);
  out[0] = Math.max(out[0], LABEL_TOP);
  for (let i = 1; i < n; i++) out[i] = Math.max(out[i], out[i - 1] + gap);
  if (out[n - 1] > LABEL_BOTTOM) {
    out[n - 1] = LABEL_BOTTOM;
    for (let i = n - 2; i >= 0; i--) out[i] = Math.min(out[i], out[i + 1] - gap);
  }
  return out;
}

/**
 * Put each anchor's label in the left or right column (by which half of the picture the anchor is on;
 * anchors in the middle go to the shorter column) and spread the labels so they never overlap.
 */
export function layoutCallouts(
  pins: { key: string; x: number; y: number }[],
  placement: Placement = DEFAULT_PLACEMENT
): Record<string, Callout> {
  const left: { key: string; x: number; y: number }[] = [];
  const right: { key: string; x: number; y: number }[] = [];
  const middle: { key: string; x: number; y: number }[] = [];
  for (const p of pins) {
    if (p.x < LOCAL_CENTER_X - 5) left.push(p);
    else if (p.x > LOCAL_CENTER_X + 5) right.push(p);
    else middle.push(p);
  }
  for (const p of [...middle].sort((a, b) => a.y - b.y)) {
    (left.length <= right.length ? left : right).push(p);
  }

  const result: Record<string, Callout> = {};
  for (const [side, column] of [
    ['left', left],
    ['right', right],
  ] as const) {
    const sorted = column.map((p) => ({ key: p.key, ...toOuter(p.x, p.y, placement) })).sort((a, b) => a.y - b.y);
    const ys = spreadColumn(sorted.map((p) => p.y));
    sorted.forEach((p, i) => {
      result[p.key] = { key: p.key, side, pinX: p.x, pinY: p.y, labelY: ys[i] };
    });
  }
  return result;
}
