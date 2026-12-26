import { describe, expect, it } from 'vitest';
import { brandInitials } from './BrandLogo';

describe('brandInitials', () => {
  it('uses the first letter of each word, at most 2', () => {
    expect(brandInitials('Toyota')).toBe('T');
    expect(brandInitials('Land Rover')).toBe('LR');
    expect(brandInitials('Mercedes-Benz')).toBe('MB');
    expect(brandInitials('  great wall motors ')).toBe('GW');
  });

  it('keeps short names in capitals whole', () => {
    expect(brandInitials('BMW')).toBe('BMW');
    expect(brandInitials('GMC')).toBe('GMC');
    expect(brandInitials('MG')).toBe('MG');
    expect(brandInitials('Kia')).toBe('K');
  });

  it('shows ? for an empty name', () => {
    expect(brandInitials('')).toBe('?');
    expect(brandInitials('   ')).toBe('?');
  });
});
