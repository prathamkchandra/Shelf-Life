export const DAY_IN_MS = 24 * 60 * 60 * 1000;

/**
 * Normalize a date to UTC midnight.
 *
 * Expiry dates are stored as date-only values (parsed by JS as UTC midnight),
 * and "today" is normalized using UTC components too. Doing both in the same
 * timezone keeps `daysUntilExpiry` stable regardless of the server's locale.
 */
export function startOfUtcDay(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
}

/** Whole days between UTC midnights (can be negative for past dates). */
export function daysBetween(from, to) {
  return Math.round((startOfUtcDay(to) - startOfUtcDay(from)) / DAY_IN_MS);
}

/** Add whole days to a date, returning UTC midnight. */
export function addDays(value, days) {
  return new Date(startOfUtcDay(value).getTime() + days * DAY_IN_MS);
}
