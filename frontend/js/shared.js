(() => {
  'use strict';
  const API_BASE = window.GIE_API_BASE || window.location.origin;
  const read = (key, fallback = null) => {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  async function request(path, options = {}) {
    const token = sessionStorage.getItem('gie_token');
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {})
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(data.erro || data.error || data.detail || `Falha na requisição (${response.status})`);
    return data;
  }
  window.GIE = { API_BASE, read, write, request };
})();
