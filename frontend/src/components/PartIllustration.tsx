import { PartVisualKind } from '../lib/sparePartType';

interface Props {
  kind: PartVisualKind;
  size?: number;
  className?: string;
}

/**
 * Clean, recognizable general spare-part illustrations (product-photo style)
 * so salesmen can immediately identify Oil, Filters, Air Filters, A/C Filters,
 * Radiators, Brake Shoes, Batteries, Spark Plugs, Body parts, etc.
 */
export function PartIllustration({ kind, size = 48, className = '' }: Props) {
  switch (kind) {
    case 'oil':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="4" y="4" width="56" height="56" rx="14" fill="#fef3c7" />
          {/* Oil jerrycan body */}
          <path d="M18 22 L28 14 H44 A4 4 0 0 1 48 18 V50 A4 4 0 0 1 44 54 H20 A4 4 0 0 1 16 50 V26 A4 4 0 0 1 18 22 Z" fill="#f59e0b" stroke="#92400e" strokeWidth="2" />
          {/* Cap */}
          <rect x="33" y="9" width="10" height="6" rx="2" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.5" />
          {/* Handle cutout */}
          <path d="M21 24 L29 18 H32 V26 H21 Z" fill="#fef3c7" stroke="#92400e" strokeWidth="1.4" />
          {/* Label */}
          <rect x="21" y="31" width="22" height="16" rx="3" fill="#ffffff" stroke="#b45309" strokeWidth="1.4" />
          {/* Golden drop */}
          <path d="M32 33.5 C32 33.5 36 38.5 36 41 A4 4 0 0 1 28 41 C28 38.5 32 33.5 32 33.5 Z" fill="#d97706" />
        </svg>
      );

    case 'oil_filter':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="4" y="4" width="56" height="56" rx="14" fill="#dbeafe" />
          {/* Filter canister */}
          <rect x="18" y="18" width="28" height="34" rx="5" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="2" />
          {/* Top metal base plate + gasket */}
          <ellipse cx="32" cy="18" rx="14" ry="5" fill="#cbd5e1" stroke="#334155" strokeWidth="2" />
          <ellipse cx="32" cy="18" rx="9" ry="3" fill="#1e293b" />
          <circle cx="32" cy="18" r="2.2" fill="#94a3b8" />
          {/* Grip ribs */}
          <line x1="23" y1="26" x2="23" y2="46" stroke="#60a5fa" strokeWidth="2" strokeLinecap="round" />
          <line x1="32" y1="26" x2="32" y2="46" stroke="#60a5fa" strokeWidth="2" strokeLinecap="round" />
          <line x1="41" y1="26" x2="41" y2="46" stroke="#60a5fa" strokeWidth="2" strokeLinecap="round" />
          {/* Bottom band */}
          <rect x="18" y="44" width="28" height="5" fill="#1e40af" />
        </svg>
      );

    case 'air_filter':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="4" y="4" width="56" height="56" rx="14" fill="#ffedd5" />
          {/* Rubber outer frame */}
          <rect x="11" y="16" width="42" height="32" rx="5" fill="#ea580c" stroke="#9a3412" strokeWidth="2" />
          {/* Pleated paper core */}
          <rect x="15" y="20" width="34" height="24" rx="2" fill="#fffbeb" />
          {[19, 23, 27, 31, 35, 39, 43, 47].map((x) => (
            <line key={x} x1={x} y1="20" x2={x} y2="44" stroke="#d97706" strokeWidth="1.6" />
          ))}
        </svg>
      );

    case 'ac_filter':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="4" y="4" width="56" height="56" rx="14" fill="#e0f2fe" />
          {/* Cabin filter frame */}
          <rect x="12" y="17" width="40" height="30" rx="4" fill="#ffffff" stroke="#0284c7" strokeWidth="2.2" />
          {/* Carbon pleats */}
          {[22, 27, 32, 37, 42].map((y) => (
            <line key={y} x1="15" y1={y} x2="49" y2={y} stroke="#94a3b8" strokeWidth="1.6" />
          ))}
          {/* Snowflake / cool air badge */}
          <circle cx="46" cy="44" r="9" fill="#0284c7" stroke="#ffffff" strokeWidth="2" />
          <path d="M46 39 V49 M41 44 H51 M42.5 40.5 L49.5 47.5 M49.5 40.5 L42.5 47.5" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'radiator':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="4" y="4" width="56" height="56" rx="14" fill="#e2e8f0" />
          {/* Top tank + cap */}
          <rect x="13" y="14" width="38" height="7" rx="2" fill="#334155" />
          <rect x="40" y="9" width="8" height="5" rx="1.5" fill="#dc2626" />
          {/* Inlet/outlet pipes */}
          <rect x="9" y="16" width="5" height="4" rx="1" fill="#475569" />
          <rect x="50" y="44" width="5" height="4" rx="1" fill="#475569" />
          {/* Aluminum fin core */}
          <rect x="15" y="21" width="34" height="23" fill="#cbd5e1" stroke="#475569" strokeWidth="1.6" />
          {[25, 29, 33, 37, 41].map((y) => (
            <line key={y} x1="16" y1={y} x2="48" y2={y} stroke="#64748b" strokeWidth="1.4" />
          ))}
          {[22, 32, 42].map((x) => (
            <line key={x} x1={x} y1="21" x2={x} y2="44" stroke="#94a3b8" strokeWidth="1" />
          ))}
          {/* Bottom tank */}
          <rect x="13" y="44" width="38" height="7" rx="2" fill="#334155" />
        </svg>
      );

    case 'brake_shoes':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="4" y="4" width="56" height="56" rx="14" fill="#fee2e2" />
          {/* Rotor circle */}
          <circle cx="32" cy="32" r="18" fill="#e2e8f0" stroke="#64748b" strokeWidth="2" />
          <circle cx="32" cy="32" r="7" fill="#94a3b8" stroke="#475569" strokeWidth="1.5" />
          {/* Left curved brake shoe */}
          <path d="M18 16 A21 21 0 0 0 18 48" fill="none" stroke="#dc2626" strokeWidth="6.5" strokeLinecap="round" />
          {/* Right curved brake shoe */}
          <path d="M46 16 A21 21 0 0 1 46 48" fill="none" stroke="#b91c1c" strokeWidth="6.5" strokeLinecap="round" />
        </svg>
      );

    case 'battery':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="4" y="4" width="56" height="56" rx="14" fill="#ede9fe" />
          <rect x="16" y="15" width="7" height="5" rx="1" fill="#dc2626" />
          <rect x="41" y="15" width="7" height="5" rx="1" fill="#334155" />
          <rect x="11" y="20" width="42" height="30" rx="4" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
          <path d="M34 25 L26 36 H32 L30 45 L38 34 H32 Z" fill="#facc15" />
        </svg>
      );

    case 'spark_plug':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="4" y="4" width="56" height="56" rx="14" fill="#fef9c3" />
          <rect x="28" y="10" width="8" height="6" rx="1.5" fill="#64748b" />
          <rect x="26" y="16" width="12" height="16" rx="2" fill="#ffffff" stroke="#475569" strokeWidth="1.8" />
          <line x1="26" y1="21" x2="38" y2="21" stroke="#cbd5e1" strokeWidth="1.5" />
          <line x1="26" y1="26" x2="38" y2="26" stroke="#cbd5e1" strokeWidth="1.5" />
          <rect x="23" y="32" width="18" height="7" rx="1.5" fill="#94a3b8" stroke="#334155" strokeWidth="1.6" />
          <rect x="27" y="39" width="10" height="11" fill="#64748b" />
          <path d="M32 50 V54 H37" fill="none" stroke="#1e293b" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'headlight':
    case 'taillight': {
      const isTail = kind === 'taillight';
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="4" y="4" width="56" height="56" rx="14" fill={isTail ? '#ffe4e6' : '#e0e7ff'} />
          <path
            d="M12 36 Q14 20 34 20 L52 24 Q53 38 42 44 L16 44 Q11 43 12 36 Z"
            fill={isTail ? '#dc2626' : '#ffffff'}
            stroke={isTail ? '#881337' : '#334155'}
            strokeWidth="2.2"
          />
          <circle cx="28" cy="32" r="6" fill={isTail ? '#fca5a5' : '#60a5fa'} stroke="#1e293b" strokeWidth="1.5" />
          <path d="M39 27 L47 29 M38 34 L46 35" stroke={isTail ? '#fef2f2' : '#f59e0b'} strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    }

    case 'grille':
    case 'bumper':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="4" y="4" width="56" height="56" rx="14" fill="#f1f5f9" />
          <path d="M10 24 Q32 18 54 24 L51 42 Q32 47 13 42 Z" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
          <line x1="16" y1="29" x2="48" y2="29" stroke="#94a3b8" strokeWidth="2" />
          <line x1="17" y1="35" x2="47" y2="35" stroke="#94a3b8" strokeWidth="2" />
        </svg>
      );

    case 'mirror':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="4" y="4" width="56" height="56" rx="14" fill="#f1f5f9" />
          <path d="M12 42 L22 36 V26 Q22 18 34 18 H46 Q52 18 52 26 V32 Q52 40 44 40 H24 L14 47 Z" fill="#334155" stroke="#0f172a" strokeWidth="2" />
          <rect x="27" y="23" width="20" height="12" rx="4" fill="#bae6fd" />
        </svg>
      );

    case 'door':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="4" y="4" width="56" height="56" rx="14" fill="#f1f5f9" />
          <path d="M16 48 V28 L26 16 H48 V48 Z" fill="#cbd5e1" stroke="#334155" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M21 29 L28 20 H44 V29 Z" fill="#bae6fd" stroke="#475569" strokeWidth="1.5" />
          <rect x="37" y="34" width="7" height="2.6" rx="1" fill="#334155" />
        </svg>
      );

    case 'control_arm':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="4" y="4" width="56" height="56" rx="14" fill="#f1f5f9" />
          <path d="M16 20 L48 32 L18 46" fill="none" stroke="#334155" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="16" cy="20" r="5" fill="#94a3b8" stroke="#1e293b" strokeWidth="2" />
          <circle cx="18" cy="46" r="5" fill="#94a3b8" stroke="#1e293b" strokeWidth="2" />
          <circle cx="48" cy="32" r="5" fill="#dc2626" stroke="#7f1d1d" strokeWidth="2" />
        </svg>
      );

    case 'transmission':
    case 'ac_compressor':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="4" y="4" width="56" height="56" rx="14" fill="#e0e7ff" />
          <circle cx="32" cy="32" r="14" fill="#64748b" stroke="#1e293b" strokeWidth="2.2" />
          <circle cx="32" cy="32" r="6" fill="#e2e8f0" stroke="#334155" strokeWidth="2" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <rect
              key={deg}
              x="30"
              y="12"
              width="4"
              height="6"
              rx="1"
              fill="#334155"
              transform={`rotate(${deg} 32 32)`}
            />
          ))}
        </svg>
      );

    case 'switch':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="4" y="4" width="56" height="56" rx="14" fill="#f1f5f9" />
          <rect x="14" y="16" width="36" height="32" rx="6" fill="#1e293b" />
          <rect x="20" y="22" width="10" height="9" rx="2" fill="#475569" />
          <rect x="34" y="22" width="10" height="9" rx="2" fill="#475569" />
          <rect x="20" y="34" width="10" height="9" rx="2" fill="#38bdf8" />
          <rect x="34" y="34" width="10" height="9" rx="2" fill="#475569" />
        </svg>
      );

    default:
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="4" y="4" width="56" height="56" rx="14" fill="#f1f5f9" />
          <rect x="14" y="18" width="36" height="28" rx="5" fill="#94a3b8" stroke="#334155" strokeWidth="2" />
          <line x1="14" y1="28" x2="50" y2="28" stroke="#334155" strokeWidth="2" />
          <rect x="26" y="24" width="12" height="8" rx="2" fill="#e2e8f0" stroke="#334155" strokeWidth="1.5" />
        </svg>
      );
  }
}
