// ─── TheElect Connect API Helper ─────────────────────────────────────────────
'use strict';

const API_BASE = '/api';
const ACCESS_TOKEN_KEY = 'tec_access_token';
const REFRESH_TOKEN_KEY = 'tec_refresh_token';
const USER_KEY = 'tec_user';

// ── Token management ──────────────────────────────────────────────────────────
const Auth = {
  getAccessToken: () => localStorage.getItem(ACCESS_TOKEN_KEY),
  getRefreshToken: () => localStorage.getItem(REFRESH_TOKEN_KEY),
  getUser: () => { try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch { return null; } },

  setSession: (accessToken, refreshToken, user) => {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },

  clearSession: () => {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },

  isLoggedIn: () => !!localStorage.getItem(ACCESS_TOKEN_KEY),

  redirectToAuth: () => { window.location.href = '/auth.html'; },
  redirectToApp:  () => { window.location.href = '/'; },
};

// ── Fetch wrapper ─────────────────────────────────────────────────────────────
let isRefreshing = false;
let refreshQueue = [];

async function apiFetch(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const headers = { ...options.headers };
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
  }
  const token = Auth.getAccessToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  let res = await fetch(url, { ...options, headers });

  // If access token expired, try refresh
  if (res.status === 401) {
    const data = await res.clone().json().catch(() => ({}));
    if (data.code === 'TOKEN_EXPIRED') {
      if (!isRefreshing) {
        isRefreshing = true;
        try {
          const refreshed = await refreshAccessToken();
          if (refreshed) {
            headers['Authorization'] = `Bearer ${Auth.getAccessToken()}`;
            res = await fetch(url, { ...options, headers });
            refreshQueue.forEach(cb => cb(Auth.getAccessToken()));
          } else {
            Auth.clearSession();
            Auth.redirectToAuth();
            return;
          }
        } finally {
          isRefreshing = false;
          refreshQueue = [];
        }
      } else {
        await new Promise(resolve => refreshQueue.push(resolve));
        headers['Authorization'] = `Bearer ${Auth.getAccessToken()}`;
        res = await fetch(url, { ...options, headers });
      }
    }
  }

  return res;
}

async function refreshAccessToken() {
  const refreshToken = Auth.getRefreshToken();
  if (!refreshToken) return false;
  try {
    const res = await fetch(`${API_BASE}/auth/refresh-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    const data = await res.json();
    if (data.success) {
      Auth.setSession(data.accessToken, data.refreshToken, data.user);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

// ── API methods ───────────────────────────────────────────────────────────────
const API = {
  // Auth
  register: (body) => apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => apiFetch('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  verifyEmail: (token) => apiFetch(`/auth/verify-email/${token}`),
  forgotPassword: (body) => apiFetch('/auth/forgot-password', { method: 'POST', body: JSON.stringify(body) }),
  resetPassword: (token, body) => apiFetch(`/auth/reset-password/${token}`, { method: 'POST', body: JSON.stringify(body) }),
  resendVerification: (body) => apiFetch('/auth/resend-verification', { method: 'POST', body: JSON.stringify(body) }),
  logout: (body) => apiFetch('/auth/logout', { method: 'POST', body: JSON.stringify(body) }),
  getMe: () => apiFetch('/auth/me'),
  refreshToken: refreshAccessToken,

  // Users
  getProfile: () => apiFetch('/users/me'),
  updateProfile: (body) => apiFetch('/users/me', { method: 'PUT', body: JSON.stringify(body) }),
  updatePassword: (body) => apiFetch('/users/me/password', { method: 'PUT', body: JSON.stringify(body) }),
  uploadAvatar: (formData) => apiFetch('/users/me/avatar', { method: 'POST', body: formData }),
  searchUsers: (q) => apiFetch(`/users/search?q=${encodeURIComponent(q)}`),
  getUser: (id) => apiFetch(`/users/${id}`),

  // Chats
  getChats: () => apiFetch('/chats'),
  createChat: (body) => apiFetch('/chats', { method: 'POST', body: JSON.stringify(body) }),
  createGroup: (body) => apiFetch('/chats/group', { method: 'POST', body: JSON.stringify(body) }),
  updateChat: (id, body) => apiFetch(`/chats/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  leaveGroup: (id) => apiFetch(`/chats/${id}/leave`, { method: 'DELETE' }),

  // Messages
  getMessages: (chatId, page = 1) => apiFetch(`/messages/${chatId}?page=${page}&limit=50`),
  sendMessage: (chatId, body) => apiFetch(`/messages/${chatId}`, { method: 'POST', body: JSON.stringify(body) }),
  uploadVoiceNote: (chatId, formData) => apiFetch(`/messages/${chatId}/voice`, { method: 'POST', body: formData }),
  uploadFile: (chatId, formData) => apiFetch(`/messages/${chatId}/file`, { method: 'POST', body: formData }),
  markRead: (chatId) => apiFetch(`/messages/${chatId}/read`, { method: 'PUT' }),
  deleteMessage: (msgId, body) => apiFetch(`/messages/${msgId}`, { method: 'DELETE', body: JSON.stringify(body) }),
  editMessage: (msgId, body) => apiFetch(`/messages/${msgId}/edit`, { method: 'PUT', body: JSON.stringify(body) }),

  // Status
  uploadStatus: (formData) => apiFetch('/status', { method: 'POST', body: formData }),
  getStatuses: () => apiFetch('/status'),
  viewStatus: (id) => apiFetch(`/status/${id}/view`, { method: 'POST' }),
};

// Expose globally
window.Auth = Auth;
window.API = API;
