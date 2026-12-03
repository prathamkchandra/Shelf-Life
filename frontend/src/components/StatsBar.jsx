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

function StatCard({ asButton, onClick, active, children, className = '' }) {
  const Tag = asButton ? 'button' : 'div';
  return (
    <Tag
      type={asButton ? 'button' : undefined}
      onClick={onClick}
      className={`surface p-5 text-left w-full transition ${asButton ? 'hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none' : ''} ${active ? 'ring-2 ring-emerald-600 ring-offset-2 ring-offset-canvas' : ''} ${className}`}
    >
      {children}
    </Tag>
  );
}

export default function StatsBar({
  stats,
  loading,
  onActiveClick,
  onExpiringClick,
  expiryWindow = 'all',
  showDrillDown = false,
  onExpiryWindowChange,
}) {
  if (loading && !stats) {
    return (
      <section aria-label="Pantry summary" aria-busy="true" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <span className="sr-only">Loading pantry summary</span>
        {SKELETON_KEYS.map((key) => <StatSkeleton key={key} />)}
      </section>
    );
  }

  const safe = stats ?? {
    activeCount: 0, consumedCount: 0, wastedCount: 0,
    expiredCount: 0, expiringTodayCount: 0, expiringTomorrowCount: 0,
    expiringSoonCount: 0, saveRate: 100,
  };
  const resolvedCount = safe.consumedCount + safe.wastedCount;
  const saveRate = Math.min(100, Math.max(0, safe.saveRate));
  const expiringTone = safe.expiringSoonCount > 0
    ? 'bg-amber-50 text-amber-700 ring-amber-200'
    : 'bg-emerald-50 text-emerald-700 ring-emerald-200';

  const drillTabs = [
    { id: 'expired', label: 'Expired', count: safe.expiredCount },
    { id: 'today', label: 'Today', count: safe.expiringTodayCount },
    { id: 'tomorrow', label: 'Tomorrow', count: safe.expiringTomorrowCount },
    { id: 'expiring_soon', label: 'Next 3 Days', count: safe.expiringSoonCount },
  ];

  return (
    <section aria-label="Pantry summary" aria-busy={loading} className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard asButton onClick={onActiveClick} active={!showDrillDown && expiryWindow === 'all'}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
              <PackageIcon />
            </div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-500">Pantry</span>
          </div>
          <p className="mt-4 font-display text-4xl font-semibold leading-none text-ink">{safe.activeCount}</p>
          <h2 className="mt-2 text-sm font-semibold text-stone-700">Active items</h2>
          <p className="mt-1 text-xs text-stone-500">In your pantry right now</p>
        </StatCard>

        <StatCard asButton onClick={onExpiringClick} active={showDrillDown}>
          <div className="flex items-start justify-between gap-3">
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ${expiringTone}`}>
              <ClockIcon />
            </div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-500">Attention</span>
          </div>
          <p className="mt-4 font-display text-4xl font-semibold leading-none text-ink">{safe.expiringSoonCount}</p>
          <h2 className="mt-2 text-sm font-semibold text-stone-700">Expiring soon</h2>
          <p className="mt-1 text-xs text-stone-500">{safe.expiringSoonCount > 0 ? 'Due within the next 3 days' : 'Nothing urgent — nice work'}</p>
        </StatCard>

        <StatCard>
          <div className="flex items-start justify-between gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
              <LeafIcon />
            </div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-500">Score</span>
          </div>
          <p className="mt-4 font-display text-4xl font-semibold leading-none text-ink">{formatPercent(safe.saveRate)}</p>
          <h2 className="mt-2 text-sm font-semibold text-stone-700">Food saved</h2>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-stone-100" role="progressbar" aria-label="Food saved rate" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(saveRate)}>
            <div className="h-full rounded-full bg-emerald-600 transition-all duration-500" style={{ width: `${saveRate}%` }} />
          </div>
          <p className="mt-2 text-xs text-stone-500">
            {resolvedCount === 0 ? 'No items resolved yet' : `${safe.consumedCount} consumed · ${safe.wastedCount} wasted`}
          </p>
        </StatCard>
      </div>

      {showDrillDown && (
        <div className="surface p-3 sm:p-4 animate-fade-up" role="region" aria-label="Expiry drill-down">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-stone-800">Expiry drill-down</p>
              <p className="text-xs text-stone-500">Filter active items by urgency window.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {drillTabs.map((tab) => {
                const active = expiryWindow === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onExpiryWindowChange?.(tab.id)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-emerald-700 bg-emerald-700 text-white'
                        : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:bg-stone-50'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-stone-100 text-stone-600'}`}>
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
