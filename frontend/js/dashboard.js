// Início: as ilhas de cada matéria, a meta da semana e as últimas respostas.
document.addEventListener('DOMContentLoaded', async () => {
  const $ = (s) => document.querySelector(s);
  $('#diagnostic-button').addEventListener('click', async event => {
    const button = event.currentTarget, target = $('#diagnostic-result'); button.disabled = true; target.textContent = 'Preparando seu resumo...';
    try {
      const result = await GIE.request('/api/ia/diagnostico', { method: 'POST', body: '{}' }); target.replaceChildren();
      for (const text of [result.resumo_executivo, result.recomendacao_professor, result.aviso]) if (text) { const paragraph = document.createElement('p'); paragraph.textContent = text; target.append(paragraph); }
    } catch (error) { target.textContent = error.message; } finally { button.disabled = false; }
  });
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
    if (ano && ano !== Number(aluno.ano)) { const aviso = document.createElement('p'); aviso.className='sobre-ceu'; aviso.textContent=`Seu ano (${aluno.ano}º) ainda aguarda conteúdo. Estas ilhas são do ${ano}º ano.`; $('#mundos').before(aviso); }
    const feitas = new Set(estado.atividadesConcluidas);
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

    if (!atividades.length) $('#mundos').textContent = 'Novas ilhas estão em preparação.';
    const conquistas = document.querySelector('#conquistas');
    conquistas.innerHTML = estado.conquistas.map(c => `<li class="linha"><strong>${escapar(c.title)}</strong><span class="selo ${c.earned ? 'certo' : ''}">${c.earned ? 'Conquistado' : 'Em progresso'}</span><small>${escapar(c.description)}</small></li>`).join('');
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
