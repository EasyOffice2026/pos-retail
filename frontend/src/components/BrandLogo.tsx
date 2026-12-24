interface Props {
  name: string;
  size?: number;
  className?: string;
}

/**
 * Clean, high-contrast automotive brand trademark emblems for GCC makes.
 * Renders inline SVG (zero broken external image requests, crisp at any size).
 */
export function BrandLogo({ name, size = 44, className = '' }: Props) {
  const key = name.trim().toLowerCase();

  // Nissan — iconic circle + horizontal bar wordmark
  if (key.includes('nissan')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <path
          d="M14 23 A20 20 0 0 1 50 23"
          fill="none"
          stroke="#1e293b"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M50 41 A20 20 0 0 1 14 41"
          fill="none"
          stroke="#1e293b"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <line x1="9" y1="26" x2="55" y2="26" stroke="#1e293b" strokeWidth="2.2" />
        <line x1="9" y1="38" x2="55" y2="38" stroke="#1e293b" strokeWidth="2.2" />
        <text
          x="32"
          y="34.8"
          textAnchor="middle"
          fontSize="9.2"
          fontWeight="800"
          letterSpacing="1.1"
          fill="#0f172a"
          fontFamily="sans-serif"
        >
          NISSAN
        </text>
      </svg>
    );
  }

  // Mitsubishi — iconic three-diamond emblem
  if (key.includes('mitsubishi')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <polygon points="32,8 41,24 32,36 23,24" fill="#dc2626" />
        <polygon points="32,36 23,52 9,52 18,36" fill="#dc2626" />
        <polygon points="32,36 46,36 55,52 41,52" fill="#dc2626" />
      </svg>
    );
  }

  // Toyota — three overlapping ellipses
  if (key.includes('toyota')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <ellipse cx="32" cy="32" rx="25" ry="16" fill="none" stroke="#dc2626" strokeWidth="3.4" />
        <ellipse cx="32" cy="32" rx="7.5" ry="15" fill="none" stroke="#dc2626" strokeWidth="3.2" />
        <ellipse cx="32" cy="24.5" rx="16.5" ry="6.2" fill="none" stroke="#dc2626" strokeWidth="3.2" />
      </svg>
    );
  }

  // Lexus — stylized L inside oval
  if (key.includes('lexus')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <ellipse cx="32" cy="32" rx="25" ry="17" fill="none" stroke="#334155" strokeWidth="3.4" />
        <path d="M35 19 L21 41 L46 41" fill="none" stroke="#0f172a" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    );
  }

  // Honda — classic H in rounded trapezoid
  if (key.includes('honda')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <rect x="11" y="13" width="42" height="38" rx="8" fill="none" stroke="#dc2626" strokeWidth="3.2" />
        <path d="M20 20 L23 44 M44 20 L41 44 M22 33 Q32 36 42 33" fill="none" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  }

  // GMC — bold red wordmark
  if (key === 'gmc' || key.includes('gmc')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <rect x="6" y="18" width="52" height="28" rx="5" fill="#dc2626" />
        <text x="32" y="38" textAnchor="middle" fontSize="18" fontWeight="900" letterSpacing="1.2" fill="#ffffff" fontFamily="sans-serif">
          GMC
        </text>
      </svg>
    );
  }

  // Chevrolet — gold bowtie
  if (key.includes('chevrolet') || key.includes('chevy')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <polygon
          points="7,26 24,26 24,20 40,20 40,26 57,26 53,38 40,38 40,44 24,44 24,38 11,38"
          fill="#eab308"
          stroke="#92400e"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // Ford — classic blue oval
  if (key.includes('ford')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <ellipse cx="32" cy="32" rx="26" ry="15" fill="#1d4ed8" stroke="#93c5fd" strokeWidth="2.5" />
        <text x="32" y="37" textAnchor="middle" fontSize="14.5" fontWeight="800" fontStyle="italic" fill="#ffffff" fontFamily="Georgia, serif">
          Ford
        </text>
      </svg>
    );
  }

  // Dodge — twin red racing stripes
  if (key.includes('dodge')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <polygon points="10,44 23,20 31,20 18,44" fill="#dc2626" />
        <polygon points="24,44 37,20 45,20 32,44" fill="#dc2626" />
        <text x="48" y="42" textAnchor="middle" fontSize="9" fontWeight="900" fill="#0f172a" fontFamily="sans-serif">
          D
        </text>
      </svg>
    );
  }

  // Mercedes-Benz — three-pointed star in ring
  if (key.includes('mercedes')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <circle cx="32" cy="32" r="23" fill="none" stroke="#334155" strokeWidth="3.2" />
        <path d="M32 10 L35 30 L52 43 L32 35 L12 43 L29 30 Z" fill="#1e293b" />
      </svg>
    );
  }

  // BMW — blue/white quadrant roundel
  if (key.includes('bmw')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <circle cx="32" cy="32" r="24" fill="#0f172a" stroke="#94a3b8" strokeWidth="2" />
        <circle cx="32" cy="32" r="15" fill="#ffffff" />
        <path d="M32 17 A15 15 0 0 0 17 32 L32 32 Z" fill="#0284c7" />
        <path d="M32 47 A15 15 0 0 0 47 32 L32 32 Z" fill="#0284c7" />
        <text x="32" y="14.5" textAnchor="middle" fontSize="6.5" fontWeight="800" fill="#ffffff" fontFamily="sans-serif">
          BMW
        </text>
      </svg>
    );
  }

  // Audi — four interlocking rings
  if (key.includes('audi')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <circle cx="15" cy="32" r="9.5" fill="none" stroke="#1e293b" strokeWidth="2.8" />
        <circle cx="26.5" cy="32" r="9.5" fill="none" stroke="#1e293b" strokeWidth="2.8" />
        <circle cx="38" cy="32" r="9.5" fill="none" stroke="#1e293b" strokeWidth="2.8" />
        <circle cx="49.5" cy="32" r="9.5" fill="none" stroke="#1e293b" strokeWidth="2.8" />
      </svg>
    );
  }

  // Hyundai — slanted H in oval
  if (key.includes('hyundai')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <ellipse cx="32" cy="32" rx="25" ry="15" fill="none" stroke="#1e3a8a" strokeWidth="3.2" />
        <path d="M22 41 L28 22 M36 41 L42 22 M25 32 L39 30" fill="none" stroke="#1e3a8a" strokeWidth="3.6" strokeLinecap="round" />
      </svg>
    );
  }

  // Kia — modern connected KN-style wordmark
  if (key === 'kia' || key.includes('kia')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <rect x="7" y="18" width="50" height="28" rx="6" fill="#0f172a" />
        <text x="32" y="38.5" textAnchor="middle" fontSize="18" fontWeight="900" letterSpacing="2" fill="#ffffff" fontFamily="sans-serif">
          KIA
        </text>
      </svg>
    );
  }

  // Geely — 6-tile shield emblem
  if (key.includes('geely')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <path d="M14 14 H50 V34 Q50 48 32 54 Q14 48 14 34 Z" fill="#0f172a" stroke="#64748b" strokeWidth="2.5" />
        <rect x="19" y="19" width="11" height="9" rx="1.5" fill="#1d4ed8" />
        <rect x="34" y="19" width="11" height="9" rx="1.5" fill="#334155" />
        <rect x="19" y="31" width="11" height="9" rx="1.5" fill="#334155" />
        <rect x="34" y="31" width="11" height="9" rx="1.5" fill="#1d4ed8" />
      </svg>
    );
  }

  // Changan — V-emblem in ring
  if (key.includes('changan')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <circle cx="32" cy="32" r="22" fill="none" stroke="#1e3a8a" strokeWidth="3.2" />
        <path d="M20 20 L32 45 L44 20" fill="none" stroke="#1e3a8a" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  // MG — iconic octagon badge
  if (key === 'mg' || key.startsWith('mg ')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <polygon
          points="22,10 42,10 54,22 54,42 42,54 22,54 10,42 10,22"
          fill="#ffffff"
          stroke="#dc2626"
          strokeWidth="3.5"
        />
        <text x="32" y="38.5" textAnchor="middle" fontSize="18" fontWeight="900" fill="#dc2626" fontFamily="sans-serif">
          MG
        </text>
      </svg>
    );
  }

  // Haval — bold red badge
  if (key.includes('haval')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <rect x="6" y="19" width="52" height="26" rx="5" fill="#b91c1c" />
        <text x="32" y="36.5" textAnchor="middle" fontSize="12.5" fontWeight="900" letterSpacing="1.2" fill="#ffffff" fontFamily="sans-serif">
          HAVAL
        </text>
      </svg>
    );
  }

  // Land Rover — classic green oval
  if (key.includes('land rover')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <ellipse cx="32" cy="32" rx="26" ry="15" fill="#065f46" stroke="#cbd5e1" strokeWidth="2.4" />
        <text x="32" y="30" textAnchor="middle" fontSize="8" fontWeight="800" letterSpacing="0.8" fill="#ffffff" fontFamily="sans-serif">
          LAND
        </text>
        <text x="32" y="40" textAnchor="middle" fontSize="8" fontWeight="800" letterSpacing="0.8" fill="#ffffff" fontFamily="sans-serif">
          ROVER
        </text>
      </svg>
    );
  }

  // Fallback monogram shield for any custom brand added by the garage
  const initials = name
    .trim()
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
    .slice(0, 2) || '?';

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="23" fill="#f1f5f9" stroke="#475569" strokeWidth="2.8" />
      <text x="32" y="38.5" textAnchor="middle" fontSize="17" fontWeight="900" fill="#1e293b" fontFamily="sans-serif">
        {initials}
      </text>
    </svg>
  );
}
