import { BasketIcon, HistoryIcon, SearchIcon } from './icons.jsx';

export default function EmptyState({ view, hasFilters, onClearFilters }) {
  let Icon = BasketIcon;
  let title = 'Your pantry is empty';
  let description = 'Use the form to log your first item and ShelfLife will start tracking its freshness.';

  if (hasFilters) {
    Icon = SearchIcon;
    title = 'No items match those filters';
    description = 'Try a different search term or category — the item may still be in your pantry.';
  } else if (view === 'history') {
    Icon = HistoryIcon;
    title = 'No history yet';
    description = 'Items you mark as consumed or wasted will show up here, along with your food-saved score.';
  }

  return (
    <div className="surface flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100 text-stone-400">
        <Icon className="h-7 w-7" />
      </div>
      <h3 className="mt-4 font-display text-xl font-semibold text-ink">{title}</h3>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-stone-500">{description}</p>

      {hasFilters && (
        <button
          type="button"
          onClick={onClearFilters}
          className="mt-5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 transition hover:bg-stone-50"
        >
          Clear filters
        </button>
      )}
    </div>
  );
}
