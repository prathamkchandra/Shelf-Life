import { buildQuery, request } from './client.js';
export { ApiError, API_BASE_URL } from './client.js';

export function getItems({
  status = 'active',
  category = '',
  search = '',
  expiryWindow = 'all',
  page = 1,
  limit = 10,
  signal,
} = {}) {
  const query = buildQuery({ status, category, search, expiryWindow, page, limit });
  return request(`/items${query}`, { signal });
}

export function getStats({ signal } = {}) {
  return request('/items/stats', { signal });
}

export function getStatsHistory({ signal } = {}) {
  return request('/items/stats/history', { signal });
}

export function createItem(item) {
  return request('/items', { method: 'POST', body: item });
}

export function updateItem(id, updates) {
  return request(`/items/${encodeURIComponent(id)}`, { method: 'PATCH', body: updates });
}

export function deleteItem(id) {
  return request(`/items/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function triggerReminder() {
  return request('/reminders/trigger', { method: 'POST' });
}
