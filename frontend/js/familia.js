document.addEventListener('DOMContentLoaded', () => {
  const $ = s => document.querySelector(s);
  const show = result => { $('#family-login-panel').hidden = true; $('#family-dashboard').hidden = false; $('#family-student-name').textContent = result.aluno.nome; $('#family-grade').textContent = `${result.aluno.ano}º`; $('#family-xp').textContent = result.aluno.xpTotal; $('#family-attempts').textContent = result.tentativas; $('#family-goal [name=metaXpSemanal]').value = result.aluno.metaXpSemanal; $('#family-goal [name=metaFamiliar]').value = result.aluno.metaFamiliar; };
  $('#family-login').addEventListener('submit', async event => {
    event.preventDefault(); const data = new FormData(event.currentTarget), button = event.currentTarget.querySelector('button'); button.disabled = true; $('#family-message').textContent = 'Conferindo acesso...';
    try { show(await GIE.request('/api/familia/confirmar', { method: 'POST', body: JSON.stringify(Object.fromEntries(data)) })); }
    catch (error) { $('#family-message').textContent = error.message; } finally { button.disabled = false; }
  });
  $('#family-goal').addEventListener('submit', async event => {
    event.preventDefault(); const data = new FormData(event.currentTarget), button = event.currentTarget.querySelector('button'); button.disabled = true;
    try { await GIE.request('/api/pais/meta', { method: 'POST', body: JSON.stringify({ metaXpSemanal: Number(data.get('metaXpSemanal')), metaFamiliar: data.get('metaFamiliar') }) }); $('#family-goal-message').textContent = 'Combinado atualizado!'; }
    catch (error) { $('#family-goal-message').textContent = error.message; if (error.status === 401) { $('#family-login-panel').hidden = false; $('#family-dashboard').hidden = true; } }
    finally { button.disabled = false; }
  });
  GIE.request('/api/familia/me').then(show).catch(() => undefined);
});
