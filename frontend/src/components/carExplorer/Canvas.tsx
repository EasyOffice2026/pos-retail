import type { KeyboardEvent } from 'react';
import type { ZoneStockSummary } from '../../lib/stock';
import { zoneTone } from '../../lib/stock';
import { t } from '../../lib/i18n';
import type { BodyType, DiagramView, Lang, PartSubsystem } from '../../types';
import { zoneName, zoneShortName } from './bodyType';
import type { Decor, ViewDrawing } from './drawingTypes';
import {
  BADGE_DX,
  DIAGRAM_H,
  DIAGRAM_W,
  DEFAULT_PLACEMENT,
  drawingTransform,
  LEFT_COL_X,
  MIRROR_X,
  RIGHT_COL_X,
  layoutCallouts,
} from './layout';
import { HIGHLIGHT, PAINT, TONE_FILL } from './style';

interface Props {
  lang: Lang;
  body: BodyType;
  view: DiagramView;
  drawing: ViewDrawing;
  caption: string;
  /** Zones by hotspot key (or code) */
  subsystemsByKey: Record<string, PartSubsystem>;
  /** Zone number shared with the list */
  numberByKey: Record<string, number>;
  statsBySubsystemId: Record<number, ZoneStockSummary>;
  selectedId: number | null;
  hoveredKey: string | null;
  onHover: (key: string | null) => void;
  onSelect: (sub: PartSubsystem) => void;
}

function DecorPath({ d }: { d: Decor }) {
  const p = PAINT[d.paint];
  return (
    <path
      d={d.d}
      transform={d.transform}
      fill={p.fill}
      stroke={p.stroke}
      strokeWidth={p.strokeWidth}
      opacity={p.opacity}
      strokeLinejoin="round"
      strokeLinecap="round"
      pointerEvents="none"
    />
  );
}

