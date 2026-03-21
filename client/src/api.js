// ─── TheElect Connect API Helper ─────────────────────────────────────────────
const API_BASE = '/api';
export const AUTH_KEYS = {
  ACCESS: 'tec_access_token',
  REFRESH: 'tec_refresh_token',
  USER: 'tec_user',
};

export const Auth = {
  getAccessToken: () => localStorage.getItem(AUTH_KEYS.ACCESS),
  getRefreshToken: () => localStorage.getItem(AUTH_KEYS.REFRESH),
  getUser: () => { try { return JSON.parse(localStorage.getItem(AUTH_KEYS.USER)); } catch { return null; } },
  setSession: (access, refresh, user) => {
    localStorage.setItem(AUTH_KEYS.ACCESS, access);
    localStorage.setItem(AUTH_KEYS.REFRESH, refresh);
    localStorage.setItem(AUTH_KEYS.USER, JSON.stringify(user));
  },
  clearSession: () => {
    localStorage.removeItem(AUTH_KEYS.ACCESS);
    localStorage.removeItem(AUTH_KEYS.REFRESH);
    localStorage.removeItem(AUTH_KEYS.USER);
  },
  isLoggedIn: () => !!localStorage.getItem(AUTH_KEYS.ACCESS),
};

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

  if (res.status === 401) {
    const data = await res.clone().json().catch(() => ({}));
    if (data.code === 'TOKEN_EXPIRED') {
      if (!isRefreshing) {
        isRefreshing = true;
        try {
          const refreshed = await API.refreshToken();
          if (refreshed) {
            headers['Authorization'] = `Bearer ${Auth.getAccessToken()}`;
            res = await fetch(url, { ...options, headers });
            refreshQueue.forEach(cb => cb(Auth.getAccessToken()));
          } else {
            Auth.clearSession();
            window.location.href = '/';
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

export const API = {
  // Auth
  login: (body) => apiFetch('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body) => apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  forgotPassword: (body) => apiFetch('/auth/forgot-password', { method: 'POST', body: JSON.stringify(body) }),
  resetPassword: (token, body) => apiFetch(`/auth/reset-password/${token}`, { method: 'POST', body: JSON.stringify(body) }),
  logout: (body) => apiFetch('/auth/logout', { method: 'POST', body: JSON.stringify(body) }),
  resendVerify: (body) => apiFetch('/auth/resend-verification', { method: 'POST', body: JSON.stringify(body) }),
  refreshToken: async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: Auth.getRefreshToken() }),
      });
      const data = await res.json();
      if (data.success) {
        Auth.setSession(data.accessToken, data.refreshToken || Auth.getRefreshToken(), Auth.getUser());
        return true;
      }
      return false;
    } catch { return false; }
  },
  getMe: () => apiFetch('/users/me'),
  updateProfile: (body) => apiFetch('/users/me', { method: 'PATCH', body: JSON.stringify(body) }),
  updateAvatar: (fd) => apiFetch('/users/me/avatar', { method: 'POST', body: fd }),
  searchUsers: (q) => apiFetch(`/users/search?q=${encodeURIComponent(q)}`),
  getChats: () => apiFetch('/chats'),
  createChat: (body) => apiFetch('/chats', { method: 'POST', body: JSON.stringify(body) }),
  createGroup: (body) => apiFetch('/chats/group', { method: 'POST', body: JSON.stringify(body) }),
  getMessages: (chatId) => apiFetch(`/messages/${chatId}`),
  sendMessage: (chatId, body) => apiFetch(`/messages/${chatId}`, { method: 'POST', body: JSON.stringify(body) }),
  uploadFile: (chatId, fd) => apiFetch(`/messages/${chatId}/file`, { method: 'POST', body: fd }),
  uploadVoiceNote: (chatId, fd) => apiFetch(`/messages/${chatId}/voice`, { method: 'POST', body: fd }),
  uploadStatus: (fd) => apiFetch('/status', { method: 'POST', body: fd }),
  getStatuses: () => apiFetch('/status'),
};

export default API;
