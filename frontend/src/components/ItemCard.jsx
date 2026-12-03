import { URGENCY } from '../constants.js';
import {
  formatCountdown,
  formatExpiryDate,
  formatQuantity,
  getUrgency,
} from '../utils/format.js';
import { CheckIcon, ClockIcon, PackageIcon, TrashIcon, XIcon } from './icons.jsx';

const EXPIRY_TINT = {
  expired: 'bg-red-50/80 text-red-900',
  expiring_soon: 'bg-amber-50/80 text-amber-900',
  fresh: 'bg-emerald-50/60 text-emerald-900',
  archived: 'bg-stone-100/80 text-stone-700',
};

export default function ItemCard({ item, busy, onStatusChange, onDelete }) {
  const urgency = getUrgency(item);
  const style = URGENCY[urgency];
  const archivedLabel = item.status === 'consumed' ? 'Consumed' : 'Wasted';
  const badgeLabel = urgency === 'archived' ? archivedLabel : style.label;
  const isConsumed = item.status === 'consumed';
  const isWasted = item.status === 'wasted';

  const actionClass =
    'inline-flex min-h-[44px] w-full sm:w-auto sm:min-w-[96px] items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45';

  return (
    <article
      aria-labelledby={`item-title-${item._id}`}
      aria-busy={busy}
      className={`surface flex animate-fade-up flex-col gap-3 border-l-4 p-4 transition hover:-translate-y-0.5 hover:shadow-md sm:flex-row sm:items-center sm:justify-between ${style.border}`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2 sm:justify-start sm:gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.06em] ring-1 ring-inset ${style.badge}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
            {badgeLabel}
          </span>
          <span className="pt-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-stone-500">
            {item.category}
          </span>
        </div>

        <h3
          id={`item-title-${item._id}`}
          className="mt-2.5 line-clamp-2 text-base font-semibold leading-snug text-ink"
        >
          {item.name}
        </h3>

        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-stone-500">
          <PackageIcon className="h-3.5 w-3.5 text-stone-400" />
          {formatQuantity(item.quantity, item.unit)}
        </p>

        <div
          className={`mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl px-3 py-2 ${EXPIRY_TINT[urgency]}`}
        >
          <ClockIcon className={`h-4 w-4 shrink-0 ${style.icon}`} />
          <span className="text-xs font-semibold">{formatCountdown(item)}</span>
          <span className="ml-auto text-[10px] font-medium text-stone-500">
            {formatExpiryDate(item.expiryDate)}
          </span>
        </div>
      </div>

      <div className="flex w-full flex-col gap-2 border-t border-stone-100 pt-3 sm:w-auto sm:min-w-[220px] sm:border-t-0 sm:pt-0">
        <button
          type="button"
          className={`${actionClass} border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-300 hover:bg-emerald-100`}
          onClick={() => onStatusChange(item._id, 'consumed')}
          disabled={busy || isConsumed}
          aria-label={`Mark ${item.name} as consumed`}
        >
          <CheckIcon className="h-3.5 w-3.5" />
          Consumed
        </button>
        <button
          type="button"
          className={`${actionClass} border-amber-200 bg-amber-50 text-amber-800 hover:border-amber-300 hover:bg-amber-100`}
          onClick={() => onStatusChange(item._id, 'wasted')}
          disabled={busy || isWasted}
          aria-label={`Mark ${item.name} as wasted`}
        >
          <XIcon className="h-3.5 w-3.5" />
          Wasted
        </button>
        <button
          type="button"
          className={`${actionClass} border-red-200 bg-white text-red-600 hover:border-red-300 hover:bg-red-50`}
          onClick={() => onDelete(item)}
          disabled={busy}
          aria-label={`Delete ${item.name}`}
        >
          <TrashIcon className="h-3.5 w-3.5" />
          Delete
        </button>
      </div>
    </article>
  );
}
