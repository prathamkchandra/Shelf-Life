const configuredBaseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const API_BASE_URL = configuredBaseUrl.replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, { status = 0, details = [] } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

function detailsToMessage(details) {
  if (!Array.isArray(details) || details.length === 0) return '';
  return details
    .map((detail) => detail?.message)
    .filter(Boolean)
    .join(' ');
}

async function request(path, { signal, ...options } = {}) {
  let response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      signal,
      ...options,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError(
      'Cannot reach the ShelfLife API. Make sure the backend is running on port 5000.',
      { status: 0 }
    );
  }

  const text = await response.text();
  let payload = null;

  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { message: text };
    }
  }

  if (!response.ok) {
    throw new ApiError(
      detailsToMessage(payload?.details) ||
        payload?.message ||
        `Request failed with status ${response.status}`,
      { status: response.status, details: payload?.details ?? [] }
    );
  }

  return payload;
}

function buildQuery(params) {
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      query.set(key, value);
    }
  }

  const serialized = query.toString();
  return serialized ? `?${serialized}` : '';
}

export function getItems({ status = 'active', category = '', search = '', signal } = {}) {
  const query = buildQuery({ status, category, search });
  return request(`/items${query}`, { signal });
}

export function getStats({ signal } = {}) {
  return request('/items/stats', { signal });
}

export function createItem(item) {
  return request('/items', {
    method: 'POST',
    body: JSON.stringify(item),
  });
}

export function updateItem(id, updates) {
  return request(`/items/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export function deleteItem(id) {
  return request(`/items/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
