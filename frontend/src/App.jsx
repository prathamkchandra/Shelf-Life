import { useEffect, useMemo, useRef, useState } from 'react';
import { deleteItem, getItems, getStats, updateItem } from './api/itemsApi.js';
import CategoryFilter from './components/CategoryFilter.jsx';
import EmptyState from './components/EmptyState.jsx';
import ItemCard from './components/ItemCard.jsx';
import ItemForm from './components/ItemForm.jsx';
import StatsBar from './components/StatsBar.jsx';
import ViewToggle from './components/ViewToggle.jsx';
import {
  AlertIcon,
  BasketIcon,
  CheckIcon,
  PlusIcon,
  SearchIcon,
  SparkleIcon,
  XIcon,
} from './components/icons.jsx';

const CARD_SKELETON_KEYS = [1, 2, 3, 4, 5, 6];

function ItemCardSkeleton() {
  return (
    <div className="surface border-l-4 border-l-stone-200 p-4">
      <div className="flex items-center justify-between">
        <div className="h-5 w-20 animate-pulse rounded-full bg-stone-100" />
        <div className="h-3 w-14 animate-pulse rounded bg-stone-100" />
      </div>
      <div className="mt-4 h-5 w-3/4 animate-pulse rounded bg-stone-100" />
      <div className="mt-2 h-3 w-16 animate-pulse rounded bg-stone-100" />
      <div className="mt-4 h-9 animate-pulse rounded-xl bg-stone-100" />
      <div className="mt-4 h-8 animate-pulse rounded-lg bg-stone-100" />
    </div>
  );
}

