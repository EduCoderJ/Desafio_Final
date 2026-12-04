// Resultado da expedição.
document.addEventListener('DOMContentLoaded', () => {
  const $ = (s) => document.querySelector(s);
  const escapar = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const r = JSON.parse(sessionStorage.getItem('gie_result') || 'null');
  $('#result-island').innerHTML = MUNDO.mundo(r?.config?.subject || 'Matemática');
  if (!r) {
    $('#result-title').textContent = 'Nada por aqui ainda';
    $('#result-copy').textContent = 'Jogue uma fase no mapa para ver o seu resultado.';
    $('#result-review').hidden = true;
    return;
  }
  const taxa = r.total ? Math.round((r.correct / r.total) * 100) : 0;
  const acesas = taxa >= 80 ? 3 : taxa >= 50 ? 2 : 1;
  $('#result-premio').innerHTML = [0, 1, 2].map((i) => MUNDO.estrela(70, i < acesas ? '#FFC12E' : '#DCE4F2')).join('');
  $('#result-correct').textContent = r.correct;
  $('#result-total').textContent = r.total;
  $('#result-xp').textContent = r.stars || 0;
  $('#result-rate').textContent = `${taxa}%`;
  $('#result-title').textContent =
    taxa >= 80 ? 'Expedição brilhante!' : taxa >= 50 ? 'Bom trabalho!' : 'Você deu um passo importante!';
  $('#result-copy').textContent = `Você terminou ${r.config.gameTitle}, ${r.config.subject} do ${r.config.grade}º ano.`;
  $('#result-review').innerHTML =
    '<h2>Como foi cada desafio</h2>' +
    (r.memoryErrors ? `<p>Tentativas de par que não combinaram: ${r.memoryErrors}</p>` : '') +
    '<ul class="lista">' +
    r.attempts
      .map(
        (a) =>
          `<li class="linha"><strong>${escapar(a.title)}</strong><span class="selo ${a.correct ? 'certo' : ''}">${a.correct ? 'Acertou' : 'Para revisar'}</span><small>${escapar(a.feedback || a.hint || '')}</small></li>`
      )
      .join('') +
    '</ul>';
});
