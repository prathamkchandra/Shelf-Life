import { request } from './client.js';

export function register(payload) {
  return request('/auth/register', { method: 'POST', body: payload, auth: false });
}

export function login(payload) {
  return request('/auth/login', { method: 'POST', body: payload, auth: false });
}

export function getMe({ signal } = {}) {
  return request('/auth/me', { signal });
}

export function updatePreferences(notificationPreferences) {
  return request('/auth/preferences', {
    method: 'PATCH',
    body: { notificationPreferences },
  });
}
