document.addEventListener('DOMContentLoaded', () => {
  const $ = (s) => document.querySelector(s);
  let familyToken = '';
  $('#family-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      m = $('#family-message');
    m.textContent = 'Validando acesso...';
    try {
      const r = await GIE.request('/api/familia/confirmar', {
        method: 'POST',
        body: JSON.stringify({
          emailAluno: f.get('emailAluno'),
          emailResponsavel: f.get('emailResponsavel'),
          senhaResponsavel: f.get('senhaResponsavel')
        })
      });
      familyToken = r.token;
      sessionStorage.setItem('gie_family_token', familyToken);
      $('#family-login-panel').hidden = true;
      $('#family-dashboard').hidden = false;
      $('#family-student-name').textContent = r.aluno.nome;
      $('#family-grade').textContent = `${r.aluno.ano}º`;
      $('#family-xp').textContent = r.aluno.xpTotal;
      $('#family-attempts').textContent = r.tentativas;
      $('#family-goal [name=metaXpSemanal]').value = r.aluno.metaXpSemanal || 250;
      $('#family-goal [name=metaFamiliar]').value = r.aluno.metaFamiliar || '';
    } catch (err) {
      m.textContent = err.message;
    }
  });
  $('#family-goal').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      m = $('#family-goal-message');
    try {
      const r = await fetch(`${GIE.API_BASE}/api/pais/meta`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${familyToken}` },
        body: JSON.stringify({ metaXpSemanal: Number(f.get('metaXpSemanal')), metaFamiliar: f.get('metaFamiliar') })
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.erro || 'Não foi possível salvar.');
      m.textContent = 'Combinado atualizado com sucesso.';
    } catch (err) {
      m.textContent = err.message;
    }
  });
});