export default function App() {
  const [view, setView] = useState('active');
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [items, setItems] = useState([]);
  const [stats, setStats] = useState(null);
  const [itemsLoading, setItemsLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [itemsError, setItemsError] = useState('');
  const [statsError, setStatsError] = useState('');

  const [refreshKey, setRefreshKey] = useState(0);
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState('');

  const nameInputRef = useRef(null);

  // Debounce search input by 200ms so we don't hit the API on every keystroke.
  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(search.trim()), 200);
    return () => clearTimeout(timeout);
  }, [search]);

  // Fetch pantry items whenever filters, view or refreshKey changes.
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadItems() {
      setItemsLoading(true);
      try {
        const data = await getItems({
          status: view === 'active' ? 'active' : 'all',
          category: category === 'All' ? '' : category,
          search: debouncedSearch,
          signal: controller.signal,
        });
        if (!active) return;
        setItems(Array.isArray(data) ? data : []);
        setItemsError('');
      } catch (error) {
        if (error.name === 'AbortError' || !active) return;
        setItems([]);
        setItemsError(error.message || 'Could not load your pantry. Please try again.');
      } finally {
        if (active) setItemsLoading(false);
      }
    }

    loadItems();
    return () => {
      active = false;
      controller.abort();
    };
  }, [view, category, debouncedSearch, refreshKey]);

  // Stats have their own request so a stats failure doesn't block the list.
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadStats() {
      setStatsLoading(true);
      try {
        const data = await getStats({ signal: controller.signal });
        if (!active) return;
        setStats(data);
        setStatsError('');
      } catch (error) {
        if (error.name === 'AbortError' || !active) return;
        setStatsError(error.message || 'Could not load pantry stats.');
      } finally {
        if (active) setStatsLoading(false);
      }
    }

    loadStats();
    return () => {
      active = false;
      controller.abort();
    };
  }, [refreshKey]);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timeout);
  }, [notice]);

  // History is fetched with status=all; hide any still-active items client-side.
  const visibleItems = useMemo(
    () => (view === 'active' ? items : items.filter((item) => item.status !== 'active')),
    [items, view]
  );

  const hasFilters = category !== 'All' || search.trim().length > 0;
  const errorMessage = itemsError || statsError;

  function refresh() {
    setItemsError('');
    setStatsError('');
    setRefreshKey((key) => key + 1);
  }

  function clearFilters() {
    setSearch('');
    setCategory('All');
    setDebouncedSearch('');
  }

  function handleCreated(item) {
    setNotice(`${item.name} added to your pantry.`);
    // Make sure the new item is visible, even if the user was filtering/history.
    setView('active');
    setCategory('All');
    setSearch('');
    setDebouncedSearch('');
    setRefreshKey((key) => key + 1);
  }

  async function handleStatusChange(id, status) {
    const item = items.find((entry) => entry._id === id);
    setBusyId(id);
    setItemsError('');

    try {
      await updateItem(id, { status });
      setNotice(`${item?.name ?? 'Item'} marked as ${status}.`);
      setRefreshKey((key) => key + 1);
    } catch (error) {
      setItemsError(error.message || 'Could not update this item. Please try again.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item) {
    const confirmed = window.confirm(
      `Delete "${item.name}"? This permanently removes it from your pantry.`
    );
    if (!confirmed) return;

    setBusyId(item._id);
    setItemsError('');

    try {
      await deleteItem(item._id);
      setNotice(`${item.name} deleted.`);
      setRefreshKey((key) => key + 1);
    } catch (error) {
      setItemsError(error.message || 'Could not delete this item. Please try again.');
    } finally {
      setBusyId(null);
    }
  }

  const countText =
    itemsLoading && items.length === 0
      ? 'Loading your pantry…'
      : `${visibleItems.length} ${view === 'active' ? 'item' : 'entry'}${
          visibleItems.length === 1 ? '' : 's'
        }${hasFilters ? ' matching your filters' : ''}`;

  return (
    <div className="min-h-screen">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-emerald-800 focus:shadow-lg"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-canvas/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
              <BasketIcon className="h-5 w-5" />
            </span>
            <span className="font-display text-xl font-semibold tracking-tight text-ink">
              ShelfLife
            </span>
          </div>
          <span className="hidden items-center gap-1.5 rounded-full border border-stone-200 bg-white/70 px-3 py-1 text-[11px] font-semibold text-stone-500 sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            MERN · Jest-tested API
          </span>
        </div>
      </header>

      <main id="main-content">
        <section className="mx-auto max-w-6xl px-4 pb-7 pt-10 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
                Smart pantry &amp; expiry tracker
              </p>
              <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.05] tracking-tight text-ink sm:text-5xl">
                Waste less. <span className="text-emerald-700">Eat better.</span>
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-stone-600 sm:text-base">
                Know what&apos;s in your kitchen, what needs eating first, and how much food
                you&apos;ve saved — all in one calm, clutter-free shelf.
              </p>
            </div>
            <a
              href="#add-item-card"
              onClick={() => nameInputRef.current?.focus({ preventScroll: true })}
              className="inline-flex items-center gap-2 self-start rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-stone-800 lg:hidden"
            >
              <PlusIcon className="h-4 w-4" />
              Add an item
            </a>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <StatsBar stats={stats} loading={statsLoading} />
        </div>

        <div className="mx-auto grid max-w-6xl items-start gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[340px_minmax(0,1fr)] lg:px-8">
          <aside className="space-y-4 lg:sticky lg:top-24">
            <ItemForm onCreated={handleCreated} nameInputRef={nameInputRef} />
            <div className="surface p-5">
              <div className="flex items-center gap-2 text-emerald-700">
                <SparkleIcon className="h-4 w-4" />
                <h2 className="text-[11px] font-bold uppercase tracking-[0.1em]">ShelfLife tip</h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-stone-500">
                Check the <span className="font-semibold text-stone-700">Expiring soon</span>{' '}
                bucket before you shop. Eating what you already own is the easiest way to raise
                your Food Saved score.
              </p>
            </div>
          </aside>

          <section aria-labelledby="pantry-heading">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2
                    id="pantry-heading"
                    className="font-display text-2xl font-semibold tracking-tight text-ink"
                  >
                    {view === 'active' ? 'Active pantry' : 'History'}
                  </h2>
                  {itemsLoading && (
                    <svg
                      className="h-4 w-4 animate-spin text-emerald-600"
                      viewBox="0 0 24 24"
                      fill="none"
                      aria-hidden="true"
                    >
                      <circle
                        cx="12"
                        cy="12"
                        r="9"
                        stroke="currentColor"
                        strokeOpacity="0.25"
                        strokeWidth="3"
                      />
                      <path
                        d="M21 12a9 9 0 0 0-9-9"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                    </svg>
                  )}
                </div>
                <p className="mt-1 text-sm text-stone-500" aria-live="polite">
                  {countText}
                </p>
              </div>
              <ViewToggle view={view} onChange={setView} />
            </div>

            <div className="mt-5 space-y-3">
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <label htmlFor="pantry-search" className="sr-only">
                  Search pantry by item name
                </label>
                <input
                  id="pantry-search"
                  type="search"
                  className="field pl-10 pr-10 [&::-webkit-search-cancel-button]:appearance-none"
                  placeholder="Search by name — milk, bread, spinach…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  autoComplete="off"
                  maxLength={100}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
                    aria-label="Clear search"
                  >
                    <XIcon className="h-4 w-4" />
                  </button>
                )}
              </div>

              <CategoryFilter value={category} onChange={setCategory} />
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="mt-5 flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-red-800 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2.5">
                  <AlertIcon className="mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold">Something went wrong</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-red-700">{errorMessage}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={refresh}
                  className="shrink-0 self-start rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 sm:self-auto"
                >
                  Try again
                </button>
              </div>
            )}

            {itemsLoading && items.length === 0 ? (
              <div className="mt-5 grid gap-4 sm:grid-cols-2" aria-hidden="true">
                {CARD_SKELETON_KEYS.map((key) => (
                  <ItemCardSkeleton key={key} />
                ))}
              </div>
            ) : visibleItems.length === 0 ? (
              !errorMessage && (
                <div className="mt-5">
                  <EmptyState
                    view={view}
                    hasFilters={hasFilters}
                    onClearFilters={clearFilters}
                  />
                </div>
              )
            ) : (
              <div
                className={`mt-5 grid gap-4 transition-opacity sm:grid-cols-2 ${
                  itemsLoading ? 'opacity-60' : 'opacity-100'
                }`}
                aria-busy={itemsLoading}
              >
                {visibleItems.map((item) => (
                  <ItemCard
                    key={item._id}
                    item={item}
                    busy={busyId === item._id}
                    onStatusChange={handleStatusChange}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <footer className="border-t border-stone-200/80 bg-white/40">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-stone-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>ShelfLife — built for the MERN Stack Developer internship assignment.</p>
          <p className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Node · Express · MongoDB · React
          </p>
        </div>
      </footer>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-sm animate-fade-up items-start gap-2.5 rounded-xl bg-stone-900 px-4 py-3 text-sm text-white shadow-lg sm:inset-x-auto sm:right-6 sm:mx-0"
        >
          <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <p className="flex-1 leading-snug">{notice}</p>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="-m-1 rounded p-1 text-stone-400 transition hover:text-white"
            aria-label="Dismiss notification"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
