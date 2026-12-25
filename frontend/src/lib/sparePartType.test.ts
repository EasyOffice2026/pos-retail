import { describe, expect, it } from 'vitest';
import { CatalogItem } from '../types';
import { classifySparePartType } from './sparePartType';

const item = (sku: string, name_en: string, name_ar = ''): CatalogItem =>
  ({ sku, name_en, name_ar, part_subsystem_code: null }) as CatalogItem;

describe('Spare Parts board: part type of the demo parts (neutral names)', () => {
  it.each([
    ['OIL-5W30-4L', 'Full Synthetic Oil 5W-30 (4L)', 'زيت تخليقي بالكامل 5W-30 (4 لتر)', 'oil'],
    ['OIL-5W40-4L', 'Semi-Synthetic Oil 5W-40 (4L)', 'زيت نصف تخليقي 5W-40 (4 لتر)', 'oil'],
    ['FLT-OIL-TOY', 'Oil Filter - Toyota / Lexus', 'فلتر زيت تويوتا / لكزس', 'filters'],
    ['FLT-AIR-TOY', 'Air Filter - Camry / Land Cruiser', 'فلتر هواء كامري / لاندكروزر', 'air_filters'],
    ['FLT-AC-UNI', 'Cabin AC Filter - Carbon', 'فلتر مكيف كربوني', 'ac_filters'],
    ['RAD-NIS-PTL', 'Aluminum Radiator Assembly - Patrol Y62', 'راديتر ألمنيوم كامل - نيسان باترول', 'radiators'],
    ['BRK-SHOE-NIS', 'Rear Brake Shoes Set - Sunny / Altima', 'أقمشة فرامل خلفية (شوز)', 'brake_shoes'],
    ['BAT-70AH', 'Car Battery 70Ah (Maintenance Free)', 'بطارية سيارة 70 أمبير بدون صيانة', 'other'],
  ])('%s is sorted as %s', (sku, en, ar, expected) => {
    expect(classifySparePartType(item(sku, en, ar))).toBe(expected);
  });

  it('keeps coolant out of radiators, even with the Arabic word for radiator in it', () => {
    expect(classifySparePartType(item('FLD-COOL-4L', 'Long Life Coolant, Pink (4L)', 'ماء راديتر طويل الأمد وردي (4 لتر)'))).not.toBe(
      'radiators'
    );
  });

  it('works on Arabic names alone', () => {
    expect(classifySparePartType(item('X-1', '', 'فلتر هواء'))).toBe('air_filters');
    expect(classifySparePartType(item('X-2', '', 'زيت محرك'))).toBe('oil');
  });
});
