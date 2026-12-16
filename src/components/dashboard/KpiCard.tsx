import { useEffect, useRef, useState, type ReactNode } from 'react';
import { animate, motion, useReducedMotion } from 'motion/react';
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/feedback';

/** Counts up from the previous value to `value` using real data; static when reduced motion is on. */
export function AnimatedNumber({ value, format }: { value: number; format: (n: number) => string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  const prev = useRef(reduce ? value : 0);
  useEffect(() => {
    if (reduce) {
      setShown(value);
      prev.current = value;
      return;
    }
    const controls = animate(prev.current, value, {
      duration: 0.9,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setShown(v),
    });
    prev.current = value;
    return () => controls.stop();
  }, [value, reduce]);
  // Screen readers get the final value only, not every frame.
  return (
    <>
      <span aria-hidden>{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}

/** Change versus a comparison period, computed by the caller from real data only. */
export interface KpiDelta {
  /** Percentage change; null when there is nothing to compare against. */
  pct: number | null;
  /** What the change is measured against, e.g. "vs Oct 2026". */
  label: string;
}

function DeltaChip({ delta }: { delta: KpiDelta }) {
  if (delta.pct === null || !Number.isFinite(delta.pct)) {
    return <span className="text-[11px] text-muted">No comparison · {delta.label}</span>;
  }
  const up = delta.pct >= 0;
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px]">
      <span
        className={cn(
          'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold tabular',
          up ? 'bg-emerald-50 text-[#15803d]' : 'bg-red-50 text-[#b91c1c]',
        )}
      >
        <Arrow className="h-3 w-3" aria-hidden />
        {Math.abs(delta.pct).toFixed(1)}%
      </span>
      <span className="text-muted">{delta.label}</span>
    </span>
  );
}

/** Enterprise KPI tile: label, icon, large value, optional real-data comparison. */
export function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  loading,
  index = 0,
  className,
  numeric,
  format,
  highlight,
  delta,
  onClick,
}: {
  label: string;
  value?: ReactNode;
  /** When provided with `format`, the value animates as a counter. */
  numeric?: number | null;
  format?: (n: number) => string;
  /** Emphasise this tile with the primary navy surface. */
  highlight?: boolean;
  sub?: ReactNode;
  icon: LucideIcon;
  loading?: boolean;
  index?: number;
  className?: string;
  delta?: KpiDelta;
  onClick?: () => void;
}) {
  const reduce = useReducedMotion();
  const Comp = onClick ? motion.button : motion.div;
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03, duration: 0.25, ease: 'easeOut' }}
      className={cn(
        'group relative block w-full min-w-0 overflow-hidden rounded-xl border p-3.5 text-left shadow-card transition-[box-shadow,border-color] duration-200 hover:shadow-lift sm:p-5',
        highlight
          ? 'border-transparent bg-gradient-to-br from-[#0b1739] to-[#13245a] text-white'
          : 'border-line bg-card hover:border-[#d5deeb]',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className={cn('text-[12px] font-medium', highlight ? 'text-white/70' : 'text-muted')}>{label}</p>
        <span
          className={cn(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
            highlight ? 'bg-white/10 text-white' : 'bg-brand-50 text-brand',
          )}
        >
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      </div>
      <div className="mt-1.5">
        {loading ? (
          <>
            <Skeleton className="h-7 w-32" />
            <Skeleton className="mt-2 h-3.5 w-40" />
          </>
        ) : (
          <>
            <div className={cn('tabular text-[21px] sm:text-[26px] font-semibold leading-tight tracking-tight', highlight ? 'text-white' : 'text-ink')}>
              {numeric != null && format ? <AnimatedNumber value={numeric} format={format} /> : (value ?? '—')}
            </div>
            {delta && (
              <div className={cn('mt-2', highlight && '[&_.text-muted]:text-white/65')}>
                <DeltaChip delta={delta} />
              </div>
            )}
            {sub && <div className={cn('mt-1.5 text-xs', highlight ? 'text-white/65' : 'text-muted')}>{sub}</div>}
          </>
        )}
      </div>
    </Comp>
  );
}
