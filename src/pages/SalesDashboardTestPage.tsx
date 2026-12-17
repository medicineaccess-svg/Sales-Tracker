import { useMemo, useState, type ReactNode } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  Treemap,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, BarChart3, CalendarDays, Filter, FilterX, IndianRupee, Layers, Package, PieChart as PieIcon, ReceiptText, ShoppingCart, Trophy, Users } from 'lucide-react';
import { useDashboard, useFilterOptions, usePerformance, useReport } from '@/hooks/useData';
import { fyOf, fyRange, monthRange, type SalesFilters } from '@/lib/filters';
import { formatInrShort, formatMoney, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

/*
 * Test-only "purple" sales dashboard, modelled on a slicer-style Excel dashboard.
 * Reads the same live data and filters as the rest of the app; it adds one page and changes nothing else.
 * There is no profit/cost column in the sheet, so the profit tiles of the reference become orders and average order value.
 */

// Brand palette (same as the app: sidebar blue #226192, accent orange #EF8557)
const YELLOW = '#f6a782'; // light brand orange for labels on blue (AA for bold text)
const PIE = ['#ef8557', '#5d9be0', '#1f9e86', '#c98a00', '#a78bdb'];
const TREE = ['#ef8557', '#5d9be0', '#1f9e86', '#c98a00', '#7652c7', '#b4532b', '#3f86c4', '#8f8a80'];
const MONTHS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];

type Channel = NonNullable<SalesFilters['channel']>;
const CHANNELS: { key: Channel; label: string; short: string }[] = [
  { key: 'individual', label: 'Direct (Manager)', short: 'Direct' },
  { key: 'ho', label: 'HO', short: 'HO' },
  { key: 'ho_third_party', label: 'HO Third Party', short: 'HO 3rd Party' },
];
const channelLabel = (c: string) => CHANNELS.find((x) => x.key === c)?.label ?? 'Unassigned';

const fyStart = (fy: string) => Number(fy.match(/\d{4}/)?.[0]);
const monthOfIndex = (fy: string, i: number) => {
  const y = fyStart(fy) + (i >= 9 ? 1 : 0);
  return `${y}-${String(((i + 3) % 12) + 1).padStart(2, '0')}`;
};

function Panel({ title, icon: Icon, children, className, right }: { title?: string; icon?: typeof BarChart3; children: ReactNode; className?: string; right?: ReactNode }) {
  return (
    <section
      className={cn(
        'min-w-0 rounded-xl border border-white/15 bg-white/[0.07] p-3 shadow-[0_8px_24px_-12px_rgba(8,24,40,0.6)] backdrop-blur-sm sm:p-4',
        className,
      )}
    >
      {title && (
        <header className="mb-2 flex items-center justify-between gap-2 border-b border-white/15 pb-2">
          <h2 className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-wide text-white">
            {Icon && <Icon className="h-4 w-4 text-white/80" aria-hidden />} {title}
          </h2>
          {right}
        </header>
      )}
      {children}
    </section>
  );
}

function SlicerButton({ active, children, onClick, disabled, title }: { active: boolean; children: ReactNode; onClick: () => void; disabled?: boolean; title?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      title={title}
      className={cn(
        'truncate rounded-[4px] border px-2 py-[3px] text-left text-[11px] font-semibold shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40',
        active ? 'border-[#ef8557] bg-[#ef8557] text-[#2b1306]' : 'border-white bg-white text-[#133a58] hover:bg-[#fdf0ea]',
      )}
    >
      {children}
    </button>
  );
}

