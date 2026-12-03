const configuredBaseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const API_BASE_URL = configuredBaseUrl.replace(/\/+$/, '');

const TOKEN_KEY = 'shelflife_token';
const USER_KEY = 'shelflife_user';
const HOUSEHOLD_KEY = 'shelflife_household';

export class ApiError extends Error {
  constructor(message, { status = 0, details = [], payload = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.payload = payload;
  }
}

export function getStoredAuth() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const user = JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    const household = JSON.parse(localStorage.getItem(HOUSEHOLD_KEY) || 'null');
    return { token: token || '', user, household };
  } catch {
    return { token: '', user: null, household: null };
  }
}

export function storeAuth({ token, user, household }) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  if (household) localStorage.setItem(HOUSEHOLD_KEY, JSON.stringify(household));
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(HOUSEHOLD_KEY);
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

function detailsToMessage(details) {
  if (!Array.isArray(details) || details.length === 0) return '';
  return details.map((detail) => detail?.message).filter(Boolean).join(' ');
}

export async function request(path, { signal, method = 'GET', body, auth = true, headers = {} } = {}) {
  const token = getToken();
  const finalHeaders = { ...headers };

  if (body !== undefined) {
    finalHeaders['Content-Type'] = finalHeaders['Content-Type'] || 'application/json';
  }
  if (auth && token) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: finalHeaders,
      signal,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Cannot reach the ShelfLife API. Make sure the backend is running on port 5000.', {
      status: 0,
    });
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
    if (response.status === 401) {
      clearAuth();
      window.dispatchEvent(new CustomEvent('shelflife:unauthorized'));
    }

    throw new ApiError(
      detailsToMessage(payload?.details) || payload?.message || `Request failed with status ${response.status}`,
      { status: response.status, details: payload?.details ?? [], payload }
    );
  }

  return payload;
}

export function buildQuery(params) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      query.set(key, value);
    }
  }
  const serialized = query.toString();
  return serialized ? `?${serialized}` : '';
}
