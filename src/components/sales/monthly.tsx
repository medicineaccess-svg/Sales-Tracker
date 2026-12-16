import { useMemo, useRef } from 'react';
import { Bar, CartesianGrid, Cell, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { MousePointerClick } from 'lucide-react';
import { EmptyState } from '@/components/ui/feedback';
import { formatInrShort, formatMoney, formatNumber } from '@/lib/format';
import type { DashboardData } from '@/types/database';

const AXIS = { fontSize: 11, fill: '#64748b' };
const GRID = '#edf1f7';
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export interface MonthPoint {
  /** "2026-04" */
  ym: string;
  short: string;
  long: string;
  inr: number;
  records: number;
  /** Month-on-month change in %; null when the previous month has no sales or this month has none yet. */
  growth: number | null;
  hasData: boolean;
}

export const monthLong = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTH_LONG[m - 1]} ${y}`;
};
export const monthShort = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTH_SHORT[m - 1]} ${y}`;
};
export const addMonth = (ym: string, n: number) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};
/** Indian FY start year for a "YYYY-MM" month. */
export const fyStartOf = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return m >= 4 ? y : y - 1;
};
export const fyText = (start: number) => `FY ${start}-${String((start + 1) % 100).padStart(2, '0')}`;

/** Collapses the dashboard's per-currency monthly rows into one INR figure per month. */
export function collapseMonthly(monthly: DashboardData['monthly'] | undefined) {
  const map = new Map<string, { inr: number; records: number }>();
  for (const m of monthly ?? []) {
    const cur = map.get(m.month) ?? { inr: 0, records: 0 };
    cur.inr += Number(m.inr_value) || 0;
    cur.records += Number(m.records) || 0;
    map.set(m.month, cur);
  }
  return map;
}

/** Twelve months April → March of a financial year, with month-on-month growth from real data only. */
export function fyMonthPoints(monthly: DashboardData['monthly'] | undefined, fyStart: number): MonthPoint[] {
  const map = collapseMonthly(monthly);
  const out: MonthPoint[] = [];
  for (let i = 0; i < 12; i++) {
    const ym = addMonth(`${fyStart}-04`, i);
    const cur = map.get(ym);
    const prev = map.get(addMonth(ym, -1));
    const inr = cur?.inr ?? 0;
    const growth = cur && cur.records > 0 && prev && prev.inr > 0 ? ((inr - prev.inr) / prev.inr) * 100 : null;
    const [y, m] = ym.split('-').map(Number);
    out.push({ ym, short: MONTH_SHORT[m - 1], long: `${MONTH_LONG[m - 1]} ${y}`, inr, records: cur?.records ?? 0, growth, hasData: !!cur && cur.records > 0 });
  }
  return out;
}

export function useFyMonthPoints(monthly: DashboardData['monthly'] | undefined, fyStart: number) {
  return useMemo(() => fyMonthPoints(monthly, fyStart), [monthly, fyStart]);
}

/** Latest month with sales compared with the month before it. */
export function latestGrowth(points: MonthPoint[]) {
  const withData = points.filter((p) => p.hasData);
  const last = withData[withData.length - 1];
  if (!last) return null;
  return { month: last, pct: last.growth, prevYm: addMonth(last.ym, -1) };
}

function Tip({ p, clickable }: { p: MonthPoint; clickable: boolean }) {
  return (
    <div className="min-w-48 rounded-lg border border-line bg-card px-3 py-2 text-xs shadow-lift">
      <p className="mb-1.5 font-semibold text-ink">{p.long}</p>
      <p className="flex justify-between gap-4">
        <span className="text-muted">Revenue</span>
        <span className="tabular font-medium">{formatMoney(p.inr, 'INR')}</span>
      </p>
      <p className="flex justify-between gap-4">
        <span className="text-muted">Orders</span>
        <span className="tabular font-medium">{formatNumber(p.records)}</span>
      </p>
      <p className="flex justify-between gap-4">
        <span className="text-muted">vs previous month</span>
        <span className={`tabular font-medium ${p.growth === null ? '' : p.growth >= 0 ? 'text-[#15803d]' : 'text-[#b91c1c]'}`}>
          {p.growth === null ? '—' : `${p.growth >= 0 ? '+' : ''}${p.growth.toFixed(1)}%`}
        </span>
      </p>
      {clickable && p.hasData && (
        <p className="mt-1.5 flex items-center gap-1 border-t border-line pt-1.5 font-medium text-brand">
          <MousePointerClick className="h-3 w-3" aria-hidden /> Click to open the {p.long.split(' ')[0]} dashboard
        </p>
      )}
    </div>
  );
}

