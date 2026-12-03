import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getMe, updatePreferences } from './api/authApi.js';
import { clearAuth, getStoredAuth } from './api/client.js';
import {
  deleteItem,
  getItems,
  getStats,
  getStatsHistory,
  triggerReminder,
  updateItem,
} from './api/itemsApi.js';
import AuthView from './components/AuthView.jsx';
import CategoryFilter from './components/CategoryFilter.jsx';
import EmptyState from './components/EmptyState.jsx';
import FoodSavedChart from './components/FoodSavedChart.jsx';
import ItemCard from './components/ItemCard.jsx';
import ItemForm from './components/ItemForm.jsx';
import Pagination from './components/Pagination.jsx';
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
const PAGE_LIMIT = 10;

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

function BrowserNotificationToggle({ enabled, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
        enabled ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
      }`}
      aria-pressed={enabled}
      title="Browser notifications for items expiring today or tomorrow"
    >
      <span className={`h-1.5 w-1.5 rounded-full ${enabled ? 'bg-emerald-500' : 'bg-stone-300'}`} aria-hidden="true" />
      Browser alerts
    </button>
  );
}

export default function App() {
  const stored = getStoredAuth();
  const [session, setSession] = useState(stored.token ? stored : { token: '', user: null, household: null });
  const [authNotice, setAuthNotice] = useState('');

  const [view, setView] = useState('active');
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [expiryWindow, setExpiryWindow] = useState('all');
  const [showDrillDown, setShowDrillDown] = useState(false);
  const [page, setPage] = useState(1);

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: PAGE_LIMIT, totalPages: 1 });
  const [stats, setStats] = useState(null);
  const [history, setHistory] = useState([]);

  const [itemsLoading, setItemsLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [itemsError, setItemsError] = useState('');
  const [statsError, setStatsError] = useState('');

  const [refreshKey, setRefreshKey] = useState(0);
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState('');

  const [browserAlerts, setBrowserAlerts] = useState(() => localStorage.getItem('shelflife_browser_alerts') === '1');
  const [reminderBusy, setReminderBusy] = useState(false);

  const nameInputRef = useRef(null);
  const notifiedRef = useRef('');

  const isAuthed = Boolean(session.token);

  const logout = useCallback((message = '') => {
    clearAuth();
    setSession({ token: '', user: null, household: null });
    setItems([]);
    setStats(null);
    setHistory([]);
    setAuthNotice(message);
  }, []);

  useEffect(() => {
    function onUnauthorized() {
      logout('Your session expired. Please log in again.');
    }
    window.addEventListener('shelflife:unauthorized', onUnauthorized);
    return () => window.removeEventListener('shelflife:unauthorized', onUnauthorized);
  }, [logout]);

  // Validate/refresh session on load.
  useEffect(() => {
    if (!isAuthed) return;
    const controller = new AbortController();
    (async () => {
      try {
        const data = await getMe({ signal: controller.signal });
        setSession((prev) => ({ ...prev, user: data.user, household: data.household }));
        localStorage.setItem('shelflife_user', JSON.stringify(data.user));
        localStorage.setItem('shelflife_household', JSON.stringify(data.household));
      } catch (err) {
        if (err.name === 'AbortError') return;
        if (err.status === 401) logout('Your session expired. Please log in again.');
      }
    })();
    return () => controller.abort();
  }, [isAuthed, logout]);

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(search.trim()), 200);
    return () => clearTimeout(timeout);
  }, [search]);

  useEffect(() => { setPage(1); }, [view, category, debouncedSearch, expiryWindow]);

  useEffect(() => {
    if (!isAuthed) return;
    const controller = new AbortController();
    let active = true;

    async function loadItems() {
      setItemsLoading(true);
      try {
        const response = await getItems({
          status: view === 'active' ? 'active' : 'all',
          category: category === 'All' ? '' : category,
          search: debouncedSearch,
          expiryWindow: view === 'active' ? expiryWindow : 'all',
          page,
          limit: PAGE_LIMIT,
          signal: controller.signal,
        });
        if (!active) return;
        const data = Array.isArray(response) ? response : response.data;
        setItems(Array.isArray(data) ? data : []);
        if (response?.pagination) setPagination(response.pagination);
        setItemsError('');
      } catch (error) {
        if (error.name === 'AbortError' || !active) return;
        if (error.status === 401) return;
        setItems([]);
        setItemsError(error.message || 'Could not load your pantry. Please try again.');
      } finally {
        if (active) setItemsLoading(false);
      }
    }

    loadItems();
    return () => { active = false; controller.abort(); };
  }, [isAuthed, view, category, debouncedSearch, expiryWindow, page, refreshKey]);

  useEffect(() => {
    if (!isAuthed) return;
    const controller = new AbortController();
    let active = true;
    (async () => {
      setStatsLoading(true);
      try {
        const data = await getStats({ signal: controller.signal });
        if (!active) return;
        setStats(data);
        setStatsError('');
      } catch (error) {
        if (error.name === 'AbortError' || !active) return;
        if (error.status === 401) return;
        setStatsError(error.message || 'Could not load pantry stats.');
      } finally {
        if (active) setStatsLoading(false);
      }
    })();
    return () => { active = false; controller.abort(); };
  }, [isAuthed, refreshKey]);

  useEffect(() => {
    if (!isAuthed) return;
    const controller = new AbortController();
    let active = true;
    (async () => {
      setHistoryLoading(true);
      try {
        const data = await getStatsHistory({ signal: controller.signal });
        if (!active) return;
        setHistory(Array.isArray(data) ? data : []);
      } catch (error) {
        if (error.name === 'AbortError' || !active) return;
      } finally {
        if (active) setHistoryLoading(false);
      }
    })();
    return () => { active = false; controller.abort(); };
  }, [isAuthed, refreshKey]);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timeout);
  }, [notice]);

  // Browser notification on login / stats refresh.
  useEffect(() => {
    if (!browserAlerts || !stats) return;
    if (typeof Notification === 'undefined') return;
    if (Notification.permission !== 'granted') return;
    const key = `${new Date().toISOString().slice(0, 10)}:${stats.expiringTodayCount}:${stats.expiringTomorrowCount}`;
    if (notifiedRef.current === key) return;
    const due = (stats.expiringTodayCount || 0) + (stats.expiringTomorrowCount || 0);
    if (due > 0) {
      new Notification('ShelfLife reminder', {
        body: `${stats.expiringTodayCount || 0} item(s) expire today and ${stats.expiringTomorrowCount || 0} tomorrow.`,
      });
      notifiedRef.current = key;
    }
  }, [browserAlerts, stats]);

  const visibleItems = useMemo(
    () => (view === 'active' ? items : items.filter((item) => item.status !== 'active')),
    [items, view]
  );

  const hasFilters = category !== 'All' || search.trim().length > 0 || (view === 'active' && expiryWindow !== 'all');
  const errorMessage = itemsError || statsError;

  function refresh() {
    setItemsError('');
    setStatsError('');
    setRefreshKey((k) => k + 1);
  }

  function clearFilters() {
    setSearch('');
    setCategory('All');
    setDebouncedSearch('');
    setExpiryWindow('all');
    setShowDrillDown(false);
    setPage(1);
  }

  function handleAuthenticated(data) {
    setSession({ token: data.token, user: data.user, household: data.household });
    setAuthNotice('');
    notifiedRef.current = '';
    setRefreshKey((k) => k + 1);
  }

  function handleCreated(item) {
    setNotice(`${item.name} added to your pantry.`);
    setView('active');
    setCategory('All');
    setSearch('');
    setDebouncedSearch('');
    setExpiryWindow('all');
    setShowDrillDown(false);
    setPage(1);
    setRefreshKey((k) => k + 1);
  }

  async function handleStatusChange(id, status) {
    const item = items.find((entry) => entry._id === id);
    setBusyId(id);
    setItemsError('');
    try {
      await updateItem(id, { status });
      setNotice(`${item?.name ?? 'Item'} marked as ${status}.`);
      setRefreshKey((k) => k + 1);
    } catch (error) {
      if (error.status === 401) return;
      setItemsError(error.message || 'Could not update this item. Please try again.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item) {
    const confirmed = window.confirm(`Delete "${item.name}"? This permanently removes it from your pantry.`);
    if (!confirmed) return;
    setBusyId(item._id);
    setItemsError('');
    try {
      await deleteItem(item._id);
      setNotice(`${item.name} deleted.`);
      setRefreshKey((k) => k + 1);
    } catch (error) {
      if (error.status === 401) return;
      setItemsError(error.message || 'Could not delete this item. Please try again.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleBrowserAlertsToggle() {
    if (browserAlerts) {
      setBrowserAlerts(false);
      localStorage.setItem('shelflife_browser_alerts', '0');
      return;
    }
    if (typeof Notification === 'undefined') {
      setNotice('Browser notifications are not supported in this browser.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      setBrowserAlerts(true);
      localStorage.setItem('shelflife_browser_alerts', '1');
      setNotice('Browser alerts enabled.');
      notifiedRef.current = '';
    } else {
      setNotice('Browser notification permission was not granted.');
    }
  }

  async function handleEmailReminderToggle() {
    if (!session.user) return;
    const next = !session.user.notificationPreferences?.emailEnabled;
    try {
      const data = await updatePreferences({ emailEnabled: next });
      const updatedUser = { ...session.user, ...data.user };
      setSession((prev) => ({ ...prev, user: updatedUser }));
      localStorage.setItem('shelflife_user', JSON.stringify(updatedUser));
      setNotice(next ? 'Email reminders enabled.' : 'Email reminders disabled.');
    } catch (error) {
      if (error.status === 401) return;
      setNotice(error.message || 'Could not update preferences.');
    }
  }

  async function handleTestReminder() {
    setReminderBusy(true);
    try {
      const result = await triggerReminder();
      setNotice(`Reminder check done: ${result.emailsSent} email(s), ${result.itemsMatched} item(s).`);
    } catch (error) {
      if (error.status === 401) return;
      setNotice(error.message || 'Could not trigger reminder.');
    } finally {
      setReminderBusy(false);
    }
  }

  async function copyInviteCode() {
    const code = session.household?.inviteCode;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setNotice(`Invite code ${code} copied.`);
    } catch {
      setNotice(`Invite code: ${code}`);
    }
  }

  if (!isAuthed) {
    return <AuthView onAuthenticated={handleAuthenticated} notice={authNotice} />;
  }

  const countText = itemsLoading && items.length === 0
    ? 'Loading your pantry…'
    : `${pagination.total} ${view === 'active' ? 'item' : 'entry'}${pagination.total === 1 ? '' : 's'}${hasFilters ? ' matching your filters' : ''}`;

  const emailEnabled = session.user?.notificationPreferences?.emailEnabled !== false;

  return (
    <div className="min-h-screen">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-emerald-800 focus:shadow-lg">
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-canvas/85 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-col gap-2 px-4 py-2 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
              <BasketIcon className="h-5 w-5" />
            </span>
            <div>
              <span className="font-display text-xl font-semibold tracking-tight text-ink block leading-none">ShelfLife</span>
              <span className="text-[11px] text-stone-500">{session.household?.name}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={copyInviteCode} className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-stone-600 hover:bg-stone-50" title="Copy invite code">
              Code: <span className="font-mono text-stone-800">{session.household?.inviteCode}</span>
            </button>
            <BrowserNotificationToggle enabled={browserAlerts} onToggle={handleBrowserAlertsToggle} />
            <button
              type="button"
              onClick={handleEmailReminderToggle}
              className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${emailEnabled ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'}`}
              aria-pressed={emailEnabled}
            >
              Email reminders: {emailEnabled ? 'On' : 'Off'}
            </button>
            <button type="button" onClick={handleTestReminder} disabled={reminderBusy} className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-stone-600 hover:bg-stone-50 disabled:opacity-60">
              {reminderBusy ? 'Testing…' : 'Test reminder'}
            </button>
            <button type="button" onClick={() => logout()} className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50">
              Logout
            </button>
          </div>
        </div>
      </header>

      <main id="main-content">
        <section className="mx-auto max-w-6xl px-4 pb-7 pt-8 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-700">Household pantry</p>
              <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.05] tracking-tight text-ink sm:text-5xl">
                Waste less. <span className="text-emerald-700">Eat better.</span>
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-stone-600 sm:text-base">
                Track what&apos;s in your kitchen, get ahead of expiry dates, and keep your Food Saved score climbing.
              </p>
            </div>
            <a href="#add-item-card" onClick={() => nameInputRef.current?.focus({ preventScroll: true })} className="inline-flex items-center gap-2 self-start rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-stone-800 lg:hidden">
              <PlusIcon className="h-4 w-4" /> Add an item
            </a>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <StatsBar
            stats={stats}
            loading={statsLoading}
            showDrillDown={showDrillDown}
            expiryWindow={expiryWindow}
            onActiveClick={() => { setView('active'); setCategory('All'); setSearch(''); setDebouncedSearch(''); setExpiryWindow('all'); setShowDrillDown(false); setPage(1); }}
            onExpiringClick={() => { setView('active'); setShowDrillDown(true); if (expiryWindow === 'all') setExpiryWindow('expiring_soon'); setPage(1); }}
            onExpiryWindowChange={(w) => { setView('active'); setShowDrillDown(true); setExpiryWindow(w); setPage(1); }}
          />
        </div>

        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          <FoodSavedChart data={history} loading={historyLoading} />
        </div>

        <div className="mx-auto grid max-w-6xl items-start gap-6 px-4 pb-8 sm:px-6 lg:grid-cols-[340px_minmax(0,1fr)] lg:px-8">
          <aside className="space-y-4 lg:sticky lg:top-24">
            <ItemForm onCreated={handleCreated} nameInputRef={nameInputRef} />
            <div className="surface p-5">
              <div className="flex items-center gap-2 text-emerald-700">
                <SparkleIcon className="h-4 w-4" />
                <h2 className="text-[11px] font-bold uppercase tracking-[0.1em]">ShelfLife tip</h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-stone-500">
                Use the <span className="font-semibold text-stone-700">Expiring soon</span> drill-down to focus on what needs eating today or tomorrow.
              </p>
            </div>
          </aside>

          <section aria-labelledby="pantry-heading">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 id="pantry-heading" className="font-display text-2xl font-semibold tracking-tight text-ink">
                  {view === 'active' ? 'Active pantry' : 'History'}
                </h2>
                <p className="mt-1 text-sm text-stone-500" aria-live="polite">{countText}</p>
              </div>
              <ViewToggle view={view} onChange={(v) => { setView(v); if (v === 'history') { setExpiryWindow('all'); setShowDrillDown(false); } }} />
            </div>

            <div className="mt-5 space-y-3">
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <label htmlFor="pantry-search" className="sr-only">Search pantry by item name</label>
                <input
                  id="pantry-search"
                  type="search"
                  className="field pl-10 pr-10 [&::-webkit-search-cancel-button]:appearance-none"
                  placeholder="Search by name — milk, bread, spinach…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  autoComplete="off"
                  maxLength={100}
                />
                {search && (
                  <button type="button" onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700" aria-label="Clear search">
                    <XIcon className="h-4 w-4" />
                  </button>
                )}
              </div>
              <CategoryFilter value={category} onChange={setCategory} />
            </div>

            {errorMessage && (
              <div role="alert" className="mt-5 flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-red-800 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5">
                  <AlertIcon className="mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold">Something went wrong</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-red-700">{errorMessage}</p>
                  </div>
                </div>
                <button type="button" onClick={refresh} className="shrink-0 self-start rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 sm:self-auto">
                  Try again
                </button>
              </div>
            )}

            {itemsLoading && items.length === 0 ? (
              <div className="mt-5 grid gap-4 sm:grid-cols-2" aria-hidden="true">
                {CARD_SKELETON_KEYS.map((key) => <ItemCardSkeleton key={key} />)}
              </div>
            ) : visibleItems.length === 0 ? (
              !errorMessage && (
                <div className="mt-5">
                  <EmptyState view={view} hasFilters={hasFilters} onClearFilters={clearFilters} />
                </div>
              )
            ) : (
              <>
                <div className={`mt-5 grid gap-4 transition-opacity sm:grid-cols-2 ${itemsLoading ? 'opacity-60' : 'opacity-100'}`} aria-busy={itemsLoading}>
                  {visibleItems.map((item) => (
                    <ItemCard key={item._id} item={item} busy={busyId === item._id} onStatusChange={handleStatusChange} onDelete={handleDelete} />
                  ))}
                </div>
                <Pagination page={pagination.page} totalPages={pagination.totalPages} onPageChange={setPage} disabled={itemsLoading} />
              </>
            )}
          </section>
        </div>
      </main>

      <footer className="border-t border-stone-200/80 bg-white/40">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-stone-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>ShelfLife — built for the MERN Stack Developer internship assignment.</p>
          <p>Node · Express · MongoDB · React · JWT · Recharts</p>
        </div>
      </footer>

      {notice && (
        <div role="status" aria-live="polite" className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-sm animate-fade-up items-start gap-2.5 rounded-xl bg-stone-900 px-4 py-3 text-sm text-white shadow-lg sm:inset-x-auto sm:right-6 sm:mx-0">
          <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <p className="flex-1 leading-snug">{notice}</p>
          <button type="button" onClick={() => setNotice('')} className="-m-1 rounded p-1 text-stone-400 hover:text-white" aria-label="Dismiss notification">
            <XIcon className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
