import { describe, expect, it } from 'vitest';
import { PartSubsystem } from '../../types';
import { zoneName, zoneShownOn, zoneShortName } from './bodyType';

const zone = (code: string, name_en: string, name_ar: string): PartSubsystem => ({
  id: 1,
  part_system_id: 1,
  code,
  name_en,
  name_ar,
  diagram_view: 'rear',
  hotspot_key: code,
});

const trunk = zone('rer_trunk', 'Trunk Lid / Tailgate', 'غطاء الشنطة / الباب الخلفي');
const rearDoorLeft = zone('lft_door_rear', 'Rear Door LH', 'الباب الخلفي يسار');
const quarterLeft = zone('lft_quarter', 'Rear Fender / Quarter LH', 'الرفرف الخلفي يسار');

describe('Car area names follow the body type (capitalised labels)', () => {
  it('uses the database name on a sedan', () => {
    expect(zoneName('sedan', trunk, 'en')).toBe('Trunk Lid / Tailgate');
    expect(zoneName('sedan', trunk, 'ar')).toBe('غطاء الشنطة / الباب الخلفي');
  });

  it('names the van areas', () => {
    expect(zoneName('van', trunk, 'en')).toBe('Rear Door');
    expect(zoneName('van', rearDoorLeft, 'en')).toBe('Sliding Door LH');
    expect(zoneName('van', quarterLeft, 'en')).toBe('Rear Side Panel LH');
    expect(zoneName('van', rearDoorLeft, 'ar')).toBe('باب جرار يسار');
  });

  it('names the pickup bed areas', () => {
    expect(zoneName('pickup', trunk, 'en')).toBe('Bed Tailgate');
    expect(zoneName('pickup', quarterLeft, 'en')).toBe('Bed Side LH');
    expect(zoneShortName('pickup', 'rgt_quarter', 'Quarter RH', 'ربع يمين', 'en')).toBe('Bed Side RH');
  });

  it('calls the trunk a Tailgate on SUV and hatchback', () => {
    expect(zoneName('suv', trunk, 'en')).toBe('Tailgate');
    expect(zoneName('hatchback', trunk, 'en')).toBe('Tailgate');
  });

  it('every capitalised label starts each word with a capital (except LH/RH)', () => {
    for (const body of ['van', 'pickup', 'suv', 'hatchback'] as const) {
      for (const z of [trunk, rearDoorLeft, quarterLeft]) {
        const name = zoneName(body, z, 'en');
        for (const word of name.split(/[\s/]+/).filter(Boolean)) {
          expect(word[0], `${body}: ${name}`).toBe(word[0].toUpperCase());
        }
      }
    }
  });

  it('shows the cargo bed on pickups only', () => {
    const bed = zone('rer_cargo_bed', 'Cargo Bed', 'الحوض');
    expect(zoneShownOn('pickup', bed)).toBe(true);
    for (const body of ['sedan', 'suv', 'hatchback', 'van'] as const) expect(zoneShownOn(body, bed)).toBe(false);
    expect(zoneShownOn('sedan', trunk)).toBe(true);
  });
});
