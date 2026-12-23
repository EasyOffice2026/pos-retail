import { CatalogItem } from '../types';

export type SparePartCategoryKey =
  | 'oil'
  | 'filters'
  | 'air_filters'
  | 'ac_filters'
  | 'radiators'
  | 'brake_shoes'
  | 'other';

export interface SparePartCategoryDef {
  key: SparePartCategoryKey;
  labelEn: string;
  labelAr: string;
  visualKind: PartVisualKind;
}

export type PartVisualKind =
  | 'oil'
  | 'oil_filter'
  | 'air_filter'
  | 'ac_filter'
  | 'radiator'
  | 'brake_shoes'
  | 'battery'
  | 'spark_plug'
  | 'headlight'
  | 'taillight'
  | 'bumper'
  | 'grille'
  | 'mirror'
  | 'door'
  | 'control_arm'
  | 'transmission'
  | 'ac_compressor'
  | 'switch'
  | 'generic_part';

export const SPARE_PART_CATEGORIES: SparePartCategoryDef[] = [
  { key: 'oil', labelEn: 'Oil', labelAr: 'زيوت', visualKind: 'oil' },
  { key: 'filters', labelEn: 'Filters', labelAr: 'فلاتر', visualKind: 'oil_filter' },
  { key: 'air_filters', labelEn: 'Air Filters', labelAr: 'فلاتر هواء', visualKind: 'air_filter' },
  { key: 'ac_filters', labelEn: 'A/C Filters', labelAr: 'فلاتر مكيف', visualKind: 'ac_filter' },
  { key: 'radiators', labelEn: 'Radiators', labelAr: 'راديترات', visualKind: 'radiator' },
  { key: 'brake_shoes', labelEn: 'Brake Shoes', labelAr: 'سفايف وفرامل', visualKind: 'brake_shoes' },
  { key: 'other', labelEn: 'Other Parts', labelAr: 'قطع أخرى', visualKind: 'generic_part' },
];

/** Classify any spare part into one of the quick Spare Parts layout buckets. */
export function classifySparePartType(item: CatalogItem): SparePartCategoryKey {
  const text = `${item.sku} ${item.name_en} ${item.name_ar} ${item.part_subsystem_code ?? ''}`.toLowerCase();

  if (
    text.includes('air filter') ||
    text.includes('فلتر هواء') ||
    text.includes('flt-air')
  ) {
    return 'air_filters';
  }
  if (
    text.includes('ac filter') ||
    text.includes('a/c filter') ||
    text.includes('cabin') ||
    text.includes('فلتر مكيف') ||
    text.includes('flt-ac')
  ) {
    return 'ac_filters';
  }
  if (
    text.includes('filter') ||
    text.includes('فلتر') ||
    text.includes('flt-')
  ) {
    return 'filters';
  }
  const isCoolantFluid =
    text.includes('ماء راديتر') ||
    text.includes('ماء رديتر') ||
    text.includes('radiator coolant') ||
    text.includes('antifreeze') ||
    text.includes('fld-cool') ||
    (text.includes('coolant') && !text.includes('radiator') && !text.includes('rad-'));
  if (
    !isCoolantFluid &&
    (text.includes('radiator') ||
      text.includes('راديتر') ||
      text.includes('رديتر') ||
      text.includes('rad-'))
  ) {
    return 'radiators';
  }
  if (
    text.includes('brake shoe') ||
    text.includes('شوز') ||
    text.includes('أقمشة') ||
    text.includes('brk-shoe')
  ) {
    return 'brake_shoes';
  }
  if (
    text.includes('oil') ||
    text.includes('زيت') ||
    text.includes('oil-')
  ) {
    return 'oil';
  }
  return 'other';
}

/** Pick the most recognizable general photo/illustration for an individual spare part. */
export function detectPartVisualKind(item: CatalogItem): PartVisualKind {
  const text = `${item.sku} ${item.name_en} ${item.name_ar} ${item.part_subsystem_code ?? ''}`.toLowerCase();

  if (text.includes('air filter') || text.includes('فلتر هواء') || text.includes('flt-air')) return 'air_filter';
  if (text.includes('ac filter') || text.includes('a/c filter') || text.includes('cabin') || text.includes('فلتر مكيف') || text.includes('flt-ac')) return 'ac_filter';
  if (text.includes('transmission') || text.includes('قير') || item.part_subsystem_code === 'chs_transmission') return 'transmission';
  if (text.includes('filter') || text.includes('فلتر') || text.includes('flt-')) return 'oil_filter';
  const isCoolantFluid =
    text.includes('ماء راديتر') ||
    text.includes('ماء رديتر') ||
    text.includes('radiator coolant') ||
    text.includes('antifreeze') ||
    text.includes('fld-cool') ||
    (text.includes('coolant') && !text.includes('radiator') && !text.includes('rad-'));
  if (isCoolantFluid) return 'oil';
  if (text.includes('radiator') || text.includes('راديتر') || text.includes('رديتر') || text.includes('rad-')) return 'radiator';
  if (text.includes('brake shoe') || text.includes('شوز') || text.includes('أقمشة') || text.includes('brk-shoe')) return 'brake_shoes';
  if (text.includes('oil') || text.includes('زيت')) return 'oil';
  if (text.includes('battery') || text.includes('بطارية') || text.includes('bat-')) return 'battery';
  if (text.includes('spark') || text.includes('بواجي') || text.includes('coil') || text.includes('spk-')) return 'spark_plug';
  if (text.includes('headlight') || text.includes('شمعة') || text.includes('lamp')) return 'headlight';
  if (text.includes('tail light') || text.includes('taillight') || text.includes('أسطب')) return 'taillight';
  if (text.includes('grille') || text.includes('شبك')) return 'grille';
  if (text.includes('bumper') || text.includes('صدام')) return 'bumper';
  if (text.includes('mirror') || text.includes('مراية')) return 'mirror';
  if (text.includes('door') || text.includes('باب')) return 'door';
  if (text.includes('control arm') || text.includes('مقص') || text.includes('suspension')) return 'control_arm';
  if (text.includes('compressor') || text.includes('كمبروسر')) return 'ac_compressor';
  if (text.includes('switch') || text.includes('مفتاح')) return 'switch';
  return 'generic_part';
}
