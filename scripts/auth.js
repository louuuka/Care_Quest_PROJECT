(function () {
  function resolveApiBase() {
    const cfg = (window.CareQuestConfig && window.CareQuestConfig.API_BASE) || '';
    if (cfg) return cfg.replace(/\/$/, '');

    const saved = localStorage.getItem('carequestApiBase') || '';
    if (saved) return saved.replace(/\/$/, '');

    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') return 'http://localhost:3001';

    // In single-domain deployment (frontend + backend together), use current origin.
    return window.location.origin;
  }

  const API_BASE = resolveApiBase();
  const isGuestMode = () => sessionStorage.getItem('guestMode') === 'true';
  const getSessionId = () => localStorage.getItem('sessionId') || '';

  function normalizeButtonTypes() {
    document.querySelectorAll('button:not([type])').forEach((b) => b.setAttribute('type', 'button'));
  }

  function getAuthHeaders(extraHeaders) {
    const headers = Object.assign({}, extraHeaders || {});
    const sid = getSessionId();
    if (sid) headers['X-Session-Id'] = sid;
    return headers;
  }

  function requireAuth(options) {
    const opts = Object.assign({ allowGuest: true, redirectTo: 'login.html' }, options || {});
    if (opts.allowGuest && isGuestMode()) return true;
    apiFetch('/auth/me').then(async (res) => {
      if (!res.ok) throw new Error('Unauthorized');
      const data = await res.json().catch(() => ({}));
      if (data && data.ok && data.user) {
        localStorage.setItem('authUser', JSON.stringify(data.user));
        return;
      }
      throw new Error('Unauthorized');
    }).catch(() => {
      clearLocalAuth();
      window.top.location.href = opts.redirectTo;
    });
    return true;
  }

  async function apiFetch(path, options) {
    const opts = Object.assign({}, options || {});
    opts.headers = getAuthHeaders(opts.headers);
    opts.credentials = 'include';
    if (opts.body && typeof opts.body === 'object' && !(opts.body instanceof FormData)) {
      opts.headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers);
      opts.body = JSON.stringify(opts.body);
    }
    return fetch(API_BASE + path, opts);
  }

  function clearLocalAuth() {
    localStorage.removeItem('sessionId');
    localStorage.removeItem('authUser');
    sessionStorage.removeItem('guestMode');
  }

  async function logout(options) {
    const opts = Object.assign({ redirectTo: '../index.html' }, options || {});
    try { await apiFetch('/auth/logout', { method: 'POST' }); } catch {}
    clearLocalAuth();
    window.top.location.href = opts.redirectTo;
  }

  window.CareQuestAuth = { API_BASE, isGuestMode, getSessionId, getAuthHeaders, requireAuth, apiFetch, clearLocalAuth, logout };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', normalizeButtonTypes, { once: true });
  else normalizeButtonTypes();
})();
