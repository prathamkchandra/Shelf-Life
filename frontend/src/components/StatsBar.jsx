import { formatPercent } from '../utils/format.js';
import { ClockIcon, LeafIcon, PackageIcon } from './icons.jsx';

const SKELETON_KEYS = ['active', 'expiring', 'saved'];

function StatSkeleton() {
  return (
    <div className="surface p-5">
      <div className="h-10 w-10 animate-pulse rounded-xl bg-stone-100" />
      <div className="mt-4 h-8 w-20 animate-pulse rounded bg-stone-100" />
      <div className="mt-2 h-3 w-32 animate-pulse rounded bg-stone-100" />
    </div>
  );
}

export default function StatsBar({ stats, loading }) {
  if (loading && !stats) {
    return (
      <section
        aria-label="Pantry summary"
        aria-busy="true"
        className="grid gap-3 sm:grid-cols-3"
      >
        <span className="sr-only">Loading pantry summary</span>
        {SKELETON_KEYS.map((key) => (
          <StatSkeleton key={key} />
        ))}
      </section>
    );
  }

  const safeStats = stats ?? {
    activeCount: 0,
    consumedCount: 0,
    wastedCount: 0,
    expiringSoonCount: 0,
    saveRate: 100,
  };

  const resolvedCount = safeStats.consumedCount + safeStats.wastedCount;
  const saveRate = Math.min(100, Math.max(0, safeStats.saveRate));
  const expiringTone =
    safeStats.expiringSoonCount > 0
      ? 'bg-amber-50 text-amber-700 ring-amber-200'
      : 'bg-emerald-50 text-emerald-700 ring-emerald-200';

  return (
    <section aria-label="Pantry summary" aria-busy={loading} className="grid gap-3 sm:grid-cols-3">
      <div className="surface p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
            <PackageIcon />
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-500">
            Pantry
          </span>
        </div>
        <p className="mt-4 font-display text-4xl font-semibold leading-none text-ink">
          {safeStats.activeCount}
        </p>
        <h2 className="mt-2 text-sm font-semibold text-stone-700">Active items</h2>
        <p className="mt-1 text-xs text-stone-500">In your pantry right now</p>
      </div>

      <div className="surface p-5">
        <div className="flex items-start justify-between gap-3">
          <div className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ${expiringTone}`}>
            <ClockIcon />
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-500">
            Attention
          </span>
        </div>
        <p className="mt-4 font-display text-4xl font-semibold leading-none text-ink">
          {safeStats.expiringSoonCount}
        </p>
        <h2 className="mt-2 text-sm font-semibold text-stone-700">Expiring soon</h2>
        <p className="mt-1 text-xs text-stone-500">
          {safeStats.expiringSoonCount > 0
            ? 'Expired or due within 3 days'
            : 'Nothing urgent — nice work'}
        </p>
      </div>

      <div className="surface p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
            <LeafIcon />
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-500">
            Score
          </span>
        </div>
        <p className="mt-4 font-display text-4xl font-semibold leading-none text-ink">
          {formatPercent(safeStats.saveRate)}
        </p>
        <h2 className="mt-2 text-sm font-semibold text-stone-700">Food saved</h2>
        <div
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-stone-100"
          role="progressbar"
          aria-label="Food saved rate"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(saveRate)}
        >
          <div
            className="h-full rounded-full bg-emerald-600 transition-all duration-500"
            style={{ width: `${saveRate}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-stone-500">
          {resolvedCount === 0
            ? 'No items resolved yet'
            : `${safeStats.consumedCount} consumed · ${safeStats.wastedCount} wasted`}
        </p>
      </div>
    </section>
  );
}