/**
 * Monthly revenue (bars) with month-on-month growth (line, right axis).
 * Clicking a month with sales calls onSelect with "YYYY-MM".
 */
export function MonthlyRevenueChart({
  points,
  onSelect,
  selected,
}: {
  points: MonthPoint[];
  onSelect?: (ym: string) => void;
  selected?: string;
}) {
  // A bar click and the chart-area click can both fire for one tap; open the month once.
  const last = useRef(0);
  // On phones all twelve labels stay visible (none skipped) by angling them.
  const narrow = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 639px)').matches;
  if (!points.some((p) => p.hasData)) return <EmptyState title="No sales in this financial year" className="py-10" />;
  const click = (ym?: string) => {
    const p = points.find((x) => x.ym === ym);
    if (!onSelect || !p?.hasData || Date.now() - last.current < 400) return;
    last.current = Date.now();
    onSelect(p.ym);
  };
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart
        data={points}
        margin={{ top: 8, right: 4, left: 0, bottom: 0 }}
        barCategoryGap="24%"
        onClick={(state) => {
          const idx = (state as { activeTooltipIndex?: number | string } | null)?.activeTooltipIndex;
          if (idx !== undefined && idx !== null) click(points[Number(idx)]?.ym);
        }}
        style={{ cursor: onSelect ? 'pointer' : undefined }}
      >
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis
          dataKey="short"
          tick={narrow ? { ...AXIS, fontSize: 10 } : AXIS}
          tickLine={false}
          axisLine={{ stroke: GRID }}
          interval={0}
          angle={narrow ? -45 : 0}
          textAnchor={narrow ? 'end' : 'middle'}
          height={narrow ? 36 : 30}
        />
        <YAxis yAxisId="inr" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v) => formatInrShort(v).replace('₹', '')} width={narrow ? 54 : 66} />
        <YAxis yAxisId="g" orientation="right" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} width={narrow ? 36 : 44} />
        <Tooltip cursor={{ fill: 'rgba(37,99,235,0.06)' }} content={({ active, payload }) => (active && payload?.length ? <Tip p={payload[0].payload as MonthPoint} clickable={!!onSelect} /> : null)} />
        <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12 }} />
        <Bar
          yAxisId="inr"
          dataKey="inr"
          name="Revenue (INR)"
          radius={[4, 4, 0, 0]}
          maxBarSize={38}
          animationDuration={500}
          onClick={(_, i) => click(points[i]?.ym)}
        >
          {points.map((p) => (
            <Cell key={p.ym} fill={selected === p.ym ? '#0b1739' : p.hasData ? '#2563eb' : '#dbe6fe'} />
          ))}
        </Bar>
        <Line
          yAxisId="g"
          dataKey="growth"
          name="Month-on-month growth %"
          stroke="#f59e0b"
          strokeWidth={2}
          dot={{ r: 3, fill: '#f59e0b', strokeWidth: 0 }}
          activeDot={{ r: 5 }}
          connectNulls={false}
          animationDuration={500}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

/** Row of twelve month buttons — the keyboard-friendly way to open a month dashboard. */
export function MonthStrip({ points, selected, onSelect }: { points: MonthPoint[]; selected?: string; onSelect: (ym: string) => void }) {
  return (
    <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 lg:grid-cols-12" role="list" aria-label="Open a month dashboard">
      {points.map((p) => {
        const active = p.ym === selected;
        return (
          <button
            key={p.ym}
            type="button"
            role="listitem"
            disabled={!p.hasData}
            onClick={() => onSelect(p.ym)}
            aria-current={active ? 'page' : undefined}
            title={p.hasData ? `Open ${p.long} dashboard` : `${p.long}: no sales recorded`}
            className={`rounded-lg border px-2 py-1.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
              active ? 'border-navy bg-navy text-white' : 'border-line bg-card hover:border-brand/50 hover:bg-brand-50'
            }`}
          >
            <span className={`block text-[11px] font-semibold ${active ? 'text-white' : 'text-ink'}`}>{p.short}</span>
            <span className={`tabular block text-[11px] ${active ? 'text-white/70' : 'text-muted'}`}>{p.hasData ? formatInrShort(p.inr) : '—'}</span>
          </button>
        );
      })}
    </div>
  );
}