export function CarCanvas({
  lang,
  body,
  view,
  drawing,
  caption,
  subsystemsByKey,
  numberByKey,
  statsBySubsystemId,
  selectedId,
  hoveredKey,
  onHover,
  onSelect,
}: Props) {
  // A zone is live in this view when it exists in the taxonomy for this view (inactive or missing zones are art only)
  const isLive = (key: string) => {
    const sub = subsystemsByKey[key];
    return !!sub && sub.diagram_view === view && numberByKey[key] !== undefined;
  };

  const liveZones = drawing.zones.filter((z) => isLive(z.zone));
  const deadZones = drawing.zones.filter((z) => !isLive(z.zone));
  const liveAnchors = (drawing.anchors ?? []).filter((a) => isLive(a.zone));

  const labelled = [
    ...liveZones.map((z) => ({ key: z.zone, x: z.anchor[0], y: z.anchor[1], shortEn: z.shortEn, shortAr: z.shortAr })),
    ...liveAnchors.map((a) => ({ key: a.zone, x: a.anchor[0], y: a.anchor[1], shortEn: a.shortEn, shortAr: a.shortAr })),
  ];
  const placement = drawing.placement ?? DEFAULT_PLACEMENT;
  const callouts = layoutCallouts(labelled, placement);

  const selectedKey = labelled.find((l) => subsystemsByKey[l.key]?.id === selectedId)?.key ?? null;
  const highlightShapes = liveZones.filter((z) => z.zone === hoveredKey || z.zone === selectedKey);

  function onKey(e: KeyboardEvent, sub: PartSubsystem) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(sub);
    }
  }

  const artTransform = drawing.mirrored ? MIRROR_X : undefined;

  return (
    <svg
      viewBox={`0 0 ${DIAGRAM_W} ${DIAGRAM_H}`}
      className="w-full h-auto min-w-[640px] select-none"
      style={{ direction: 'ltr' }}
      role="group"
      data-car-diagram={view}
      data-body={body}
      aria-label={t(lang, 'Car structure diagram', 'مخطط هيكل السيارة')}
    >
      <defs>
        <pattern id="carGrid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1e293b" strokeWidth="0.7" />
        </pattern>
        <linearGradient id="carGlass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#24455f" />
          <stop offset="100%" stopColor="#0e1c2b" />
        </linearGradient>
        {/* Used by the older art (interior, engine, underbody) */}
        <linearGradient id="carBodyGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width={DIAGRAM_W} height={DIAGRAM_H} fill="url(#carGrid)" rx="10" />

      <g transform={drawingTransform(placement)}>
        <g transform={artTransform}>
          {drawing.art && <g pointerEvents="none">{drawing.art}</g>}
          {drawing.under.map((d, i) => (
            <DecorPath key={`u${i}`} d={d} />
          ))}

          {/* Parts that are not zones in this view: art only */}
          {deadZones.map((z) => (
            <g key={`dead-${z.zone}`}>
              <DecorPath d={{ d: z.d, paint: z.paint, transform: z.transform }} />
              {z.details?.map((d, i) => <DecorPath key={i} d={d} />)}
            </g>
          ))}

          {/* Clickable parts */}
          {liveZones.map((z) => {
            const sub = subsystemsByKey[z.zone];
            const p = PAINT[z.paint];
            return (
              <g
                key={z.zone}
                data-zone={z.zone}
                role="button"
                tabIndex={0}
                aria-label={zoneName(body, sub, lang)}
                aria-pressed={sub.id === selectedId}
                className="cursor-pointer outline-none"
                onClick={() => onSelect(sub)}
                onKeyDown={(e) => onKey(e, sub)}
                onMouseEnter={() => onHover(z.zone)}
                onMouseLeave={() => onHover(null)}
                onFocus={() => onHover(z.zone)}
                onBlur={() => onHover(null)}
              >
                <title>{zoneName(body, sub, lang)}</title>
                {/* Wider invisible edge, so small parts are easy to hit */}
                <path d={z.d} transform={z.transform} fill="transparent" stroke="transparent" strokeWidth={6} pointerEvents="all" />
                <path
                  d={z.d}
                  transform={z.transform}
                  fill={p.fill}
                  // Body panels are outlined by their panel gaps; glass, lamps and parts keep their own edge
                  stroke={z.paint === 'body' || p.stroke === 'none' ? PAINT.seam.stroke : p.stroke}
                  strokeWidth={z.paint === 'body' ? PAINT.seam.strokeWidth : p.strokeWidth}
                  opacity={p.opacity}
                  strokeLinejoin="round"
                />
                {z.details?.map((d, i) => <DecorPath key={i} d={d} />)}
              </g>
            );
          })}

          {drawing.over.map((d, i) => (
            <DecorPath key={`o${i}`} d={d} />
          ))}

          {/* Hover / selected tint, over everything (also over glass and lamps) */}
          {highlightShapes.map((z) => {
            const h = z.zone === selectedKey ? HIGHLIGHT.selected : HIGHLIGHT.hover;
            return (
              <path
                key={`hl-${z.zone}`}
                d={z.d}
                transform={z.transform}
                fill={h.fill}
                fillOpacity={h.fillOpacity}
                stroke={h.stroke}
                strokeWidth={h.strokeWidth}
                strokeLinejoin="round"
                pointerEvents="none"
              />
            );
          })}
        </g>
      </g>

      {/* Callouts: leader line, anchor dot, number, stock badge and short name in the side columns */}
      {labelled.map((l) => {
        const c = callouts[l.key];
        const sub = subsystemsByKey[l.key];
        const active = sub.id === selectedId || hoveredKey === l.key;
        const colX = c.side === 'left' ? LEFT_COL_X : RIGHT_COL_X;
        const inward = c.side === 'left' ? 1 : -1;
        const stats = statsBySubsystemId[sub.id];
        const tone = zoneTone(stats);
        const badgeX = colX + inward * BADGE_DX;
        const lineStartX = tone === 'none' ? colX + inward * 11 : badgeX + inward * 9.5;
        return (
          <line
            key={`line-${l.key}`}
            x1={lineStartX}
            y1={c.labelY}
            x2={c.pinX}
            y2={c.pinY}
            stroke={active ? '#60a5fa' : '#5b6b80'}
            strokeWidth={active ? 1.8 : 1.1}
            pointerEvents="none"
          />
        );
      })}

      {labelled.map((l) => {
        const c = callouts[l.key];
        const sub = subsystemsByKey[l.key];
        const isSelected = sub.id === selectedId;
        const isHovered = hoveredKey === l.key;
        const colX = c.side === 'left' ? LEFT_COL_X : RIGHT_COL_X;
        const inward = c.side === 'left' ? 1 : -1;
        const stats = statsBySubsystemId[sub.id];
        const tone = zoneTone(stats);
        const badgeX = colX + inward * BADGE_DX;
        const label = zoneShortName(body, l.key, l.shortEn, l.shortAr, lang);
        return (
          <g
            key={l.key}
            data-callout={l.key}
            onClick={() => onSelect(sub)}
            onMouseEnter={() => onHover(l.key)}
            onMouseLeave={() => onHover(null)}
            className="cursor-pointer"
            aria-hidden="true"
          >
            <title>{zoneName(body, sub, lang)}</title>
            {/* Anchor dot on the part */}
            <circle cx={c.pinX} cy={c.pinY} r="9" fill="transparent" />
            <circle
              data-anchor
              cx={c.pinX}
              cy={c.pinY}
              r={isSelected || isHovered ? 5.5 : 4.2}
              fill={isSelected ? '#3b82f6' : isHovered ? '#7dd3fc' : '#e2e8f0'}
              stroke="#0b1220"
              strokeWidth="1.6"
            />

            {/* Number circle */}
            <circle
              cx={colX}
              cy={c.labelY}
              r="11"
              fill={isSelected ? '#2563eb' : '#0f172a'}
              stroke={isSelected || isHovered ? '#60a5fa' : '#475569'}
              strokeWidth="1.5"
            />
            <text x={colX} y={c.labelY + 4} textAnchor="middle" fill="#ffffff" fontSize="11.5" fontWeight="bold">
              {numberByKey[l.key]}
            </text>

            {/* In-stock badge: parts on the shelf; green = all fine, amber = some low/out, red = none */}
            {tone !== 'none' && (
              <g>
                <circle cx={badgeX} cy={c.labelY} r="9.5" fill={TONE_FILL[tone]} stroke="#0f172a" strokeWidth="1.5" />
                <text x={badgeX} y={c.labelY + 3.8} textAnchor="middle" fill="#ffffff" fontSize="10.5" fontWeight="bold">
                  {stats?.inStock ?? 0}
                </text>
              </g>
            )}

            <text
              data-label
              x={colX - inward * 18}
              y={c.labelY + 5}
              textAnchor={c.side === 'left' ? 'end' : 'start'}
              fill={isSelected ? '#93c5fd' : isHovered ? '#ffffff' : '#e2e8f0'}
              fontSize="14.5"
              fontWeight="600"
              stroke="#0b1220"
              strokeWidth="4"
              paintOrder="stroke"
              strokeLinejoin="round"
            >
              {label}
            </text>
          </g>
        );
      })}

      <text x={DIAGRAM_W / 2} y={DIAGRAM_H - 10} textAnchor="middle" fill="#94a3b8" fontSize="12">
        {caption}
      </text>
    </svg>
  );
}