function SlicerHeader({ label, onClear, active }: { label: string; onClear: () => void; active: boolean }) {
  return (
    <div className="mb-1.5 flex items-center justify-between">
      <span className="text-[13px] font-bold text-white">{label}</span>
      <button
        type="button"
        onClick={onClear}
        disabled={!active}
        className="rounded p-0.5 text-white/70 hover:bg-white/10 hover:text-white disabled:opacity-40"
        aria-label={`Clear ${label} filter`}
        title={`Clear ${label} filter`}
      >
        {active ? <FilterX className="h-3.5 w-3.5" /> : <Filter className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

function Kpi({ label, value, sub, icon: Icon, loading }: { label: string; value: string; sub?: string; icon: typeof IndianRupee; loading?: boolean }) {
  return (
    <Panel className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[12px] font-bold uppercase tracking-wide" style={{ color: YELLOW }}>
          {label}
        </p>
        <p className="tabular mt-1 whitespace-nowrap text-[22px] font-extrabold leading-tight text-white 2xl:text-[26px]">{loading ? '…' : value}</p>
        {sub && <p className="mt-0.5 truncate text-[11px] text-white/65">{sub}</p>}
      </div>
      <Icon className="h-8 w-8 shrink-0 text-white/90" strokeWidth={1.6} aria-hidden />
    </Panel>
  );
}

function Ribbon({ title, name, value, sub, icon: Icon, loading }: { title: string; name: string; value: string; sub?: string; icon: typeof Trophy; loading?: boolean }) {
  return (
    <div
      className="relative flex min-h-[190px] flex-col items-center bg-gradient-to-b from-[#2f74aa] to-[#194a6f] px-3 pb-10 pt-3 text-center shadow-lg"
      style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 86%, 0 100%)' }}
    >
      <div className="flex w-full flex-1 flex-col items-center rounded-sm border border-dashed border-white/50 px-2 pb-6 pt-2">
        <p className="text-[12px] font-extrabold uppercase leading-tight" style={{ color: YELLOW }}>
          {title}
        </p>
        <p className="mt-2 line-clamp-2 text-[12px] font-medium text-white/90" title={name}>
          {loading ? '…' : name}
        </p>
        {sub && <p className="mt-1 text-[12px] font-bold text-white">{sub}</p>}
        <p className="tabular mt-1 text-lg font-extrabold text-white">{loading ? '' : value}</p>
        <Icon className="mt-auto h-8 w-8 text-white/90" strokeWidth={1.6} aria-hidden />
      </div>
    </div>
  );
}

const tipBox = 'rounded-md border border-white/20 bg-[#133a58]/95 px-3 py-2 text-xs text-white shadow-lg';

function Empty({ text = 'No sales for this selection' }: { text?: string }) {
  return <div className="flex h-full min-h-24 items-center justify-center text-xs text-white/60">{text}</div>;
}

export function SalesDashboardTestPage() {
  const options = useFilterOptions();
  const [fy, setFy] = useState(() => fyOf(new Date()));
  const [month, setMonth] = useState<string | undefined>();
  const [channel, setChannel] = useState<Channel | undefined>();
  const [zone, setZone] = useState<string | undefined>();

  const fyList = useMemo(() => [...new Set([fyOf(new Date()), ...(options.data?.financial_years ?? [])])].sort(), [options.data]);
  const filters: SalesFilters = { fy, month, channel, zone };
  const main = useDashboard(filters, 100);
  const year = useDashboard({ fy, channel, zone }, 1);
  const daily = useReport('day', filters);
  const range = month ? monthRange(month) : fyRange(fy);
  const perf = usePerformance(range ? { date_from: range.from, date_to: range.to } : {});

  const t = main.data?.totals;
  const loading = main.isLoading && !main.data;
  const revenue = Number(t?.inr_value ?? 0);
  const orders = Number(t?.records ?? 0);

  // Monthly bars for the whole financial year (Apr → Mar); the label is each month's share of the year.
  const monthly = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of year.data?.monthly ?? []) map.set(m.month, (map.get(m.month) ?? 0) + (Number(m.inr_value) || 0));
    const total = [...map.values()].reduce((a, b) => a + b, 0);
    return MONTHS.map((label, i) => {
      const ym = monthOfIndex(fy, i);
      const inr = map.get(ym) ?? 0;
      return { label, ym, inr, share: total && inr ? `${Math.round((inr / total) * 100)}%` : '' };
    });
  }, [year.data, fy]);

  const products = useMemo(() => [...(main.data?.by_product ?? [])].sort((a, b) => Number(b.inr_value) - Number(a.inr_value)), [main.data]);

  // Donuts come from the performance facts so the chart of a slicer still shows every option, as in Excel.
  const facts = perf.data?.facts ?? [];
  const byChannel = useMemo(() => {
    const m = new Map<string, number>();
    for (const f of facts) if (!zone || f.zone === zone) m.set(f.channel, (m.get(f.channel) ?? 0) + (Number(f.inr) || 0));
    return [...m.entries()].filter(([, v]) => v > 0).map(([k, v]) => ({ key: k, name: channelLabel(k), value: v }));
  }, [facts, zone]);
  const zones = useMemo(() => {
    const m = new Map<string, number>();
    for (const f of facts) if (!channel || f.channel === channel) m.set(f.zone ?? 'No zone', (m.get(f.zone ?? 'No zone') ?? 0) + (Number(f.inr) || 0));
    return [...m.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ key: k, name: k, value: v }));
  }, [facts, channel]);
  const zoneOptions = useMemo(() => [...new Set(facts.map((f) => f.zone).filter((z): z is string => !!z))].sort(), [facts]);
  const pieTotal = (rows: { value: number }[]) => rows.reduce((s, r) => s + r.value, 0);

  const dailyPoints = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of daily.data ?? []) if (/^\d{4}-\d{2}-\d{2}$/.test(r.sort_key)) m.set(r.sort_key, (m.get(r.sort_key) ?? 0) + (Number(r.inr_value) || 0));
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([d, v]) => ({ d, label: month ? String(Number(d.slice(8))) : `${d.slice(8)}/${d.slice(5, 7)}`, inr: v }));
  }, [daily.data, month]);

  const managers = useMemo(
    () => (main.data?.by_manager ?? []).filter((m) => Number(m.inr_value) > 0).map((m) => ({ name: m.key, size: Number(m.inr_value) })),
    [main.data],
  );
  const topProduct = products[0];
  const topClient = main.data?.by_hospital[0];
  const anyFilter = !!(month || channel || zone);
  const period = month ? `${MONTHS[(Number(month.slice(5)) + 8) % 12]} ${month.slice(0, 4)}` : fy;

  return (
    <div className="rounded-2xl bg-gradient-to-br from-[#133a58] via-[#1d557f] to-[#226192] p-3 text-white shadow-lg sm:p-5">
      <p className="mb-3 inline-flex items-center gap-1.5 rounded-md bg-[#ef8557] px-2 py-1 text-[11px] font-bold text-[#2b1306]">
        TEST VERSION · not on the live dashboard · live NPP sheet data
      </p>

      {/* Title + slicers */}
      <div className="grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Panel className="flex items-center gap-4">
          <BarChart3 className="h-12 w-12 shrink-0 text-white" strokeWidth={1.5} aria-hidden />
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold uppercase tracking-wide text-white sm:text-[30px]">Sales Dashboard</h1>
            <p className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: YELLOW }}>
              Ikris Pharma Network · Named Patient Program
            </p>
          </div>
        </Panel>
        <Panel className="grid gap-3 sm:grid-cols-2">
          <div>
            <SlicerHeader label="Sale Type" active={!!channel} onClear={() => setChannel(undefined)} />
            <div className="grid grid-cols-3 gap-1.5">
              {CHANNELS.map((c) => (
                <SlicerButton key={c.key} active={channel === c.key} onClick={() => setChannel(channel === c.key ? undefined : c.key)} title={c.label}>
                  {c.short}
                </SlicerButton>
              ))}
            </div>
          </div>
          <div>
            <SlicerHeader label="Zone" active={!!zone} onClear={() => setZone(undefined)} />
            <div className="grid grid-cols-3 gap-1.5">
              {zoneOptions.map((z) => (
                <SlicerButton key={z} active={zone === z} onClick={() => setZone(zone === z ? undefined : z)} title={z}>
                  {z.replace(/ zone$/i, '')}
                </SlicerButton>
              ))}
              {!zoneOptions.length && <span className="text-[11px] text-white/60">Loading zones…</span>}
            </div>
          </div>
        </Panel>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[150px_minmax(0,1fr)] xl:grid-cols-[150px_minmax(0,1fr)_300px]">
        {/* Year + month slicers */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1 lg:content-start">
          <Panel>
            <SlicerHeader label="Year" active={false} onClear={() => undefined} />
            <div className="grid gap-1.5">
              {fyList.map((f) => (
                <SlicerButton
                  key={f}
                  active={fy === f}
                  onClick={() => {
                    setFy(f);
                    setMonth(undefined);
                  }}
                >
                  {f}
                </SlicerButton>
              ))}
            </div>
          </Panel>
          <Panel>
            <SlicerHeader label="Month" active={!!month} onClear={() => setMonth(undefined)} />
            <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-1">
              {monthly.map((m) => (
                <SlicerButton key={m.ym} active={month === m.ym} disabled={!m.inr && month !== m.ym} onClick={() => setMonth(month === m.ym ? undefined : m.ym)} title={m.inr ? formatMoney(m.inr, 'INR') : 'No sales'}>
                  {m.label}
                </SlicerButton>
              ))}
            </div>
          </Panel>
        </div>

        {/* Centre */}
        <div className="grid min-w-0 content-start gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <Kpi label="Total Sale" value={formatInrShort(revenue)} sub={`${formatMoney(revenue, 'INR')} · ${period}`} icon={IndianRupee} loading={loading} />
          </div>
          <div className="md:col-span-4">
            <Kpi label="Total Orders" value={formatNumber(orders)} sub={`${formatNumber(Number(t?.hospitals ?? 0))} clients · ${formatNumber(Number(t?.products ?? 0))} products`} icon={ShoppingCart} loading={loading} />
          </div>
          <div className="md:col-span-4">
            <Kpi label="Avg Order Value" value={orders ? formatInrShort(revenue / orders) : '—'} sub="Total sale ÷ orders" icon={ReceiptText} loading={loading} />
          </div>

          <Panel title="Monthly" icon={CalendarDays} className="md:col-span-7" right={<span className="text-[11px] text-white/70">% = share of year · click a bar</span>}>
            <div className="h-64">
              {year.data && !monthly.some((m) => m.inr) ? (
                <Empty />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthly} margin={{ top: 6, right: 4, left: -6, bottom: 0 }}>
                    <defs>
                      <linearGradient id="pdBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#c85a2c" />
                        <stop offset="100%" stopColor="#f6a782" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.12)" vertical={false} />
                    <XAxis dataKey="label" interval={0} tick={{ fill: '#fff', fontSize: 10 }} tickLine={false} axisLine={{ stroke: 'rgba(255,255,255,0.3)' }} />
                    <YAxis tick={{ fill: '#fff', fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(v) => formatInrShort(v).replace('₹', '')} width={52} />
                    <Tooltip
                      cursor={{ fill: 'rgba(255,255,255,0.08)' }}
                      content={({ active, payload }) =>
                        active && payload?.length ? (
                          <div className={tipBox}>
                            <p className="font-bold">{(payload[0].payload as (typeof monthly)[number]).label}</p>
                            <p>{formatMoney(Number(payload[0].value), 'INR')}</p>
                          </div>
                        ) : null
                      }
                    />
                    <Bar dataKey="inr" radius={[3, 3, 0, 0]} cursor="pointer" onClick={(_, i) => monthly[i]?.inr && setMonth(month === monthly[i].ym ? undefined : monthly[i].ym)}>
                      {monthly.map((m) => (
                        <Cell key={m.ym} fill={!month || month === m.ym ? 'url(#pdBar)' : 'rgba(255,255,255,0.25)'} />
                      ))}
                      <LabelList dataKey="share" position="insideTop" angle={-90} offset={14} style={{ fill: '#fff', fontSize: 9, fontWeight: 700 }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </Panel>

          <Panel title="Product" icon={Package} className="md:col-span-5" right={<span className="text-[11px] text-white/70">{products.length}</span>}>
            <div className="scroll-thin h-64 space-y-1 overflow-y-auto pr-1">
              {loading && <Empty text="Loading…" />}
              {!loading && !products.length && <Empty />}
              {products.map((p) => {
                const w = products[0] ? (Number(p.inr_value) / Number(products[0].inr_value)) * 100 : 0;
                return (
                  <div key={p.key} className="grid grid-cols-[minmax(0,6.5rem)_minmax(0,1fr)_3.4rem] items-center gap-2 text-[11px]" title={`${p.key}: ${formatMoney(p.inr_value, 'INR')} · ${p.records} orders`}>
                    <span className="truncate font-semibold text-white">{p.key}</span>
                    <span className="block h-3.5 rounded-r-sm bg-gradient-to-r from-[#fbdccd] to-[#e5703e]" style={{ width: `${Math.max(3, w)}%` }} />
                    <span className="tabular whitespace-nowrap text-right font-semibold text-white">{formatInrShort(p.inr_value)}</span>
                  </div>
                );
              })}
            </div>
          </Panel>

          <Panel title="Sale Type" icon={PieIcon} className="md:col-span-6">
            <Donut rows={byChannel} total={pieTotal(byChannel)} selected={channel ? channelLabel(channel) : undefined} onSelect={(k) => setChannel(channel === k ? undefined : (k as Channel))} />
          </Panel>

          <Panel title="Zone" icon={Layers} className="md:col-span-6">
            <Donut rows={zones} total={pieTotal(zones)} selected={zone} onSelect={(k) => k !== 'No zone' && setZone(zone === k ? undefined : k)} />
          </Panel>
          <Panel title="Daily" icon={CalendarDays} className="md:col-span-12" right={<span className="text-[11px] text-white/70">{period}</span>}>
            <div className="h-60">
              {daily.isLoading && !daily.data ? (
                <Empty text="Loading…" />
              ) : !dailyPoints.length ? (
                <Empty />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailyPoints} margin={{ top: 8, right: 8, left: -6, bottom: 0 }}>
                    <defs>
                      <linearGradient id="pdArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#ef8557" stopOpacity={0.9} />
                        <stop offset="100%" stopColor="#ef8557" stopOpacity={0.08} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.12)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#fff', fontSize: 10 }} tickLine={false} axisLine={{ stroke: 'rgba(255,255,255,0.3)' }} minTickGap={10} />
                    <YAxis tick={{ fill: '#fff', fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(v) => formatInrShort(v).replace('₹', '')} width={52} />
                    <Tooltip
                      content={({ active, payload }) =>
                        active && payload?.length ? (
                          <div className={tipBox}>
                            <p className="font-bold">{(payload[0].payload as (typeof dailyPoints)[number]).d}</p>
                            <p>{formatMoney(Number(payload[0].value), 'INR')}</p>
                          </div>
                        ) : null
                      }
                    />
                    <Area type="linear" dataKey="inr" stroke="#f6a782" strokeWidth={1.75} fill="url(#pdArea)" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </Panel>

        </div>

        {/* Right column: ribbons + treemap */}
        <div className="grid content-start gap-3 lg:col-span-2 lg:grid-cols-2 xl:col-span-1 xl:grid-cols-1">
          <div className="grid grid-cols-2 gap-3">
            <Ribbon title="Top Product" name={topProduct?.key ?? '—'} sub={topProduct ? `${topProduct.records} order${topProduct.records === 1 ? '' : 's'}` : undefined} value={topProduct ? formatInrShort(topProduct.inr_value) : ''} icon={Trophy} loading={loading} />
            <Ribbon title="Top Client" name={topClient?.key ?? '—'} sub={topClient ? `${topClient.records} order${topClient.records === 1 ? '' : 's'}` : undefined} value={topClient ? formatInrShort(topClient.inr_value) : ''} icon={Award} loading={loading} />
          </div>
          <Panel title="Manager" icon={Users} right={<span className="text-[11px] text-white/70">sheet “Manager” column</span>}>
            <div className="h-[420px]">
              {!managers.length ? (
                <Empty text={loading ? 'Loading…' : undefined} />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <Treemap data={managers} dataKey="size" nameKey="name" stroke="#194a6f" isAnimationActive={false} content={<TreeCell />}>
                    <Tooltip
                      content={({ active, payload }) =>
                        active && payload?.length ? (
                          <div className={tipBox}>
                            <p className="font-bold">{String(payload[0].payload.name)}</p>
                            <p>{formatMoney(Number(payload[0].value), 'INR')}</p>
                          </div>
                        ) : null
                      }
                    />
                  </Treemap>
                </ResponsiveContainer>
              )}
            </div>
          </Panel>
        </div>
      </div>

      {anyFilter && (
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={() => {
              setMonth(undefined);
              setChannel(undefined);
              setZone(undefined);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-xs font-bold text-[#133a58] hover:bg-[#fdf0ea]"
          >
            <FilterX className="h-3.5 w-3.5" /> Clear all filters
          </button>
        </div>
      )}
      {main.isError && <p className="mt-3 rounded-md bg-red-600/80 px-3 py-2 text-xs">Could not load sales data. Please refresh the page.</p>}
    </div>
  );
}

function Donut({ rows, total, selected, onSelect }: { rows: { key: string; name: string; value: number }[]; total: number; selected?: string; onSelect: (key: string) => void }) {
  if (!rows.length) return <Empty />;
  return (
    <div>
      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey="value" nameKey="name" innerRadius="42%" outerRadius="88%" stroke="#194a6f" strokeWidth={2} isAnimationActive={false} onClick={(d) => onSelect((d as { key: string }).key)} cursor="pointer"
              label={DonutLabel} labelLine={false}
            >
              {rows.map((r, i) => (
                <Cell key={r.key} fill={PIE[i % PIE.length]} opacity={!selected || selected === r.name ? 1 : 0.35} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <div className={tipBox}>
                    <p className="font-bold">{String(payload[0].name)}</p>
                    <p>
                      {formatMoney(Number(payload[0].value), 'INR')} · {total ? ((Number(payload[0].value) / total) * 100).toFixed(1) : 0}%
                    </p>
                  </div>
                ) : null
              }
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-1 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[10.5px] font-semibold text-white">
        {rows.map((r, i) => (
          <li key={r.key} className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm" style={{ background: PIE[i % PIE.length] }} /> {r.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

const RAD = Math.PI / 180;
function DonutLabel({ cx = 0, cy = 0, midAngle = 0, innerRadius = 0, outerRadius = 0, percent = 0 }: { cx?: number; cy?: number; midAngle?: number; innerRadius?: number; outerRadius?: number; percent?: number }) {
  if (percent < 0.06) return null;
  const r = innerRadius + (outerRadius - innerRadius) / 2;
  return (
    <text x={cx + r * Math.cos(-midAngle * RAD)} y={cy + r * Math.sin(-midAngle * RAD)} fill="#fff" stroke="none" fontSize={11} fontWeight={700} textAnchor="middle" dominantBaseline="central">
      {Math.round(percent * 100)}%
    </text>
  );
}

function TreeCell(props: { x?: number; y?: number; width?: number; height?: number; name?: string; value?: number; index?: number; depth?: number }) {
  const { x = 0, y = 0, width = 0, height = 0, name, value, index = 0, depth } = props;
  const fill = TREE[index % TREE.length];
  if (depth !== 1) return null;
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} fill={fill} stroke="#194a6f" strokeWidth={2} />
      {width > 50 && height > 30 && (
        <>
          <text x={x + 6} y={y + height - 22} fill="#fff" stroke="none" fontSize={11} fontWeight={600}>
            {name}
          </text>
          <text x={x + 6} y={y + height - 8} fill="#fff" stroke="none" fontSize={10}>
            {formatInrShort(value ?? 0)}
          </text>
        </>
      )}
    </g>
  );
}
