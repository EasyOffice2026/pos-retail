interface Props {
  name: string;
  size?: number;
  className?: string;
}

/**
 * Plain initials for a car make: "Toyota" → "T", "Land Rover" → "LR",
 * "Mercedes-Benz" → "MB". A short name in capitals stays whole: "BMW", "GMC", "MG".
 * At most 2 letters otherwise, "?" for an empty name.
 */
export function brandInitials(name: string): string {
  const s = name.trim();
  if (/^[A-Z0-9]{2,3}$/.test(s)) return s;
  return (
    s
      .split(/[\s-]+/)
      .filter(Boolean)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 2) || '?'
  );
}

/**
 * Neutral make badge for the Spare Parts board: the make's initials in a
 * plain circle, the same for every make. We draw no car makers' logos
 * (trademark risk; see open-questions.md, item 7).
 */
export function BrandLogo({ name, size = 44, className = '' }: Props) {
  const initials = brandInitials(name);

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="23" fill="#f1f5f9" stroke="#475569" strokeWidth="2.8" />
      <text x="32" y={initials.length > 2 ? 36.5 : 38.5} textAnchor="middle" fontSize={initials.length > 2 ? 13 : 17} fontWeight="900" fill="#1e293b" fontFamily="sans-serif">
        {initials}
      </text>
    </svg>
  );
}
