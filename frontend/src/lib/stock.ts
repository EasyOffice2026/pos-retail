import type { CatalogItem } from '../types';

export type StockStatus = 'in' | 'low' | 'out';

/** Shelf status for one part at the current branch. Low uses the same rule as the API (qty <= threshold). */
export function stockStatus(item: Pick<CatalogItem, 'stock_qty' | 'low_stock_threshold'>): StockStatus {
  const qty = item.stock_qty ?? 0;
  if (qty <= 0) return 'out';
  if (qty <= item.low_stock_threshold) return 'low';
  return 'in';
}

export interface ZoneStockSummary {
  listed: number; // parts in the catalog for this zone
  inStock: number; // parts with qty > 0 (includes low)
  low: number;
  out: number;
}

export function emptyZoneSummary(): ZoneStockSummary {
  return { listed: 0, inStock: 0, low: 0, out: 0 };
}

export function addToZoneSummary(sum: ZoneStockSummary, item: CatalogItem): void {
  const status = stockStatus(item);
  sum.listed += 1;
  if (status === 'out') sum.out += 1;
  else {
    sum.inStock += 1;
    if (status === 'low') sum.low += 1;
  }
}

/** Overall tone for a zone badge: none listed, nothing on the shelf, some low/out, or all fine. */
export function zoneTone(sum: ZoneStockSummary | undefined): 'none' | 'out' | 'warn' | 'ok' {
  if (!sum || sum.listed === 0) return 'none';
  if (sum.inStock === 0) return 'out';
  if (sum.low > 0 || sum.out > 0) return 'warn';
  return 'ok';
}
