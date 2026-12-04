// Início: as ilhas de cada matéria, a meta da semana e as últimas respostas.
document.addEventListener('DOMContentLoaded', async () => {
  const $ = (s) => document.querySelector(s);
  if (!sessionStorage.getItem('gie_token')) return;
  const escapar = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  try {
    const [estado, banco] = await Promise.all([GIE.request('/api/estado'), GIE.request('/api/atividades')]);
    const aluno = estado.aluno || {};
    const tentativas = estado.tentativas || [];
    const atividades = banco.atividades || [];
    GIE.write('gie_user', aluno);
    $('#saudacao').textContent = `Olá, ${String(aluno.nome || 'estudante').split(' ')[0]}!`;

    const anos = [...new Set(atividades.map((a) => a.ano))].sort((a, b) => a - b);
    const ano = anos.includes(Number(aluno.ano)) ? Number(aluno.ano) : anos[0];
    const feitas = new Set(tentativas.filter((t) => t.acertou).map((t) => t.atividadeId));
    const materias = [...new Set(atividades.filter((a) => a.ano === ano).map((a) => a.materia))].sort().reverse();
    $('#mundos').innerHTML = materias
      .map((materia) => {
        const fases = atividades.filter((a) => a.ano === ano && a.materia === materia);
        const prontas = fases.filter((a) => feitas.has(a.id)).length;
        return `<a class="mundo" href="atividades.html?ano=${ano}&materia=${encodeURIComponent(materia)}"><span class="desenho flutua">${MUNDO.mundo(materia)}</span><span class="placa-mundo">${escapar(materia)}<small>${ano}º ano, ${prontas} de ${fases.length} fases concluídas</small></span></a>`;
      })
      .join('');

    const meta = Number(aluno.metaXpSemanal || 250);
    const xp = Number(aluno.xpSemana || 0);
    const pct = meta ? Math.min(100, Math.round((xp / meta) * 100)) : 0;
    $('#weekly-goal-percent').textContent = `${pct}%`;
    $('#weekly-goal-bar').style.width = `${pct}%`;
    $('#weekly-goal-caption').textContent =
      `${xp} de ${meta} XP nesta semana${aluno.metaFamiliar ? `. Combinado da família: ${aluno.metaFamiliar}` : ''}`;

    if (tentativas.length)
      $('#recentes').innerHTML = tentativas
        .slice(0, 5)
        .map(
          (t) =>
            `<li class="linha"><strong>${escapar(t.tituloAtividade || 'Atividade')}</strong><span class="selo ${t.acertou ? 'certo' : ''}">${t.acertou ? 'Acertou' : 'Para revisar'}</span><small>${escapar(t.materia || '')}</small></li>`
        )
        .join('');
  } catch (error) {
    $('#weekly-goal-caption').textContent = error.message;
  }
});
