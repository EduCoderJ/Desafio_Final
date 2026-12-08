// Execução das ilhas com segunda chance e estado persistido no servidor.
(() => {
  const $ = s => document.querySelector(s), esc = GIE.escapeHtml;
  const sessionId = new URLSearchParams(location.search).get('sessao') || GIE.read('gie_active_session');
  let session, question, selected = '', checking = false, pending = null, memoryOpen = [];
  const finish = () => { window.speechSynthesis?.cancel(); location.href = `resultado.html?sessao=${sessionId}`; };
  function feedback(kind, title, text, note = '') { const el = $('#answer-feedback'); el.hidden = false; el.className = `retorno ${kind}`; el.innerHTML = `<strong>${esc(title)}</strong><p>${esc(text)}</p>${note ? `<small>${esc(note)}</small>` : ''}`; }
  function updateProgress() {
    const completed = session.attempts.length;
    $('#passos').innerHTML = Array.from({ length: session.total }, (_, i) => `<i class="${i < completed ? 'feito' : i === completed ? 'atual' : ''}"></i>`).join('');
    $('#passos').setAttribute('aria-label', `${completed} de ${session.total} concluídos`);
    $('#stars-label').innerHTML = `${MUNDO.estrela(24)}<span>${session.stars}</span>`;
    $('#stars-label').setAttribute('aria-label', `${session.stars} ${session.stars === 1 ? 'estrela' : 'estrelas'}`);
  }
  function drawScene(help) { $('#cena').innerHTML = MUNDO.cena(question.id, help); }
  const answerButtons = () => [...$('#answer-options').querySelectorAll('[data-answer]')];
  const markAnswer = (button, kind) => { button.classList.add(kind); button.querySelector('em').textContent = kind === 'certa' ? 'Certa' : 'Não foi essa'; };
  async function load() {
    session = await GIE.request(`/api/sessoes/${sessionId}`); GIE.write('gie_active_session', sessionId); updateProgress();
    if (session.completed) return finish();
    pending = null; checking = false; memoryOpen = [];
    if (session.cards.length) renderMemory(); else renderQuestion();
  }
  function renderQuestion() {
    question = session.question; window.GIE_NAVI_ACTIVITY_ID = question.id; selected = ''; window.speechSynthesis?.cancel();
    const index = session.attempts.length;
    drawScene(session.current.wrongAnswers.length > 0);
    const mode = { 'escape-cientifico': 'Sala', 'museu-historia': 'Exposição' }[session.config.gameId] || 'Desafio';
    const position = session.config.gameId === 'expedicao' ? `Fase ${session.config.start + index + 1}` : `${mode} ${index + 1} de ${session.total}`;
    $('#question-meta').textContent = `${question.materia}, ${question.ano}º ano. ${position}: ${question.titulo}`;
    $('#question-title').textContent = question.enunciado; $('#question-title').tabIndex = -1; $('#question-title').focus({ preventScroll: true });
    $('#question-card').classList.toggle('pequenos', question.ano <= 3); $('#ouvir').hidden = !('speechSynthesis' in window);
    $('#answer-options').innerHTML = Object.entries(question.opcoes).map(([key, value]) => `<button class="resposta${String(value).length > 24 ? ' longa' : ''}" type="button" data-answer="${esc(key)}"><b>${esc(key)}</b><strong>${esc(value)}</strong><em></em></button>`).join('');
    answerButtons().forEach(button => { button.addEventListener('click', () => submitAnswer(button.dataset.answer)); if (session.current.wrongAnswers.includes(button.dataset.answer)) { markAnswer(button, 'errada'); button.disabled = true; } });
    $('#answer-feedback').hidden = true; $('#regra').hidden = false; $('#next-question').hidden = true; $('#navi-answer').hidden = true;
    $('#ask-navi').hidden = !session.current.wrongAnswers.length; $('#ask-navi').disabled = false;
    if (session.current.wrongAnswers.length) feedback('', 'Vamos tentar mais uma vez', session.current.hint, 'Escolha outra resposta.');
  }
  function retryButton(text, action) { const button = document.createElement('button'); button.className = 'botao botao-claro sessao-erro'; button.type = 'button'; button.textContent = text; button.addEventListener('click', action); $('#answer-feedback').append(button); }
  async function submitAnswer(answer) {
    if (checking || (pending && pending.answer !== answer)) return;
    checking = true; selected = answer; pending ||= { requestId: GIE.newRequestId(), answer };
    answerButtons().forEach(button => { button.disabled = true; });
    const activityId = question.id, previousCount = session.attempts.length;
    try {
      const result = await GIE.request(`/api/sessoes/${sessionId}/responder`, { method: 'POST', body: JSON.stringify({ atividadeId: activityId, resposta: answer, requestId: pending.requestId }) });
      pending = null; session = result.session; updateProgress(); $('#regra').hidden = true; $('#ask-navi').hidden = false;
      if (!result.encerrada && session.attempts.length !== previousCount) { await load(); return; }
      const chosen = answerButtons().find(button => button.dataset.answer === answer); drawScene(!result.acertou || result.stars === 1);
      if (!result.encerrada) {
        markAnswer(chosen, 'errada'); answerButtons().forEach(button => { button.disabled = session.current.wrongAnswers.includes(button.dataset.answer); });
        feedback('', 'Quase! Olhe a ilha de novo', result.dicaMelhoria, 'Escolha outra resposta.'); return;
      }
      answerButtons().forEach(button => { button.disabled = true; if (button.dataset.answer === result.respostaCorreta) markAnswer(button, 'certa'); });
      if (!result.acertou) markAnswer(chosen, 'errada');
      feedback(result.acertou ? 'certo' : '', result.acertou ? `Muito bem! +${result.stars} ${result.stars === 1 ? 'estrela' : 'estrelas'}` : 'Vamos ver juntos', result.feedback, result.xpGanho ? `+${result.xpGanho} XP` : result.acertou ? 'O XP deste conceito já foi conquistado. A prática continua valendo!' : 'Você pode voltar a esta ilha para praticar.');
      $('#next-question').hidden = false; $('#next-question').textContent = session.completed ? 'Ver resultado' : session.config.gameId === 'expedicao' ? 'Próxima fase' : 'Próximo desafio'; $('#next-question').focus({ preventScroll: true });
    } catch (error) {
      feedback('', 'Não deu para registrar', error.message);
      if (error.status === 409) retryButton('Atualizar a sessão', load);
      else retryButton('Tentar registrar novamente', () => submitAnswer(answer));
    } finally { checking = false; }
  }
  function renderMemory() {
    $('#palco').classList.add('memoria'); $('#question-meta').textContent = `Memória dos Conceitos, ${session.config.subject}, ${session.config.grade}º ano`;
    $('#question-title').textContent = 'Encontre os pares'; $('#question-context').hidden = false; $('#question-context').textContent = 'Junte o nome da missão com o que ela ensina. Os pares encontrados ficam salvos.';
    $('#regra').textContent = 'Cada par encontrado vale 1 estrela.'; $('#regra').hidden = false; $('#next-question').hidden = true; $('#ask-navi').hidden = true; $('#answer-feedback').hidden = true;
    $('#answer-options').classList.add('cartas');
    $('#answer-options').innerHTML = session.cards.map((card, i) => `<button class="carta ${card.matched ? 'achada virada' : ''}" type="button" data-card="${card.id}" ${card.matched ? 'disabled' : ''} aria-label="${card.matched ? esc(card.text) + ', par encontrado' : `Carta ${i + 1}, virada para baixo`}"><span>${card.matched ? '✓' : '?'}</span><strong>${esc(card.text)}</strong></button>`).join('');
    $('#answer-options').querySelectorAll('.carta').forEach(card => card.addEventListener('click', () => flipMemoryCard(card)));
  }
  function flipMemoryCard(card) {
    if (checking || memoryOpen.length >= 2 || card.disabled || memoryOpen.includes(card)) return;
    card.classList.add('virada'); card.removeAttribute('aria-label'); memoryOpen.push(card);
    if (memoryOpen.length === 2) void submitPair([...memoryOpen], GIE.newRequestId());
  }
  async function submitPair(pair, requestId) {
    if (checking) return; checking = true;
    try {
      const result = await GIE.request(`/api/sessoes/${sessionId}/pares`, { method: 'POST', body: JSON.stringify({ primeira: pair[0].dataset.card, segunda: pair[1].dataset.card, requestId }) });
      session = result.session; updateProgress();
      if (result.matched) {
        pair.forEach(card => { card.classList.add('achada'); card.disabled = true; });
        feedback('certo', session.completed ? 'Todos os pares encontrados!' : 'Par encontrado!', result.attempt.feedback);
        if (session.completed) { $('#regra').hidden = true; $('#next-question').hidden = false; $('#next-question').textContent = 'Ver resultado'; $('#next-question').focus({ preventScroll: true }); }
      } else {
        feedback('', 'Estas cartas não formam um par', `Observe os conceitos e tente novamente. Tentativas para revisar: ${session.memoryErrors}.`);
        pair.forEach(card => card.classList.add('errou')); await new Promise(resolve => setTimeout(resolve, 1200));
        pair.forEach(card => { card.classList.remove('virada', 'errou'); card.setAttribute('aria-label', `Carta ${session.cards.findIndex(c => c.id === card.dataset.card) + 1}, virada para baixo`); });
      }
      memoryOpen = [];
    } catch (error) { feedback('', 'Não deu para conferir', error.message); retryButton('Conferir este par novamente', () => submitPair(pair, requestId)); }
    finally { checking = false; }
  }
  async function askNavi() {
    const target = $('#navi-answer'), activityId = question.id; target.hidden = false; target.textContent = 'O Navi está preparando uma pista...'; $('#ask-navi').disabled = true;
    try { const result = await GIE.request('/api/ia/dica', { method: 'POST', body: JSON.stringify({ atividadeId: activityId, resposta: selected }) }); if (question.id === activityId) target.textContent = result.dica; }
    catch (error) { target.textContent = error.message; } finally { $('#ask-navi').disabled = false; }
  }
  document.addEventListener('DOMContentLoaded', async () => {
    $('#next-question').addEventListener('click', async () => { if (session.completed) return finish(); $('#next-question').disabled = true; try { await load(); } catch (e) { feedback('', 'Não foi possível avançar', e.message); } finally { $('#next-question').disabled = false; } });
    $('#ouvir').addEventListener('click', () => { if (!question || !window.speechSynthesis) return; window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance([question.enunciado, ...Object.values(question.opcoes)].join('. ')); utterance.lang = 'pt-BR'; utterance.rate = 0.9; window.speechSynthesis.speak(utterance); });
    $('#ask-navi').addEventListener('click', askNavi);
    try { if (!sessionId) throw new Error('Escolha uma ilha no mapa para começar.'); await load(); }
    catch (error) { $('#question-title').textContent = 'Não foi possível abrir a expedição'; $('#question-context').hidden = false; $('#question-context').textContent = error.message; $('#regra').hidden = true; $('#answer-options').innerHTML = '<a class="botao" href="atividades.html">Voltar ao mapa</a>'; }
  });
  window.addEventListener('pagehide', () => window.speechSynthesis?.cancel());
})();
