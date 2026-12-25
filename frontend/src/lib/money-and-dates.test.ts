import { describe, expect, it } from 'vitest';
import { formatKwd, kwdToFils } from './api';
import { localIsoDate } from '../components/ExportCsvButton';

describe('KWD amounts (3 decimals, stored as fils)', () => {
  it('turns KWD into fils without rounding errors', () => {
    expect(kwdToFils('12.000')).toBe(12000);
    expect(kwdToFils('0.105')).toBe(105);
    expect(kwdToFils(1.005)).toBe(1005);
    expect(kwdToFils('')).toBe(0);
    expect(kwdToFils('abc')).toBe(0);
  });

  it('shows fils as KWD with 3 decimals', () => {
    expect(formatKwd(12000)).toBe('12.000 KWD');
    expect(formatKwd(105)).toBe('0.105 KWD');
    expect(formatKwd(-2500)).toBe('-2.500 KWD');
  });
});

describe('Dates for the export filters', () => {
  it('uses the local date, not UTC', () => {
    // 01:30 in Kuwait is still the day before in UTC: the date on screen must be the local one
    expect(localIsoDate(new Date(2026, 11, 25, 1, 30))).toBe('2026-12-25');
    expect(localIsoDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
