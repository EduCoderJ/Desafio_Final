(() => {
  const $ = (selector) => document.querySelector(selector);
  let questions = [];
  let index = 0;
  let selected = '';
  let timer = null;
  let seconds = 0;
  let attempts = [];
  let config = {};
  let memoryMatched = new Set();
  let memoryOpen = [];
  let memoryErrors = 0;

  const token = sessionStorage.getItem('gie_token');
  const gradeLabel = (value) => `${value}º ano`;
  const gameNames = {
    'desafio-milhao': 'Desafio do Milhão',
    'memoria-conceitos': 'Memória dos Conceitos',
    'escape-cientifico': 'Escape Room Científico',
    'museu-historia': 'Museu Interativo da História'
  };

  function finish() {
    stopTimer();
    const result = {
      config,
      attempts,
      completedAt: new Date().toISOString(),
      correct: attempts.filter((item) => item.correct).length,
      total: questions.length,
      xp: attempts.reduce((sum, item) => sum + item.xp, 0),
      memoryErrors
    };
    sessionStorage.setItem('gie_result', JSON.stringify(result));
    location.href = 'resultado.html';
  }

  function stopTimer() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function startTimer() {
    stopTimer();
    if (config.timing !== 'com' || config.gameId === 'memoria-conceitos') {
      $('#timer-label').textContent = 'Sem limite de tempo';
      return;
    }
    seconds = config.difficulty === 'facil' ? 45 : config.difficulty === 'medio' ? 35 : 25;
    $('#timer-label').textContent = `Tempo: ${seconds}s`;
    timer = setInterval(() => {
      seconds -= 1;
      $('#timer-label').textContent = `Tempo: ${seconds}s`;
      if (seconds <= 0) {
        stopTimer();
        if (selected) {
          submitAnswer();
        } else {
          $('#timer-label').textContent = 'Tempo esgotado';
          $('#submit-answer').disabled = true;
          $('#answer-feedback').hidden = false;
          $('#answer-feedback').textContent = 'O tempo terminou. Releia o conceito e avance para a próxima etapa.';
          $('#next-question').hidden = false;
        }
      }
    }, 1000);
  }

  function updateProgress(current, total) {
    const percent = total ? Math.round((current / total) * 100) : 0;
    $('#question-progress-label').textContent = `${percent}%`;
    $('#question-progress').style.width = `${percent}%`;
  }

  function renderQuestion() {
    const question = questions[index];
    if (!question) return finish();
    selected = '';
    $('#question-counter').textContent = `Questão ${index + 1} de ${questions.length}`;
    updateProgress(index, questions.length);
    $('#execution-mode').textContent = config.gameTitle;
    $('#question-meta').textContent = `${question.materia.toUpperCase()} · ${gradeLabel(question.ano).toUpperCase()} · ${config.difficulty.toUpperCase()}`;
    $('#question-title').textContent = config.gameId === 'escape-cientifico'
      ? `Sala ${index + 1}: ${question.enunciado}`
      : question.enunciado;
    const context = question.contextoBncc || question.visual || '';
    $('#question-context').textContent = config.gameId === 'museu-historia'
      ? `EXPOSIÇÃO ${index + 1} · ${context}`
      : config.gameId === 'escape-cientifico'
        ? `Uma porta está bloqueada. Resolva a pista para avançar. ${context}`
        : context;
    $('#answer-options').innerHTML = Object.entries(question.opcoes || {}).map(([key, value]) =>
      `<button class="answer-option" type="button" data-answer="${key}"><span>${key}</span><strong>${escapeHtml(value)}</strong></button>`
    ).join('');
    $('#answer-feedback').hidden = true;
    $('#answer-feedback').className = 'answer-feedback';
    $('#answer-feedback').textContent = '';
    $('#submit-answer').hidden = false;
    $('#submit-answer').disabled = true;
    $('#next-question').hidden = true;
    $('#ask-navi').disabled = true;
    $('#navi-answer').hidden = true;
    $('#navi-context').textContent = 'Se precisar, peça uma dica para compreender o raciocínio.';
    $('#answer-options').querySelectorAll('[data-answer]').forEach((button) => {
      button.addEventListener('click', () => {
        selected = button.dataset.answer;
        $('#answer-options').querySelectorAll('.answer-option').forEach((item) => item.classList.toggle('selected', item === button));
        $('#submit-answer').disabled = false;
      });
    });
    startTimer();
  }

  async function submitAnswer() {
    stopTimer();
    const question = questions[index];
    if (!selected) {
      $('#answer-feedback').hidden = false;
      $('#answer-feedback').textContent = 'Selecione uma alternativa antes de confirmar.';
      return;
    }
    $('#submit-answer').disabled = true;
    try {
      const result = await GIE.request('/api/atividades/responder', {
        method: 'POST',
        body: JSON.stringify({ atividadeId: question.id, resposta: selected })
      });
      const correct = Boolean(result.acertou);
      attempts.push({
        activityId: question.id,
        title: question.titulo,
        correct,
        xp: Number(result.xpGanho || 0),
        feedback: result.feedback || '',
        hint: result.dicaMelhoria || '',
        subject: question.materia,
        grade: question.ano
      });
      $('#answer-options').querySelectorAll('.answer-option').forEach((button) => {
        button.disabled = true;
        if (button.dataset.answer === result.respostaCorreta) button.classList.add('correct');
        if (button.dataset.answer === selected && !correct) button.classList.add('incorrect');
      });
      const feedback = $('#answer-feedback');
      feedback.hidden = false;
      feedback.className = `answer-feedback drum-roll ${correct ? 'is-correct' : 'is-incorrect'}`;
      feedback.innerHTML = `<strong>${correct ? '🥁 Muito bem! Você acertou.' : '🥁 Vamos aprender com essa tentativa.'}</strong><p>${escapeHtml(correct ? (result.feedback || question.contextoBncc || 'Boa tentativa! Revise o conceito e continue praticando.') : (result.dicaMelhoria || question.dicaMelhoria))}</p><small>${correct ? `+${result.xpGanho || 0} XP conquistados` : 'Você pode conversar com o Navi para entender o raciocínio.'}</small>`;
      $('#ask-navi').disabled = false;
      $('#navi-context').textContent = correct
        ? 'Quer descobrir mais sobre esse conceito?'
        : 'O Navi pode ajudar você a entender por que essa alternativa não resolveu a questão.';
      $('#submit-answer').hidden = true;
      $('#next-question').hidden = false;
      $('#next-question').textContent = index === questions.length - 1 ? 'Ver resultado →' : 'Próxima questão →';
    } catch (error) {
      $('#answer-feedback').hidden = false;
      $('#answer-feedback').textContent = error.message || 'Não foi possível registrar sua resposta.';
      $('#submit-answer').disabled = false;
    }
  }

  async function renderMemoryGame() {
    $('#execution-mode').textContent = 'Memória dos Conceitos';
    $('#question-meta').textContent = `${gradeLabel(config.grade).toUpperCase()} · JOGO DA MEMÓRIA`;
    $('#question-title').textContent = 'Encontre os pares de conceitos';
    $('#question-context').textContent = 'Combine o título de cada missão com a resposta que representa seu conceito principal. Cada par correto registra a questão como concluída.';
    $('#question-counter').textContent = `Pares encontrados: 0 de ${questions.length}`;
    updateProgress(0, questions.length);
    $('#submit-answer').hidden = true;
    $('#next-question').hidden = true;
    $('#ask-navi').disabled = true;
    const cards = questions.flatMap((question) => [
      { id: `${question.id}-term`, pair: question.id, text: question.titulo },
      { id: `${question.id}-answer`, pair: question.id, text: question.contextoBncc || question.dicaMelhoria || 'Conceito principal da atividade' }
    ]).sort(() => Math.random() - 0.5);
    $('#answer-options').classList.add('memory-grid');
    $('#answer-options').innerHTML = cards.map((card) =>
      `<button class="memory-card" type="button" data-card="${card.id}" data-pair="${card.pair}"><span>?</span><strong>${escapeHtml(card.text)}</strong></button>`
    ).join('');
    $('#answer-options').querySelectorAll('.memory-card').forEach((card) => card.addEventListener('click', () => flipMemoryCard(card)));
    $('#timer-label').textContent = 'Sem limite de tempo';
  }

  async function flipMemoryCard(card) {
    if (card.classList.contains('matched') || card.classList.contains('revealed') || memoryOpen.length >= 2) return;
    card.classList.add('revealed');
    card.querySelector('span').textContent = '✦';
    memoryOpen.push(card);
    if (memoryOpen.length < 2) return;
    const [first, second] = memoryOpen;
    if (first.dataset.pair === second.dataset.pair) {
      first.classList.add('matched');
      second.classList.add('matched');
      memoryMatched.add(first.dataset.pair);
      const question = questions.find((item) => item.id === first.dataset.pair);
      try {
        const result = await GIE.request('/api/atividades/responder', {
          method: 'POST',
          body: JSON.stringify({ atividadeId: question.id, resposta: 'par-concluido', modo: 'memoria' })
        });
        attempts.push({ activityId: question.id, title: question.titulo, correct: true, xp: Number(result.xpGanho || 0), feedback: result.feedback || '', hint: '', subject: question.materia, grade: question.ano });
      } catch (error) {
        $('#navi-context').textContent = error.message || 'Não foi possível registrar este par.';
      }
      $('#question-counter').textContent = `Pares encontrados: ${memoryMatched.size} de ${questions.length}`;
      updateProgress(memoryMatched.size, questions.length);
      memoryOpen = [];
      if (memoryMatched.size === questions.length) {
        $('#answer-feedback').hidden = false;
        $('#answer-feedback').className = 'answer-feedback is-correct';
        $('#answer-feedback').innerHTML = '<strong>Todos os pares encontrados!</strong><p>Você concluiu o jogo da memória. Confira seu resultado.</p>';
        $('#next-question').hidden = false;
        $('#next-question').textContent = 'Ver resultado →';
      }
    } else {
      memoryErrors += 1;
      first.classList.add('mismatch');
      second.classList.add('mismatch');
      setTimeout(() => {
        [first, second].forEach((item) => {
          item.classList.remove('revealed', 'mismatch');
          item.querySelector('span').textContent = '?';
        });
        memoryOpen = [];
      }, 850);
    }
  }

  async function askNavi() {
    const question = questions[index];
    const target = $('#navi-answer');
    target.hidden = false;
    target.textContent = 'O Navi está pensando...';
    try {
      const result = await GIE.request('/api/ia/dica', {
        method: 'POST',
        body: JSON.stringify({
          disciplina: question.materia,
          enunciado: question.enunciado,
          resposta_aluno: selected || 'Quero compreender a questão',
          explicacao_base: question.dicaMelhoria || question.contextoBncc || 'Releia o enunciado e identifique o conceito principal.'
        })
      });
      target.textContent = result.dica || 'Volte ao enunciado e identifique as informações importantes.';
    } catch (error) {
      target.textContent = 'O assistente de IA não está disponível neste momento. Releia a explicação da questão e tente identificar o conceito principal.';
    }
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }

  async function init() {
    if (!token) { location.href = 'index.html'; return; }
    try {
      config = JSON.parse(sessionStorage.getItem('gie_challenge') || '{}');
      if (!config.count) throw new Error('Configuração do desafio não encontrada. Volte à Central de Atividades.');
      const response = await GIE.request(`/api/atividades?ano=${config.grade}${config.subject !== 'Todas' ? `&materia=${encodeURIComponent(config.subject)}` : ''}`);
      questions = response.atividades || [];
      if (questions.length < config.count) throw new Error(`Há somente ${questions.length} questões cadastradas nesta seleção; são necessárias ${config.count}. Volte e ajuste a configuração.`);
      questions = questions.slice(0, config.count);
      $('#submit-answer').addEventListener('click', submitAnswer);
      $('#next-question').addEventListener('click', () => { if (config.gameId === 'memoria-conceitos') { finish(); return; } index += 1; renderQuestion(); });
      $('#ask-navi').addEventListener('click', askNavi);
      if (config.gameId === 'memoria-conceitos') {
        await renderMemoryGame();
      } else {
        renderQuestion();
      }
    } catch (error) {
      $('#question-title').textContent = 'Não foi possível iniciar este desafio';
      $('#question-context').textContent = error.message;
      $('#answer-options').innerHTML = '<a class="button button-primary" href="atividades.html">Voltar à Central de Atividades</a>';
      $('#submit-answer').hidden = true;
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
