import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ArrowLeft,
  ArrowUpDown,
  Building,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  IndianRupee,
  Pill,
  ReceiptText,
  Search,
  Stethoscope,
} from 'lucide-react';
import { KpiCard } from '@/components/dashboard/KpiCard';
import { BreakdownBars, ChartCard, ContributionDonut, breakdownTable } from '@/components/dashboard/charts';
import { ComparisonBars, useHierModel } from '@/components/performance/hierUi';
import { MonthStrip, addMonth, collapseMonthly, fyStartOf, fyText, monthLong, monthShort, useFyMonthPoints } from '@/components/sales/monthly';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback';
import { Input } from '@/components/ui/form';
import { useDashboard, useReport, useSalesPage, type SortKey } from '@/hooks/useData';
import { useDebounce } from '@/hooks/useFilters';
import { friendlyError } from '@/lib/errors';
import { formatDate, formatInrShort, formatMoney, formatNumber } from '@/lib/format';
import { BUCKET_LABEL } from '@/lib/salesHierarchy';
import { cn } from '@/lib/utils';
import type { GroupTotals } from '@/types/database';

const pct = (cur: number, prev: number | undefined) => (prev && prev > 0 ? ((cur - prev) / prev) * 100 : null);

/** Sortable, searchable ranking table for one breakdown (representatives, clients, products, places). */
function RankTable({
  title,
  description,
  keyLabel,
  rows,
  total,
  loading,
  hrefFor,
}: {
  title: string;
  description?: string;
  keyLabel: string;
  rows: GroupTotals[];
  total: number;
  loading?: boolean;
  hrefFor?: (key: string) => string;
}) {
  const [q, setQ] = useState('');
  const [by, setBy] = useState<'inr' | 'records'>('inr');
  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return [...rows]
      .filter((r) => !term || r.key.toLowerCase().includes(term))
      .sort((a, b) => (by === 'inr' ? Number(b.inr_value) - Number(a.inr_value) : Number(b.records) - Number(a.records)));
  }, [rows, q, by]);
  return (
    <Card className="flex min-w-0 flex-col">
      <CardHeader
        title={title}
        description={description}
        actions={
          <label className="relative block w-44">
            <span className="sr-only">Search {keyLabel.toLowerCase()}</span>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="h-8 pl-8 text-xs" />
          </label>
        }
      />
      <div className="scroll-thin mt-3 max-h-80 overflow-auto px-2 pb-3 sm:px-3">
        <table className="data-table w-full text-xs">
          <thead className="sticky top-0 z-10 bg-card">
            <tr className="border-b border-line text-left text-muted">
              <th className="px-2 py-2 font-medium">#</th>
              <th className="px-2 py-2 font-medium">{keyLabel}</th>
              <th className="px-2 py-2 text-right font-medium">
                <button type="button" onClick={() => setBy('records')} className={cn('inline-flex items-center gap-1 hover:text-ink', by === 'records' && 'text-ink')}>
                  Orders <ArrowUpDown className="h-3 w-3" aria-hidden />
                </button>
              </th>
              <th className="px-2 py-2 text-right font-medium">
                <button type="button" onClick={() => setBy('inr')} className={cn('inline-flex items-center gap-1 hover:text-ink', by === 'inr' && 'text-ink')}>
                  Revenue <ArrowUpDown className="h-3 w-3" aria-hidden />
                </button>
              </th>
              <th className="px-2 py-2 text-right font-medium">Share</th>
            </tr>
          </thead>
          <tbody>
            {loading &&
              [0, 1, 2, 3].map((i) => (
                <tr key={i}>
                  <td colSpan={5} className="px-2 py-2">
                    <Skeleton className="h-4 w-full" />
                  </td>
                </tr>
              ))}
            {!loading && !list.length && (
              <tr>
                <td colSpan={5} className="px-2 py-6 text-center text-muted">
                  {q ? 'Nothing matches your search.' : 'No sales in this month.'}
                </td>
              </tr>
            )}
            {list.map((r, i) => {
              const share = total ? (Number(r.inr_value) / total) * 100 : 0;
              return (
                <tr key={r.key} className="border-b border-line/60">
                  <td className="tabular px-2 py-2 text-muted">{i + 1}</td>
                  <td className="max-w-[11rem] truncate px-2 py-2 font-medium text-ink" title={r.key}>
                    {hrefFor ? (
                      <Link to={hrefFor(r.key)} className="hover:text-brand hover:underline">
                        {r.key}
                      </Link>
                    ) : (
                      r.key
                    )}
                  </td>
                  <td className="tabular px-2 py-2 text-right">{formatNumber(r.records)}</td>
                  <td className="tabular px-2 py-2 text-right font-medium">{formatMoney(r.inr_value, 'INR')}</td>
                  <td className="px-2 py-2 text-right">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="hidden h-1.5 w-12 overflow-hidden rounded-full bg-brand-50 2xl:block">
                        <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.min(100, share)}%` }} />
                      </span>
                      <span className="tabular w-10 text-right text-muted">{share.toFixed(1)}%</span>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

const ORDER_SORTS: { key: SortKey; label: string }[] = [
  { key: 'sale_date', label: 'Date' },
  { key: 'inr_value', label: 'Revenue' },
  { key: 'hospital_name', label: 'Client' },
  { key: 'product_name', label: 'Product' },
  { key: 'manager', label: 'Manager' },
];

/** Every transaction of the month, from the existing paginated sales query. */
function OrderDetails({ ym }: { ym: string }) {
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search);
  const [sort, setSort] = useState<SortKey>('sale_date');
  const [ascending, setAscending] = useState(false);
  const [page, setPage] = useState(0);
  const pageSize = 15;
  const { data, isLoading, isError, error, refetch, isFetching } = useSalesPage({
    filters: { month: ym, search: debounced || undefined },
    sort,
    ascending,
    page,
    pageSize,
  });
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / pageSize));
  const sortBy = (k: SortKey) => {
    if (k === sort) setAscending((a) => !a);
    else {
      setSort(k);
      setAscending(k === 'hospital_name' || k === 'product_name' || k === 'manager');
    }
    setPage(0);
  };
  const th = (label: string, k?: SortKey, right?: boolean) => (
    <th scope="col" className={cn('whitespace-nowrap px-3 py-2.5 font-medium', right && 'text-right')} aria-sort={k && sort === k ? (ascending ? 'ascending' : 'descending') : undefined}>
      {k ? (
        <button type="button" onClick={() => sortBy(k)} className={cn('inline-flex items-center gap-1 hover:text-ink', sort === k && 'text-ink')}>
          {label} <ArrowUpDown className="h-3 w-3" aria-hidden />
        </button>
      ) : (
        label
      )}
    </th>
  );

  return (
    <Card>
      <CardHeader
        title="Order details"
        description={`Every sheet transaction dated in ${monthLong(ym)}${data ? ` · ${formatNumber(data.total)} rows` : ''}`}
        actions={
          <>
            <label className="relative block w-56">
              <span className="sr-only">Search orders</span>
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Search client, product, doctor…"
                className="h-8 pl-8 text-xs"
              />
            </label>
            <Link to={`/sales?month=${ym}`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
              Open in NPP Sales <ExternalLink className="h-3 w-3" aria-hidden />
            </Link>
          </>
        }
      />
      {isError ? (
        <ErrorState message={friendlyError(error)} onRetry={() => refetch()} className="m-5" />
      ) : (
        <>
          <div className="scroll-thin mt-3 overflow-x-auto">
            <table className="data-table w-full min-w-[900px] text-xs">
              <thead className="border-y border-line bg-surface text-left text-muted">
                <tr>
                  {th('Date', 'sale_date')}
                  {th('Client (hospital)', 'hospital_name')}
                  {th('Product', 'product_name')}
                  {th('Manager', 'manager')}
                  {th('Zone')}
                  {th('Doctor')}
                  {th('Place')}
                  {th('Quantity', undefined, true)}
                  {th('Revenue', 'inr_value', true)}
                </tr>
              </thead>
              <tbody className={cn(isFetching && !isLoading && 'opacity-60')}>
                {isLoading &&
                  [0, 1, 2, 3, 4].map((i) => (
                    <tr key={i}>
                      <td colSpan={9} className="px-3 py-2.5">
                        <Skeleton className="h-4 w-full" />
                      </td>
                    </tr>
                  ))}
                {!isLoading && !data?.rows.length && (
                  <tr>
                    <td colSpan={9}>
                      <EmptyState title={search ? 'No orders match your search' : 'No orders in this month'} className="py-8" />
                    </td>
                  </tr>
                )}
                {data?.rows.map((r) => (
                  <tr key={r.id} className="border-b border-line/60">
                    <td className="tabular whitespace-nowrap px-3 py-2.5 text-muted">{r.sale_date ? formatDate(r.sale_date) : '—'}</td>
                    <td className="max-w-[14rem] truncate px-3 py-2.5 font-medium text-ink" title={r.hospital_name ?? ''}>
                      {r.hospital_name ?? '—'}
                    </td>
                    <td className="max-w-[14rem] truncate px-3 py-2.5" title={r.product_name}>
                      {r.product_name}
                    </td>
                    <td className="px-3 py-2.5">{r.manager ?? '—'}</td>
                    <td className="px-3 py-2.5">
                      {r.zone ? <span className="inline-flex rounded-md bg-surface px-1.5 py-0.5 text-[11px] text-muted ring-1 ring-inset ring-line">{r.zone}</span> : '—'}
                    </td>
                    <td className="max-w-[10rem] truncate px-3 py-2.5" title={r.doctor_name ?? ''}>
                      {r.doctor_name ?? '—'}
                    </td>
                    <td className="px-3 py-2.5">{r.place_of_sale ?? '—'}</td>
                    <td className="tabular whitespace-nowrap px-3 py-2.5 text-right">{r.quantity !== null ? `${formatNumber(r.quantity, 3)} ${r.quantity_unit ?? ''}` : '—'}</td>
                    <td className="tabular whitespace-nowrap px-3 py-2.5 text-right font-semibold text-ink">{formatMoney(r.inr_value, 'INR')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs text-muted">
            <span>
              Page {page + 1} of {pages}
            </span>
            <span className="flex items-center gap-1.5">
              <label className="sr-only" htmlFor="order-sort">
                Sort orders
              </label>
              <select
                id="order-sort"
                value={sort}
                onChange={(e) => sortBy(e.target.value as SortKey)}
                className="h-8 rounded-lg border border-line bg-card px-2 text-xs text-ink"
              >
                {ORDER_SORTS.map((s) => (
                  <option key={s.key} value={s.key}>
                    Sort: {s.label}
                  </option>
                ))}
              </select>
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)} aria-label="Previous page">
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)} aria-label="Next page">
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </span>
          </div>
        </>
      )}
    </Card>
  );
}

/** Daily revenue within the month (days without sales are shown as zero so gaps are visible). */
function DailyTrend({ ym }: { ym: string }) {
  const { data, isLoading, isError, error, refetch } = useReport('day', { month: ym });
  const points = useMemo(() => {
    const byDay = new Map<string, { inr: number; records: number }>();
    for (const r of data ?? []) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.sort_key)) continue;
      const cur = byDay.get(r.sort_key) ?? { inr: 0, records: 0 };
      cur.inr += Number(r.inr_value) || 0;
      cur.records += Number(r.records) || 0;
      byDay.set(r.sort_key, cur);
    }
    const [y, m] = ym.split('-').map(Number);
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return Array.from({ length: days }, (_, i) => {
      const key = `${ym}-${String(i + 1).padStart(2, '0')}`;
      const v = byDay.get(key);
      return { day: i + 1, key, inr: v?.inr ?? 0, records: v?.records ?? 0 };
    });
  }, [data, ym]);
  const activeDays = points.filter((p) => p.records > 0).length;
  return (
    <ChartCard
      className="xl:col-span-2"
      title="Daily revenue trend"
      description={`Revenue per day · sales on ${activeDays} of ${points.length} days`}
      loading={isLoading}
      empty={!isLoading && !activeDays}
      height={260}
      table={{ columns: ['Date', 'Revenue', 'Orders'], rows: points.filter((p) => p.records).map((p) => [formatDate(p.key), formatMoney(p.inr, 'INR'), p.records]) }}
    >
      {isError ? (
        <ErrorState message={friendlyError(error)} onRetry={() => refetch()} />
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="dailyFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" stopOpacity={0.22} />
                <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#edf1f7" vertical={false} />
            <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={{ stroke: '#edf1f7' }} interval="preserveStartEnd" minTickGap={8} />
            <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} tickFormatter={(v) => formatInrShort(v).replace('₹', '')} width={66} />
            <Tooltip
              cursor={{ stroke: '#cbd5e1' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as (typeof points)[number];
                return (
                  <div className="rounded-lg border border-line bg-card px-3 py-2 text-xs shadow-lift">
                    <p className="mb-1 font-semibold text-ink">{formatDate(p.key)}</p>
                    <p className="flex justify-between gap-4">
                      <span className="text-muted">Revenue</span>
                      <span className="tabular font-medium">{formatMoney(p.inr, 'INR')}</span>
                    </p>
                    <p className="flex justify-between gap-4">
                      <span className="text-muted">Orders</span>
                      <span className="tabular font-medium">{p.records}</span>
                    </p>
                  </div>
                );
              }}
            />
            <Area type="monotone" dataKey="inr" stroke="#2563eb" strokeWidth={2} fill="url(#dailyFill)" animationDuration={500} />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}

export function MonthlySalesDashboard() {
  const { ym = '' } = useParams();
  const navigate = useNavigate();
  const valid = /^\d{4}-(0[1-9]|1[0-2])$/.test(ym);
  const fyStart = valid ? fyStartOf(ym) : new Date().getFullYear();
  const fy = fyText(fyStart);
  const month = useDashboard({ month: valid ? ym : undefined }, 50);
  const year = useDashboard({ fy });
  const points = useFyMonthPoints(year.data?.monthly, fyStart);
  const hier = useHierModel({ fy: fyStart, month: valid ? `${ym}-01` : undefined });

  if (!valid) return <Navigate to="/months" replace />;

  const t = month.data?.totals;
  const prevYm = addMonth(ym, -1);
  const nextYm = addMonth(ym, 1);
  const yearMap = collapseMonthly(year.data?.monthly);
  const prev = yearMap.get(prevYm);
  const loading = month.isLoading && !month.data;
  const empty = !!t && t.records === 0;
  const revenue = Number(t?.inr_value ?? 0);
  const orders = Number(t?.records ?? 0);
  const prevLabel = `vs ${monthShort(prevYm)}`;
  const hasNext = points.some((p) => p.ym === nextYm && p.hasData);
  const hasPrev = points.some((p) => p.ym === prevYm && p.hasData) || !!prev;
  const name = monthLong(ym).split(' ')[0];

  const team = hier.model
    ? [
        ...hier.model.tree.managers.map((m) => ({ key: m.key, label: m.label, value: m.total, sub: `Own ${formatInrShort(m.own)} · HO ${formatInrShort(m.ho)}` })),
        ...hier.model.tree.buckets.filter((b) => b.total > 0).map((b) => ({ key: `bucket:${b.reason}`, label: BUCKET_LABEL[b.reason], value: b.total })),
      ].sort((a, b) => b.value - a.value)
    : [];

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <Link to={`/dashboard?fy=${encodeURIComponent(fy)}`} className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Back to annual overview
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{name} Sales Performance</h1>
          <p className="mt-1 text-sm text-muted">
            {monthLong(ym)} · {fy} · every figure is filtered to sales dated in this month
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={!hasPrev} onClick={() => navigate(`/months/${prevYm}`)}>
            <ChevronLeft className="h-4 w-4" aria-hidden /> {monthShort(prevYm)}
          </Button>
          <Button variant="outline" size="sm" disabled={!hasNext} onClick={() => navigate(`/months/${nextYm}`)}>
            {monthShort(nextYm)} <ChevronRight className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </div>

      <Card className="p-3 sm:p-4">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">{fy} · choose a month</p>
        {year.isLoading ? <Skeleton className="h-11 w-full" /> : <MonthStrip points={points} selected={ym} onSelect={(m) => navigate(`/months/${m}`)} />}
      </Card>

      {month.isError && !month.data ? (
        <ErrorState message={friendlyError(month.error)} onRetry={() => month.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3 2xl:grid-cols-6">
            <KpiCard
              index={0}
              highlight
              loading={loading}
              icon={IndianRupee}
              label={`${name} revenue`}
              numeric={t ? revenue : null}
              format={formatInrShort}
              delta={{ pct: pct(revenue, prev?.inr), label: prevLabel }}
              sub={formatMoney(revenue, 'INR')}
            />
            <KpiCard
              index={1}
              loading={loading}
              icon={ClipboardList}
              label="Total orders"
              numeric={t ? orders : null}
              format={(v) => formatNumber(Math.round(v))}
              delta={{ pct: pct(orders, prev?.records), label: prevLabel }}
              sub="Sheet transaction rows"
            />
            <KpiCard index={2} loading={loading} icon={Building} label="Active clients" numeric={t ? Number(t.hospitals) : null} format={(v) => formatNumber(Math.round(v))} sub="Distinct hospitals billed" />
            <KpiCard
              index={3}
              loading={loading}
              icon={ReceiptText}
              label="Average order value"
              numeric={t && orders ? revenue / orders : null}
              value={t && !orders ? '—' : undefined}
              format={formatInrShort}
              delta={{ pct: prev && prev.records && orders ? pct(revenue / orders, prev.inr / prev.records) : null, label: prevLabel }}
              sub="Revenue ÷ orders"
            />
            <KpiCard index={4} loading={loading} icon={Pill} label="Products sold" numeric={t ? Number(t.products) : null} format={(v) => formatNumber(Math.round(v))} sub="Distinct product names" />
            <KpiCard index={5} loading={loading} icon={Stethoscope} label="Prescribing doctors" numeric={t ? Number(t.doctors) : null} format={(v) => formatNumber(Math.round(v))} sub="Distinct doctor names" />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <DailyTrend ym={ym} />

            <ChartCard
              title="Team performance"
              description="Own + HO sales credited to each manager · click a bar to drill down"
              loading={!hier.model}
              empty={!!hier.model && !team.length}
              height={Math.max(240, team.length * 38)}
              table={{ columns: ['Manager', 'Revenue'], rows: team.map((m) => [m.label, formatMoney(m.value, 'INR')]) }}
            >
              <ComparisonBars
                items={team}
                onSelect={(k) => {
                  if (!k.startsWith('bucket:')) navigate(`/performance/drill?${new URLSearchParams({ m: k, fy: String(fyStart), month: `${ym}-01` })}`);
                }}
              />
            </ChartCard>

            <ChartCard
              title="Revenue distribution by product"
              description="Share of the month’s revenue (top 7 + other)"
              loading={loading}
              empty={empty}
              height={280}
              table={month.data ? breakdownTable(month.data.by_product, 'inr_value', 'Product') : undefined}
            >
              {month.data && <ContributionDonut rows={month.data.by_product} metric="inr_value" />}
            </ChartCard>
            <ChartCard
              title="Product-wise revenue"
              description="Ranked by revenue · click a product to see its orders"
              loading={loading}
              empty={empty}
              height={Math.max(260, Math.min(10, month.data?.by_product.length ?? 0) * 34)}
              table={month.data ? breakdownTable(month.data.by_product, 'inr_value', 'Product') : undefined}
            >
              {month.data && (
                <BreakdownBars rows={month.data.by_product.slice(0, 10)} metric="inr_value" color="#2563eb" onSelect={(k) => navigate(`/sales?month=${ym}&product=${encodeURIComponent(k)}`)} />
              )}
            </ChartCard>

            <ChartCard
              title="Client-wise revenue"
              description="Top hospitals by revenue · click a client to see its orders"
              loading={loading}
              empty={empty}
              height={Math.max(260, Math.min(10, month.data?.by_hospital.length ?? 0) * 34)}
              table={month.data ? breakdownTable(month.data.by_hospital, 'inr_value', 'Hospital') : undefined}
            >
              {month.data && (
                <BreakdownBars rows={month.data.by_hospital.slice(0, 10)} metric="inr_value" color="#14b8a6" onSelect={(k) => navigate(`/sales?month=${ym}&hospital=${encodeURIComponent(k)}`)} />
              )}
            </ChartCard>

            <ChartCard
              className="xl:col-span-2"
              title="Place-of-sale revenue"
              description="From the sheet’s Place of sale column (cities / states)"
              loading={loading}
              empty={empty}
              height={Math.max(240, Math.min(10, month.data?.by_place.length ?? 0) * 34)}
              table={month.data ? breakdownTable(month.data.by_place, 'inr_value', 'Place of sale') : undefined}
            >
              {month.data && <BreakdownBars rows={month.data.by_place.slice(0, 10)} metric="inr_value" color="#8b5cf6" onSelect={(k) => navigate(`/sales?month=${ym}&place=${encodeURIComponent(k)}`)} />}
            </ChartCard>

          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            <RankTable
              title="Sales representative details"
              description="Ikris Manager Involved column"
              keyLabel="Manager"
              rows={month.data?.by_manager ?? []}
              total={revenue}
              loading={loading}
              hrefFor={(k) => `/sales?month=${ym}&manager=${encodeURIComponent(k)}`}
            />
            <RankTable
              title="Client transactions"
              description="Hospitals billed this month"
              keyLabel="Client"
              rows={month.data?.by_hospital ?? []}
              total={revenue}
              loading={loading}
              hrefFor={(k) => `/sales?month=${ym}&hospital=${encodeURIComponent(k)}`}
            />
            <RankTable
              title="Product sales"
              description="Products sold this month"
              keyLabel="Product"
              rows={month.data?.by_product ?? []}
              total={revenue}
              loading={loading}
              hrefFor={(k) => `/sales?month=${ym}&product=${encodeURIComponent(k)}`}
            />
          </div>

          <OrderDetails ym={ym} />
        </>
      )}
    </div>
  );
}
