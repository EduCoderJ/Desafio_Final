(() => {
  'use strict';
  const API_BASE = window.GIE_API_BASE || location.origin;
  localStorage.removeItem('gie_user'); sessionStorage.removeItem('gie_token'); sessionStorage.removeItem('gie_family_token');
  const read = (key, fallback = null) => { try { return JSON.parse(sessionStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
  const write = (key, value) => sessionStorage.setItem(key, JSON.stringify(value));
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // getRandomValues também funciona no HTTP da rede local usado para testar no celular.
  function newRequestId() {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
    const hex = [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
  }
  async function request(path, options = {}) {
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 22000);
    try {
      const response = await fetch(`${API_BASE}${path}`, { ...options, credentials: 'same-origin', signal: options.signal || controller.signal,
        headers: { 'Content-Type': 'application/json', 'X-GIE-Request': '1', ...(options.headers || {}) } });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(data.erro || data.detail || `Falha na requisição (${response.status})`); error.status = response.status; error.data = data;
        if (response.status === 401 && !/^\/api\/(auth|familia|pais)\//.test(path)) { sessionStorage.removeItem('gie_user'); location.replace('index.html'); }
        throw error;
      }
      return data;
    } catch (error) { if (error.name === 'AbortError') throw new Error('O servidor demorou a responder. Tente novamente; seu progresso salvo será preservado.'); throw error; }
    finally { clearTimeout(timeout); }
  }
  const notify = message => { const target = document.querySelector('#toast'); if (target) { target.textContent = message; target.classList.add('show'); } };
  async function logout() {
    const button = document.querySelector('#logout-button'); if (button) button.disabled = true;
    try { await request('/api/auth/logout', { method: 'POST' }); sessionStorage.clear(); location.href = 'index.html'; }
    catch (e) { notify(`Não foi possível encerrar a sessão: ${e.message}`); if (button) button.disabled = false; }
  }
  let profile;
  const getStudent = () => profile ||= request('/api/me').then(r => { write('gie_user', r.aluno); return r.aluno; });
  window.GIE = { API_BASE, read, write, request, escapeHtml, logout, notify, getStudent, newRequestId };
})();
