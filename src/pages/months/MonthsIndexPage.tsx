import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays } from 'lucide-react';
import { ChartCard } from '@/components/dashboard/charts';
import { MonthlyRevenueChart, fyStartOf, fyText, useFyMonthPoints } from '@/components/sales/monthly';
import { Card, PageHeader } from '@/components/ui/card';
import { ErrorState, Skeleton } from '@/components/ui/feedback';
import { Select } from '@/components/ui/form';
import { useDashboard, useFilterOptions } from '@/hooks/useData';
import { fyOf } from '@/lib/filters';
import { friendlyError } from '@/lib/errors';
import { formatInrShort, formatMoney, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Annual month-by-month overview; every month opens its own dashboard. */
export function MonthsIndexPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const options = useFilterOptions();
  const fy = params.get('fy') || fyOf(new Date());
  const fyStart = Number(fy.match(/\d{4}/)?.[0] ?? fyStartOf(new Date().toISOString().slice(0, 7)));
  const { data, isLoading, isError, error, refetch } = useDashboard({ fy });
  const points = useFyMonthPoints(data?.monthly, fyStart);
  const total = points.reduce((s, p) => s + p.inr, 0);
  const best = Math.max(0, ...points.map((p) => p.inr));
  const fyList = [...new Set([fyOf(new Date()), ...(options.data?.financial_years ?? [])])].sort().reverse();

  return (
    <div>
      <PageHeader
        title="Monthly Performance"
        description={`${fyText(fyStart)} (1 Apr – 31 Mar). Click any month to open its detailed sales dashboard.`}
        actions={
          <label className="flex items-center gap-2 text-xs text-muted">
            Financial year
            <Select value={fy} onChange={(e) => setParams({ fy: e.target.value }, { replace: true })} className="h-9 w-36">
              {fyList.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </Select>
          </label>
        }
      />

      {isError && !data ? (
        <ErrorState message={friendlyError(error)} onRetry={() => refetch()} />
      ) : (
        <>
          <ChartCard
            title="Monthly revenue performance"
            description={`Revenue per month with month-on-month growth · ${formatMoney(total, 'INR')} in ${fyText(fyStart)} · click a bar to drill down`}
            loading={isLoading && !data}
            height={340}
            table={{
              columns: ['Month', 'Revenue', 'Orders', 'MoM growth'],
              rows: points.map((p) => [p.long, formatMoney(p.inr, 'INR'), p.records, p.growth === null ? '—' : `${p.growth.toFixed(1)}%`]),
            }}
          >
            <MonthlyRevenueChart points={points} onSelect={(ym) => navigate(`/months/${ym}`)} />
          </ChartCard>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {isLoading && !data
              ? Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)
              : points.map((p) => {
                  const share = total ? (p.inr / total) * 100 : 0;
                  return (
                    <button
                      key={p.ym}
                      type="button"
                      disabled={!p.hasData}
                      onClick={() => navigate(`/months/${p.ym}`)}
                      className="group text-left disabled:cursor-not-allowed"
                      title={p.hasData ? `Open ${p.long} dashboard` : `${p.long}: no sales recorded`}
                    >
                      <Card className={cn('h-full p-4 transition-[box-shadow,border-color]', p.hasData ? 'group-hover:border-brand/40 group-hover:shadow-lift' : 'opacity-55')}>
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                            <CalendarDays className="h-4 w-4 text-brand" aria-hidden /> {p.long}
                          </span>
                          {p.hasData && <ArrowRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden />}
                        </div>
                        <p className="tabular mt-3 text-xl font-semibold text-ink">{p.hasData ? formatInrShort(p.inr) : 'No sales'}</p>
                        <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                          <span>{p.hasData ? `${formatNumber(p.records)} orders · ${share.toFixed(1)}% of FY` : 'Nothing recorded in the sheet'}</span>
                          {p.growth !== null && (
                            <span className={cn('inline-flex items-center gap-0.5 font-semibold', p.growth >= 0 ? 'text-[#15803d]' : 'text-[#b91c1c]')}>
                              {p.growth >= 0 ? <ArrowUpRight className="h-3 w-3" aria-hidden /> : <ArrowDownRight className="h-3 w-3" aria-hidden />}
                              {Math.abs(p.growth).toFixed(1)}%
                            </span>
                          )}
                        </div>
                        {p.hasData && (
                          <div className="mt-2 h-1 overflow-hidden rounded-full bg-brand-50">
                            <div className="h-full rounded-full bg-brand" style={{ width: `${best ? (p.inr / best) * 100 : 0}%` }} />
                          </div>
                        )}
                      </Card>
                    </button>
                  );
                })}
          </div>
        </>
      )}
    </div>
  );
}
