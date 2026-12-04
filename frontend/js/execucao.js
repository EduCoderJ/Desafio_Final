(() => {
  const $ = (selector) => document.querySelector(selector);
  let questions = [];
  let index = 0;
  let selected = '';
  let stars = 0;
  let mistakes = 0;
  let sessionId = '';
  let gameId = '';
  let checking = false;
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
    const result = {
      config,
      attempts,
      completedAt: new Date().toISOString(),
      correct: attempts.filter((item) => item.correct).length,
      total: questions.length,
      xp: attempts.reduce((sum, item) => sum + item.xp, 0),
      stars,
      memoryErrors
    };
    sessionStorage.setItem('gie_result', JSON.stringify(result));
    location.href = 'resultado.html';
  }

  function addStars(amount) {
    stars += amount;
    $('#stars-label').innerHTML = `${MUNDO.estrela(24)}<span>${stars}</span>`;
    $('#stars-label').setAttribute('aria-label', `${stars} ${stars === 1 ? 'estrela' : 'estrelas'}`);
  }

  function showFeedback(kind, title, text, note = '') {
    const feedback = $('#answer-feedback');
    feedback.hidden = false;
    feedback.className = `retorno ${kind}`;
    feedback.innerHTML = `<strong>${escapeHtml(title)}</strong><p>${escapeHtml(text)}</p>${note ? `<small>${escapeHtml(note)}</small>` : ''}`;
  }

  function updateProgress(current, total, answered = false) {
    $('#passos').innerHTML = Array.from(
      { length: total },
      (_, i) => `<i class="${i < current || (i === current && answered) ? 'feito' : i === current ? 'atual' : ''}"></i>`
    ).join('');
    $('#passos').setAttribute('aria-label', `${Math.min(current + 1, total)} de ${total}`);
  }

  function drawScene(help) {
    $('#cena').innerHTML = MUNDO.cena(questions[index].id, help);
  }

  function speak() {
    const question = questions[index];
    const voz = window.speechSynthesis;
    voz.cancel();
    const texto = [question.enunciado, ...Object.values(question.opcoes || {})].join('. ');
    const fala = new SpeechSynthesisUtterance(texto);
    fala.lang = 'pt-BR';
    fala.rate = 0.9;
    voz.speak(fala);
  }

  function renderQuestion() {
    const question = questions[index];
    if (!question) return finish();
    mistakes = 0;
    question.hint = '';
    window.speechSynthesis?.cancel();
    updateProgress(index, questions.length);
    drawScene(false);
    const sala = { 'escape-cientifico': 'Sala', 'museu-historia': 'Exposição' }[config.gameId] || 'Desafio';
    const posicao =
      config.gameId === 'expedicao'
        ? `Fase ${(Number(config.start) || 0) + index + 1}`
        : `${sala} ${index + 1} de ${questions.length}`;
    $('#question-meta').textContent =
      `${question.materia}, ${gradeLabel(question.ano)}. ${posicao}: ${question.titulo}`;
    $('#question-title').textContent = question.enunciado;
    $('#question-card').classList.toggle('pequenos', question.ano <= 3);
    $('#ouvir').hidden = !('speechSynthesis' in window);
    $('#answer-options').innerHTML = Object.entries(question.opcoes || {})
      .map(
        ([key, value]) =>
          `<button class="resposta${String(value).length > 24 ? ' longa' : ''}" type="button" data-answer="${key}"><b>${key}</b><strong>${escapeHtml(value)}</strong><em></em></button>`
      )
      .join('');
    $('#answer-feedback').hidden = true;
    $('#regra').hidden = false;
    $('#next-question').hidden = true;
    $('#ask-navi').hidden = true;
    $('#navi-answer').hidden = true;
    $('#answer-options')
      .querySelectorAll('[data-answer]')
      .forEach((button) => button.addEventListener('click', () => submitAnswer(button.dataset.answer)));
  }

  const answerButtons = () => [...$('#answer-options').querySelectorAll('[data-answer]')];
  const markAnswer = (button, kind) => {
    button.classList.add(kind);
    button.querySelector('em').textContent = kind === 'certa' ? 'Certa' : 'Não foi essa';
  };

  async function submitAnswer(answer) {
    const question = questions[index];
    if (checking) return;
    checking = true;
    selected = answer;
    const enabled = answerButtons().filter((button) => !button.disabled);
    enabled.forEach((button) => (button.disabled = true));
    try {
      const result = await GIE.request('/api/atividades/responder', {
        method: 'POST',
        body: JSON.stringify({ atividadeId: question.id, resposta: answer, sessaoId: sessionId })
      });
      const correct = Boolean(result.acertou);
      if (!correct) {
        mistakes += 1;
        question.hint = result.dicaMelhoria || '';
      }
      const chosen = $(`#answer-options [data-answer="${answer}"]`);
      $('#regra').hidden = true;
      $('#ask-navi').hidden = false;
      drawScene(mistakes > 0);
      if (!result.encerrada) {
        markAnswer(chosen, 'errada');
        enabled.filter((button) => button !== chosen).forEach((button) => (button.disabled = false));
        showFeedback('', 'Quase! Olhe a ilha de novo', question.hint, 'Escolha outra resposta.');
        return;
      }
      answerButtons().forEach((button) => {
        button.disabled = true;
        if (button.dataset.answer === result.respostaCorreta) markAnswer(button, 'certa');
      });
      if (!correct) markAnswer(chosen, 'errada');
      const earned = correct ? (mistakes ? 1 : 2) : 0;
      addStars(earned);
      updateProgress(index, questions.length, true);
      attempts.push({
        activityId: question.id,
        title: question.titulo,
        correct,
        xp: Number(result.xpGanho || 0),
        feedback: result.feedback || '',
        hint: question.hint,
        subject: question.materia,
        grade: question.ano
      });
      showFeedback(
        correct ? 'certo' : '',
        correct ? `Muito bem! +${earned} ${earned === 1 ? 'estrela' : 'estrelas'}` : 'Vamos ver juntos',
        result.feedback || ''
      );
      $('#next-question').hidden = false;
      $('#next-question').textContent =
        index === questions.length - 1
          ? 'Ver resultado'
          : config.gameId === 'expedicao'
            ? 'Próxima fase'
            : 'Próximo desafio';
    } catch (error) {
      showFeedback('', 'Não deu para registrar', error.message || 'Tente novamente.');
      enabled.forEach((button) => (button.disabled = false));
    } finally {
      checking = false;
    }
  }

  async function renderMemoryGame() {
    const game = await GIE.request('/api/memoria/iniciar', {
      method: 'POST',
      body: JSON.stringify({ ano: config.grade, materia: config.subject, quantidade: config.count })
    });
    gameId = game.jogoId;
    questions = Array.from({ length: game.totalPares });
    $('#palco').classList.add('memoria');
    $('#question-meta').textContent = `Memória dos Conceitos, ${config.subject}, ${gradeLabel(config.grade)}`;
    $('#question-title').textContent = 'Encontre os pares';
    $('#question-context').hidden = false;
    $('#question-context').textContent = 'Vire duas cartas e junte o nome da missão com o que ela ensina.';
    updateProgress(0, game.totalPares);
    $('#regra').textContent = 'Cada par encontrado vale 1 estrela.';
    $('#answer-options').classList.add('cartas');
    $('#answer-options').innerHTML = game.cartas
      .map(
        (card) =>
          `<button class="carta" type="button" data-card="${card.id}" aria-label="Carta virada para baixo"><span>?</span><strong>${escapeHtml(card.texto)}</strong></button>`
      )
      .join('');
    $('#answer-options')
      .querySelectorAll('.carta')
      .forEach((card) => card.addEventListener('click', () => flipMemoryCard(card)));
  }

  async function flipMemoryCard(card) {
    if (checking || card.classList.contains('achada') || card.classList.contains('virada')) return;
    card.classList.add('virada');
    card.removeAttribute('aria-label');
    memoryOpen.push(card);
    if (memoryOpen.length < 2) return;
    checking = true;
    const pair = [...memoryOpen];
    const hide = () => {
      pair.forEach((item) => {
        item.classList.remove('virada', 'errou');
        item.setAttribute('aria-label', 'Carta virada para baixo');
      });
      memoryOpen = [];
      checking = false;
    };
    try {
      const result = await GIE.request('/api/memoria/par', {
        method: 'POST',
        body: JSON.stringify({ jogoId: gameId, cartas: pair.map((item) => item.dataset.card) })
      });
      if (!result.par) {
        memoryErrors += 1;
        pair.forEach((item) => item.classList.add('errou'));
        setTimeout(hide, 1200);
        return;
      }
      pair.forEach((item) => item.classList.add('achada'));
      const activity = result.atividade;
      memoryMatched.add(activity.id);
      addStars(1);
      attempts.push({
        activityId: activity.id,
        title: activity.titulo,
        correct: true,
        xp: Number(result.xpGanho || 0),
        feedback: '',
        hint: '',
        subject: activity.materia,
        grade: activity.ano
      });
      memoryOpen = [];
      checking = false;
      updateProgress(memoryMatched.size, questions.length);
      if (memoryMatched.size === questions.length) {
        showFeedback('certo', 'Todos os pares encontrados!', 'Veja o seu resultado.');
        $('#regra').hidden = true;
        $('#next-question').hidden = false;
        $('#next-question').textContent = 'Ver resultado';
      }
    } catch (error) {
      showFeedback('', 'Não deu para conferir', error.message || 'Tente de novo.');
      hide();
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
          explicacao_base:
            question.hint || question.contextoBncc || 'Releia o enunciado e identifique o conceito principal.'
        })
      });
      target.textContent = result.dica || 'Volte ao enunciado e identifique as informações importantes.';
    } catch (error) {
      target.textContent =
        'O assistente de IA não está disponível neste momento. Releia a explicação da questão e tente identificar o conceito principal.';
    }
  }

  function escapeHtml(value) {
    return String(value).replace(
      /[&<>"']/g,
      (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]
    );
  }

  async function init() {
    if (!token) {
      location.href = 'index.html';
      return;
    }
    try {
      config = JSON.parse(sessionStorage.getItem('gie_challenge') || '{}');
      if (!config.count) throw new Error('Configuração do desafio não encontrada. Volte à mapa.');
      addStars(0);
      sessionId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      $('#next-question').addEventListener('click', () => {
        if (config.gameId === 'memoria-conceitos') {
          finish();
          return;
        }
        index += 1;
        renderQuestion();
      });
      if (config.gameId === 'memoria-conceitos') {
        await renderMemoryGame();
        return;
      }
      const response = await GIE.request(
        `/api/atividades?ano=${config.grade}${config.subject !== 'Todas' ? `&materia=${encodeURIComponent(config.subject)}` : ''}`
      );
      questions = response.atividades || [];
      const inicio = Number(config.start) || 0;
      questions = questions.slice(inicio, inicio + config.count);
      if (!questions.length) throw new Error('Nenhuma fase nesta seleção. Volte ao mapa.');
      $('#ouvir').addEventListener('click', speak);
      $('#ask-navi').addEventListener('click', askNavi);
      renderQuestion();
    } catch (error) {
      $('#question-title').textContent = 'Não foi possível iniciar este desafio';
      $('#question-context').hidden = false;
      $('#question-context').textContent = error.message;
      $('#regra').hidden = true;
      $('#answer-options').innerHTML = '<a class="botao" href="atividades.html">Voltar ao mapa</a>';
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
