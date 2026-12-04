(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const subjects = {
    iniciais: [
      'Língua Portuguesa',
      'Matemática',
      'Ciências',
      'História',
      'Geografia',
      'Arte',
      'Educação Física',
      'Ensino Religioso'
    ],
    finais: [
      'Língua Portuguesa',
      'Matemática',
      'Ciências',
      'História',
      'Geografia',
      'Arte',
      'Educação Física',
      'Ensino Religioso',
      'Língua Inglesa',
      'Projetos de Vida'
    ]
  };
  const grades = { iniciais: [1, 2, 3, 4, 5], finais: [6, 7, 8, 9] };
  let user = GIE.read('gie_user', {}) || {};
  let grade = Number(user.ano || user.grade || 5);
  let stage = grade <= 5 ? 'iniciais' : 'finais';
  const setOptions = (select, values, selected) => {
    if (!select) return;
    select.innerHTML = values
      .map((v) => `<option value="${String(v).replaceAll('"', '&quot;')}">${v}</option>`)
      .join('');
    if (selected !== undefined && values.includes(selected)) select.value = selected;
  };
  async function getProfile() {
    if (!sessionStorage.getItem('gie_token')) {
      location.href = 'index.html';
      return null;
    }
    try {
      const r = await GIE.request('/api/me');
      if (r.aluno) {
        user = r.aluno;
        grade = Number(user.ano || user.grade || 5);
        stage = grade <= 5 ? 'iniciais' : 'finais';
        GIE.write('gie_user', r.aluno);
        return r.aluno;
      }
    } catch (e) {
      if (e.message.includes('401') || e.message.toLowerCase().includes('sessão')) {
        sessionStorage.removeItem('gie_token');
        location.href = 'index.html';
        return null;
      }
    }
    return user;
  }
  function renderTracks() {
    const container = $('#track-grid');
    if (!container) return;
    const activeStage = grade <= 5 ? 'Anos iniciais' : 'Anos finais';
    $('#path-title').textContent = `Trilhas para o ${grade}º ano`;
    $('#path-copy').textContent =
      `Seu cadastro indica ${activeStage.toLowerCase()}. Você pode explorar outras etapas, mas estas são suas recomendações iniciais.`;
    const tracks = [
      ['Matemática em Ação', 'Matemática', 'Raciocínio, números, medidas e resolução de problemas.', '∑', 'math'],
      [
        'Clube dos Leitores',
        'Língua Portuguesa',
        'Leitura, interpretação, oralidade e produção textual.',
        'Aa',
        'read'
      ],
      [
        'Laboratório de Descobertas',
        'Ciências',
        'Observe fenômenos, investigue e construa explicações.',
        '⚗',
        'science'
      ],
      ['Memórias e Sociedades', 'História', 'Pessoas, tempos, culturas e transformações.', '⌛', 'history'],
      ['Exploradores do Espaço', 'Geografia', 'Paisagens, mapas, território e relações espaciais.', '◎', 'geo'],
      [
        'Expressões e Movimento',
        'Arte e Educação Física',
        'Criação, expressão, corpo e práticas culturais.',
        '✦',
        'arts'
      ]
    ];
    container.innerHTML = tracks
      .map(
        (t) =>
          `<article class="cartao"><h3>${t[0]}</h3><strong>${t[1]}</strong><p>${t[2]}</p><a class="botao botao-claro" href="catalogo.html?disciplina=${encodeURIComponent(t[1])}">Explorar trilha</a></article>`
      )
      .join('');
  }
  async function renderCatalog() {
    const stageEl = $('#catalog-stage'),
      gradeEl = $('#catalog-grade'),
      subjectEl = $('#catalog-subject'),
      grid = $('#subject-grid');
    if (!grid) return;
    const query = new URLSearchParams(location.search);
    const requestedSubject = query.get('disciplina');
    const fillGrades = () =>
      setOptions(
        gradeEl,
        grades[stageEl.value].map((n) => `${n}º ano`),
        `${grade}º ano`
      );
    const fillSubjects = () => {
      const list = subjects[stageEl.value];
      setOptions(
        subjectEl,
        ['Todas as disciplinas', ...list, ...(stageEl.value === 'finais' ? ['Projetos de Vida'] : [])],
        requestedSubject || 'Todas as disciplinas'
      );
    };
    stageEl.value = stage;
    fillGrades();
    fillSubjects();
    const render = () => {
      const g = gradeEl.value,
        subject = subjectEl.value,
        term = ($('#catalog-search').value || '').toLocaleLowerCase('pt-BR');
      const items = subjects[stageEl.value]
        .concat(stageEl.value === 'finais' ? ['Projetos de Vida'] : [])
        .filter(
          (s) => (subject === 'Todas as disciplinas' || s === subject) && s.toLocaleLowerCase('pt-BR').includes(term)
        );
      $('#catalog-results-title').textContent = `Conteúdos para ${g}`;
      $('#catalog-count').textContent = `${items.length} componentes nesta visualização`;
      grid.innerHTML = items
        .map(
          (s) =>
            `<article class="cartao"><h3>${s}</h3><p>${subjectDescription(s)}</p><button class="botao botao-claro" type="button" data-subject-open="${s}">Ver fases</button></article>`
        )
        .join('');
      if (!items.length) grid.innerHTML = '<p class="sobre-ceu">Nenhuma matéria corresponde à pesquisa.</p>';
    };
    stageEl.addEventListener('change', () => {
      fillGrades();
      fillSubjects();
      render();
    });
    gradeEl.addEventListener('change', render);
    subjectEl.addEventListener('change', render);
    $('#catalog-search').addEventListener('input', render);
    grid.addEventListener('click', (e) => {
      const b = e.target.closest('[data-subject-open]');
      if (!b) return;
      const s = b.dataset.subjectOpen;
      location.href = `atividades.html?ano=${gradeEl.value.match(/\d+/)[0]}&materia=${encodeURIComponent(s)}`;
    });
    render();
  }
  function subjectDescription(s) {
    return (
      {
        'Língua Portuguesa': 'Leitura, oralidade, análise linguística e produção de textos.',
        Matemática: 'Números, álgebra, geometria, grandezas, medidas e probabilidade.',
        Ciências: 'Matéria, energia, vida, evolução, Terra e universo.',
        História: 'Temporalidades, sujeitos, culturas, sociedades e fontes históricas.',
        Geografia: 'Espaço geográfico, território, natureza, paisagens e cartografia.',
        Arte: 'Artes visuais, dança, música, teatro e processos de criação.',
        'Educação Física': 'Brincadeiras, jogos, esportes, ginásticas, danças e lutas.',
        'Ensino Religioso': 'Identidades, manifestações, tradições, diversidade e respeito.',
        'Língua Inglesa': 'Interação, repertório linguístico, leitura e comunicação.',
        'Projetos de Vida': 'Interesses, planejamento, convivência e desenvolvimento de projetos.'
      }[s] || 'Conteúdos organizados por objetivos de aprendizagem.'
    );
  }
  async function renderStatus() {
    const marca = (id, ok, texto) => {
      $(id).textContent = texto;
      $(id).classList.toggle('certo', ok);
    };
    try {
      const r = await GIE.request('/api/saude');
      $('#apiStatus').textContent = `Servidor respondendo, com ${r.atividadesDisponiveis} atividades carregadas.`;
      marca('#api-node', true, 'Ativo');
      marca('#api-ia', Boolean(r.iaServiceAtivo), r.iaServiceAtivo ? 'Ativo' : 'Desligado');
      marca('#api-n8n', Boolean(r.n8nConfigurado), r.n8nConfigurado ? 'Configurado' : 'Não configurado');
    } catch (error) {
      $('#apiStatus').textContent = error.message;
    }
  }
  function renderHelp() {
    const search = $('#help-search');
    if (!search) return;
    search.addEventListener('input', () => {
      const term = search.value.toLocaleLowerCase('pt-BR');
      $$('.help-card, .help-article').forEach((el) => {
        el.hidden = !!term && !el.textContent.toLocaleLowerCase('pt-BR').includes(term);
      });
    });
  }
  async function init() {
    await getProfile();
    const nome = user.nome || 'Estudante';
    const set = (seletor, texto) => {
      const el = $(seletor);
      if (el) el.textContent = texto;
    };
    set('#header-xp', `${Number(user.xpTotal || 0).toLocaleString('pt-BR')} XP`);
    set('#header-avatar', nome.charAt(0).toUpperCase());
    if (document.body.dataset.page === 'trilhas') renderTracks();
    if (document.body.dataset.page === 'catalogo') renderCatalog();
    if (document.body.dataset.page === 'ajuda') renderHelp();
    if (document.body.dataset.page === 'apis') renderStatus();
  }
  document.addEventListener('DOMContentLoaded', init);
})();
