import type { Decor, PaintKind, ViewDrawing } from '../drawingTypes';

/** Closed circle path */
export function circle(cx: number, cy: number, r: number): string {
  return `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
}

/** Closed ellipse path */
export function ellipse(cx: number, cy: number, rx: number, ry: number): string {
  return `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
}

/** Rounded rectangle path */
export function roundRect(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.min(r, w / 2, h / 2);
  return (
    `M ${x + rr} ${y} L ${x + w - rr} ${y} Q ${x + w} ${y} ${x + w} ${y + rr} ` +
    `L ${x + w} ${y + h - rr} Q ${x + w} ${y + h} ${x + w - rr} ${y + h} ` +
    `L ${x + rr} ${y + h} Q ${x} ${y + h} ${x} ${y + h - rr} L ${x} ${y + rr} Q ${x} ${y} ${x + rr} ${y} Z`
  );
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Side-view wheel: tyre, rim with five plain spokes, hub. Generic design, not any maker's wheel. */
export function sideWheel(cx: number, cy: number, tyreR = 29, rimR = 19): Decor[] {
  const spokes: string[] = [];
  const inner = rimR - 4;
  for (let i = 0; i < 5; i++) {
    const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    const n = a + Math.PI / 2;
    const p = (rad: number, w: number, sign: number) =>
      `${r1(cx + Math.cos(a) * rad + Math.cos(n) * w * sign)} ${r1(cy + Math.sin(a) * rad + Math.sin(n) * w * sign)}`;
    spokes.push(`M ${p(4, 2.2, 1)} L ${p(inner, 3.4, 1)} L ${p(inner, 3.4, -1)} L ${p(4, 2.2, -1)} Z`);
  }
  return [
    { d: circle(cx, cy, tyreR), paint: 'tyre' },
    { d: circle(cx, cy, rimR), paint: 'rim' },
    { d: circle(cx, cy, inner), paint: 'cavity' },
    { d: spokes.join(' '), paint: 'rim' },
    { d: circle(cx, cy, 5), paint: 'hub' },
  ];
}

/** Turn a view into art only (no clickable parts), e.g. for the older "Body – General" zones. */
export function artOnly(view: ViewDrawing, anchors: ViewDrawing['anchors']): ViewDrawing {
  const parts: Decor[] = view.zones.flatMap((z) => [
    { d: z.d, paint: z.paint as PaintKind, transform: z.transform },
    ...(z.details ?? []),
  ]);
  return { under: [...view.under, ...parts], zones: [], over: view.over, anchors, mirrored: view.mirrored };
}
