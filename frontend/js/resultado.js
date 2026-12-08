// O resultado é recuperado do servidor, inclusive depois de recarregar a página.
document.addEventListener('DOMContentLoaded', async () => {
  const $ = s => document.querySelector(s), esc = GIE.escapeHtml;
  try {
    const id = new URLSearchParams(location.search).get('sessao') || GIE.read('gie_active_session');
    if (!id) throw new Error('Jogue uma fase no mapa para ver seu resultado.');
    const r = await GIE.request(`/api/sessoes/${id}`); $('#result-island').innerHTML = MUNDO.mundo(r.config.subject);
    if (!r.completed) { $('#result-title').textContent = 'Sua expedição ainda está em andamento'; $('#result-copy').textContent = 'Retome a partida para concluir seu resultado.'; const link = document.createElement('a'); link.className = 'botao'; link.href = `atividade-execucao.html?sessao=${id}`; link.textContent = 'Retomar expedição'; $('#result-review').append(link); return; }
    const rate = Math.round(r.correct / r.total * 100), earned = rate >= 80 ? 3 : rate >= 50 ? 2 : 1;
    $('#result-premio').innerHTML = [0,1,2].map(i => MUNDO.estrela(70, i < earned ? '#FFC12E' : '#DCE4F2')).join('');
    $('#result-correct').textContent = r.correct; $('#result-total').textContent = r.total; $('#result-xp').textContent = r.stars; $('#result-rate').textContent = `${rate}%`;
    $('#result-title').textContent = rate >= 80 ? 'Expedição brilhante!' : rate >= 50 ? 'Bom trabalho!' : 'Você deu um passo importante!';
    $('#result-copy').textContent = `Você terminou ${r.config.gameTitle}, ${r.config.subject} do ${r.config.grade}º ano, e conquistou ${r.xp} XP.`;
    $('#result-review').innerHTML = '<h2>Como foi cada desafio</h2>' + (r.cards.length ? `<p>Pares para revisar: ${r.memoryErrors} tentativas.</p>` : '') + '<ul class="lista">' + r.attempts.map(a => `<li class="linha"><strong>${esc(a.title)}</strong><span class="selo ${a.correct ? 'certo' : ''}">${a.correct ? 'Acertou' : 'Para revisar'}</span><small>${esc(a.feedback)}${!a.correct ? `<br>${esc(a.hint)}` : ''}</small></li>`).join('') + '</ul>';
  } catch (error) { $('#result-island').innerHTML = MUNDO.mundo('Matemática'); $('#result-title').textContent = 'Resultado indisponível'; $('#result-copy').textContent = error.message; $('#result-review').hidden = true; }
});
