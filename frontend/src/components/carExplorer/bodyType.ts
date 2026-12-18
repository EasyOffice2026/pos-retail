import type { BodyType, Lang, PartSubsystem, TaxonomyData } from '../../types';

/** All body types, in the order of the manual switch. */
export const BODY_TYPES: { key: BodyType; en: string; ar: string }[] = [
  { key: 'sedan', en: 'Sedan', ar: 'سيدان' },
  { key: 'suv', en: 'SUV', ar: 'جيب SUV' },
  { key: 'pickup', en: 'Pickup', ar: 'بيك أب' },
  { key: 'hatchback', en: 'Hatchback', ar: 'هاتشباك' },
  { key: 'van', en: 'Van', ar: 'فان' },
];

/** Used when no vehicle is selected, or its model has no body type. */
export const FALLBACK_BODY: BodyType = 'sedan';

/** Body types that already have their own drawings. The others show the sedan drawings for now. */
export const DRAWN_BODIES: BodyType[] = ['sedan', 'suv', 'pickup', 'hatchback', 'van'];

export function isBodyType(value: unknown): value is BodyType {
  return BODY_TYPES.some((b) => b.key === value);
}

export function bodyTypeName(body: BodyType, lang: Lang): string {
  const b = BODY_TYPES.find((x) => x.key === body)!;
  return lang === 'ar' ? b.ar : b.en;
}

/** Body type of the selected model, or null when there is no model or it has no body type. */
export function bodyTypeOfModel(taxonomy: TaxonomyData | null, modelId: number | null): BodyType | null {
  if (!taxonomy || !modelId) return null;
  const bt = taxonomy.models.find((m) => m.id === modelId)?.body_type;
  return isBodyType(bt) ? bt : null;
}

interface ZoneLabel {
  en: string;
  ar: string;
}

/**
 * On-screen zone names that depend on the body type. Zone codes and database names never change,
 * so a part linked once to a zone shows on every body type.
 */
const ZONE_LABELS: Partial<Record<BodyType, Record<string, ZoneLabel>>> = {
  suv: { rer_trunk: { en: 'Tailgate', ar: 'الباب الخلفي' } },
  hatchback: { rer_trunk: { en: 'Tailgate', ar: 'الباب الخلفي' } },
  pickup: {
    rer_trunk: { en: 'Bed tailgate', ar: 'باب الحوض' },
    lft_quarter: { en: 'Bed side LH', ar: 'جانب الحوض يسار' },
    rgt_quarter: { en: 'Bed side RH', ar: 'جانب الحوض يمين' },
  },
  van: {
    rer_trunk: { en: 'Rear door', ar: 'الباب الخلفي' },
    lft_door_rear: { en: 'Sliding door LH', ar: 'باب جرار يسار' },
    rgt_door_rear: { en: 'Sliding door RH', ar: 'باب جرار يمين' },
    lft_quarter: { en: 'Rear side panel LH', ar: 'الجنب الخلفي يسار' },
    rgt_quarter: { en: 'Rear side panel RH', ar: 'الجنب الخلفي يمين' },
  },
};

/** Zones that exist on some body types only (e.g. the pickup's cargo bed). All other zones show on every body. */
const ONLY_ON: Record<string, BodyType[]> = {
  rer_cargo_bed: ['pickup'],
};

/** Whether a zone belongs on this body type (list, numbering and stock counts). */
export function zoneShownOn(body: BodyType, sub: PartSubsystem): boolean {
  const only = ONLY_ON[sub.hotspot_key || sub.code];
  return !only || only.includes(body);
}

function zoneOverride(body: BodyType, key: string): ZoneLabel | undefined {
  return ZONE_LABELS[body]?.[key];
}

/** Full zone name for the list and the parts panel. */
export function zoneName(body: BodyType, sub: PartSubsystem, lang: Lang): string {
  const o = zoneOverride(body, sub.hotspot_key || sub.code);
  if (o) return lang === 'ar' ? o.ar : o.en;
  return lang === 'ar' ? sub.name_ar : sub.name_en;
}

/** Short zone name for the diagram labels: the body override, else the drawing's own short name. */
export function zoneShortName(body: BodyType, key: string, shortEn: string, shortAr: string, lang: Lang): string {
  const o = zoneOverride(body, key);
  if (o) return lang === 'ar' ? o.ar : o.en;
  return lang === 'ar' ? shortAr : shortEn;
}
