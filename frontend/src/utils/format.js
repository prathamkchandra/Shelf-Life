const DAY_IN_MS = 24 * 60 * 60 * 1000;

/**
 * Mirrors the backend's UTC-midnight normalization so the UI still has a
 * sensible countdown if it ever receives an item without the virtual.
 */
export function computeDaysUntilExpiry(expiryDate) {
  if (!expiryDate) return null;

  const today = new Date();
  const todayUtc = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate()
  );

  const expiry = new Date(expiryDate);
  if (Number.isNaN(expiry.getTime())) return null;

  const expiryUtc = Date.UTC(
    expiry.getUTCFullYear(),
    expiry.getUTCMonth(),
    expiry.getUTCDate()
  );

  return Math.round((expiryUtc - todayUtc) / DAY_IN_MS);
}

export function getDaysUntilExpiry(item) {
  return Number.isFinite(item?.daysUntilExpiry)
    ? item.daysUntilExpiry
    : computeDaysUntilExpiry(item?.expiryDate);
}

export function getUrgency(item) {
  if (item?.status && item.status !== 'active') return 'archived';

  const days = getDaysUntilExpiry(item);
  if (days === null) return 'fresh';
  if (days < 0) return 'expired';
  if (days <= 3) return 'expiring_soon';
  return 'fresh';
}

/** "Expired 2d ago" · "Expires today" · "Expires in 3d" */
export function formatCountdown(item) {
  if (item?.status === 'consumed') return 'Marked consumed';
  if (item?.status === 'wasted') return 'Marked wasted';

  const days = getDaysUntilExpiry(item);
  if (days === null) return 'No expiry date';
  if (days < 0) return `Expired ${Math.abs(days)}d ago`;
  if (days === 0) return 'Expires today';
  return `Expires in ${days}d`;
}

/** Render date-only values in UTC so they never shift a day across timezones. */
export function formatExpiryDate(expiryDate) {
  const date = new Date(expiryDate);
  if (Number.isNaN(date.getTime())) return '—';

  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatPercent(value) {
  if (!Number.isFinite(value)) return '—';
  const rounded = Math.round(value * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
}

export function formatQuantity(quantity, unit) {
  const value = Number.isFinite(quantity) ? quantity : 1;
  return `${value} ${unit || 'pcs'}`;
}

/** Local YYYY-MM-DD for <input type="date"> defaults. */
export function toDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function defaultExpiryDate(daysAhead = 7) {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return toDateInputValue(date);
}
