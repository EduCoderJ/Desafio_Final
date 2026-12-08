(() => {
  const $ = s => document.querySelector(s), esc = GIE.escapeHtml;
  let user, curriculum;
  const grades = { iniciais: [1,2,3,4,5], finais: [6,7,8,9] }, stageFor = grade => grade <= 5 ? 'iniciais' : 'finais';
  const subjects = stage => curriculum[stage === 'iniciais' ? 'anosIniciais' : 'anosFinais'].disciplinas;
  const options = (select, entries, selected) => select.replaceChildren(...entries.map(entry => { const [value, text] = Array.isArray(entry) ? entry : [entry, entry]; return new Option(text, value, false, String(value) === String(selected)); }));
  async function renderTracks() {
    const grid = $('#track-grid'); if (!grid) return;
    const selector = document.createElement('select'); selector.id = 'track-year'; selector.setAttribute('aria-label', 'Ano das trilhas');
    options(selector, Array.from({ length: 9 }, (_, i) => [i + 1, `${i + 1}º ano`]), user.ano); $('#path-copy').after(selector);
    let sequence = 0;
    const render = async () => {
      const serial = ++sequence, grade = Number(selector.value); $('#path-title').textContent = `Percursos do ${grade}º ano`; $('#path-copy').textContent = 'Cada etapa corresponde a um conceito. Seu progresso é salvo quando você acerta uma fase.'; grid.textContent = 'Carregando seus percursos...';
      try { const result = await GIE.request(`/api/trilhas?ano=${grade}`); if (serial !== sequence) return;
        grid.innerHTML = result.trilhas.map(track => `<article class="cartao"><h2>${esc(track.title)}</h2><strong>${esc(track.subject)}</strong><p>${track.completed} de ${track.total} conceitos concluídos</p><progress max="${track.total}" value="${track.completed}" aria-label="Progresso em ${esc(track.title)}"></progress><ol class="etapas-trilha">${track.steps.map(step => `<li><strong>${step.completed ? '✓ ' : ''}${esc(step.title)}</strong><small>${esc(step.concept)}</small></li>`).join('')}</ol><a class="botao botao-claro" href="atividades.html?ano=${grade}&materia=${encodeURIComponent(track.subject)}${track.next ? '&fase=' + encodeURIComponent(track.next) : ''}">${track.next ? 'Continuar percurso' : 'Revisar percurso'}</a></article>`).join('') || '<article class="cartao"><h2>Novos percursos em preparação</h2><p>Este ano ainda aguarda questões revisadas. Você pode explorar os componentes no catálogo e praticar com o conteúdo disponível no mapa.</p><a href="catalogo.html">Explorar catálogo</a></article>';
      } catch (error) { grid.textContent = error.message; }
    };
    selector.addEventListener('change', render); await render();
  }
  function renderCatalog() {
    const grid = $('#subject-grid'); if (!grid) return;
    const stage = $('#catalog-stage'), grade = $('#catalog-grade'), subject = $('#catalog-subject'), search = $('#catalog-search'), query = new URLSearchParams(location.search);
    stage.value = stageFor(user.ano); search.value = query.get('q') || '';
    const fill = () => { options(grade, grades[stage.value].map(n => [n, `${n}º ano`]), user.ano); options(subject, ['Todas as disciplinas', ...subjects(stage.value), ...curriculum.complementares], query.get('disciplina') || 'Todas as disciplinas'); };
    const render = () => {
      const items = [...subjects(stage.value), ...curriculum.complementares].filter(s => (subject.value === 'Todas as disciplinas' || subject.value === s) && s.toLocaleLowerCase('pt-BR').includes(search.value.toLocaleLowerCase('pt-BR')));
      $('#catalog-results-title').textContent = `Conteúdos para ${grade.value}º ano`; $('#catalog-count').textContent = `${items.length} componentes e percursos`;
      const coverage = curriculum.cobertura.find(c => c.ano === Number(grade.value));
      grid.innerHTML = items.map(s => { const total = coverage?.disciplinas.find(d => d.materia === s)?.total || 0;
        return `<article class="cartao"><h3>${esc(s)}</h3>${curriculum.complementares.includes(s) ? '<strong>Percurso complementar</strong>' : ''}<p>${total ? `${total} fases cadastradas para praticar.` : 'Este componente aguarda um banco de questões revisado.'}</p>${total ? `<a class="botao botao-claro" href="atividades.html?ano=${grade.value}&materia=${encodeURIComponent(s)}">Ver fases</a>` : '<span class="selo">Conteúdo em preparação</span>'}</article>`;
      }).join('') || '<article class="cartao">Nenhum componente corresponde à pesquisa.</article>';
    };
    stage.addEventListener('change', () => { fill(); render(); }); [grade, subject].forEach(el => el.addEventListener('change', render)); search.addEventListener('input', render); fill(); render();
    const note = document.createElement('p'); note.className = 'painel'; note.textContent = curriculum.observacoes.join(' '); grid.after(note);
  }
  async function renderStatus() {
    const mark = (selector, ok, text) => { const el = $(selector); if (el) { el.textContent = text; el.classList.toggle('certo', ok); } };
    try { const r = await GIE.request('/api/saude'); $('#apiStatus').textContent = `Servidor e banco respondendo, com ${r.atividadesDisponiveis} fases cadastradas.`; mark('#api-node', true, 'Ativo'); mark('#api-ia', r.iaServiceAtivo, r.iaServiceAtivo ? 'Ativo' : 'Desligado'); mark('#api-n8n', r.n8nConfigurado, r.n8nConfigurado ? 'Configurado' : 'Não configurado'); }
    catch (error) { $('#apiStatus').textContent = error.message; mark('#api-node', false, 'Indisponível'); }
  }
  document.addEventListener('DOMContentLoaded', async () => {
    try {
      user = await GIE.getStudent(); if ($('#header-xp')) $('#header-xp').textContent = `${user.xpTotal} XP`; if ($('#header-avatar')) $('#header-avatar').textContent = user.nome.charAt(0).toUpperCase();
      if ($('#subject-grid')) { curriculum = await GIE.request('/api/catalogo'); renderCatalog(); }
      await renderTracks(); if ($('#apiStatus')) await renderStatus();
      $('#help-search')?.addEventListener('input', event => { const term = event.target.value.toLocaleLowerCase('pt-BR'); document.querySelectorAll('.help-card,.help-article').forEach(el => { el.hidden = !el.textContent.toLocaleLowerCase('pt-BR').includes(term); }); });
    } catch (error) { GIE.notify(error.message); }
  });
})();
