import { describe, expect, it } from 'vitest';
import { addMonth, fyMonthPoints, fyStartOf, latestGrowth } from '@/components/sales/monthly';

const row = (month: string, inr: number, records = 1) => ({ month, currency: 'INR' as const, records, value: inr, inr_value: inr, shipping: 0 });

describe('monthly helpers', () => {
  it('builds April→March with zero months and real growth only', () => {
    const pts = fyMonthPoints([row('2026-04', 100), row('2026-05', 150), row('2026-05', 50), row('2026-07', 100)], 2026);
    expect(pts).toHaveLength(12);
    expect(pts[0]).toMatchObject({ ym: '2026-04', short: 'Apr', inr: 100, growth: null, hasData: true });
    expect(pts[1]).toMatchObject({ ym: '2026-05', inr: 200, records: 2, growth: 100 });
    expect(pts[2]).toMatchObject({ ym: '2026-06', inr: 0, hasData: false, growth: null });
    expect(pts[3].growth).toBeNull(); // June had no sales — no invented comparison
    expect(pts[11].ym).toBe('2027-03');
  });
  it('finds the latest month with sales', () => {
    const g = latestGrowth(fyMonthPoints([row('2026-10', 200), row('2026-11', 250)], 2026));
    expect(g?.month.ym).toBe('2026-11');
    expect(g?.pct).toBeCloseTo(25);
  });
  it('month and FY arithmetic', () => {
    expect(addMonth('2026-12', 1)).toBe('2027-01');
    expect(addMonth('2026-01', -1)).toBe('2025-12');
    expect(fyStartOf('2027-03')).toBe(2026);
    expect(fyStartOf('2026-04')).toBe(2026);
  });
});
