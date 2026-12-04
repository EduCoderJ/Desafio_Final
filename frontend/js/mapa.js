// Mapa de fases: cada atividade é uma ilha. As opções vêm do conteúdo cadastrado.
document.addEventListener('DOMContentLoaded', async () => {
  const $ = (s) => document.querySelector(s);
  if (!sessionStorage.getItem('gie_token')) return;
  const jogos = [
    ['desafio-milhao', 'Desafio do Milhão', 'Todas as perguntas da ilha, em sequência.', '#ffc12e'],
    ['memoria-conceitos', 'Memória dos Conceitos', 'Encontre os pares de cartas.', '#7b55d9'],
    ['escape-cientifico', 'Escape Room Científico', 'Resolva pistas para abrir as salas.', '#1f9e86'],
    ['museu-historia', 'Museu Interativo', 'Visite exposições e responda desafios.', '#ef6a4c']
  ];
  const aviso = $('#challenge-message');
  let atividades = [];
  let tentativas = [];
  try {
    const [banco, estado] = await Promise.all([GIE.request('/api/atividades'), GIE.request('/api/estado')]);
    atividades = banco.atividades || [];
    tentativas = estado.tentativas || [];
  } catch (error) {
    aviso.textContent = error.message || 'Não foi possível carregar o mapa.';
    return;
  }
  const feitas = new Set(tentativas.filter((t) => t.acertou).map((t) => t.atividadeId));
  const jogadas = new Set(tentativas.map((t) => t.atividadeId));
  const consulta = new URLSearchParams(location.search);
  const doPerfil = Number((GIE.read('gie_user', {}) || {}).ano);
  const anos = [...new Set(atividades.map((a) => a.ano))].sort((a, b) => a - b);
  const pedido = Number(consulta.get('ano')) || doPerfil;
  let ano = anos.includes(pedido) ? pedido : anos[0];
  let materia = consulta.get('materia') || 'Matemática';
  let escolhida = 0;
  if (pedido && !anos.includes(pedido))
    aviso.textContent = `Ainda não há fases para o ${pedido}º ano. Você pode praticar com os anos disponíveis.`;

  const materiasDoAno = () =>
    [...new Set(atividades.filter((a) => a.ano === ano).map((a) => a.materia))].sort().reverse();
  const fases = () => atividades.filter((a) => a.ano === ano && a.materia === materia);
  const primeiraAberta = () =>
    Math.max(
      0,
      fases().findIndex((a) => !feitas.has(a.id))
    );

  function jogar(jogo, inicio) {
    const lista = fases();
    const quantidade = jogo === 'memoria-conceitos' ? Math.min(10, lista.length) : lista.length - inicio;
    const titulo = (jogos.find((j) => j[0] === jogo) || [])[1] || 'Expedição';
    sessionStorage.setItem(
      'gie_challenge',
      JSON.stringify({
        gameId: jogo,
        gameTitle: titulo,
        grade: ano,
        subject: materia,
        count: quantidade,
        start: inicio
      })
    );
    location.href = 'atividade-execucao.html';
  }

  function detalhar() {
    const fase = fases()[escolhida];
    $('#missao').hidden = !fase;
    if (!fase) return;
    $('#fase-titulo').textContent = `Fase ${escolhida + 1}: ${fase.titulo}`;
    $('#fase-texto').textContent = fase.enunciado;
    $('#jogar').textContent = feitas.has(fase.id) ? 'Jogar de novo' : `Jogar fase ${escolhida + 1}`;
    document.querySelectorAll('.fase').forEach((el, i) => el.setAttribute('aria-pressed', String(i === escolhida)));
  }

  function desenhar() {
    const materias = materiasDoAno();
    if (!materias.includes(materia)) materia = materias[0];
    const lista = fases();
    const atual = primeiraAberta();
    escolhida = atual;
    $('#mapa-titulo').textContent = `Arquipélago da ${materia}`;
    $('#mapa-sub').textContent =
      `${ano}º ano, ${lista.filter((a) => feitas.has(a.id)).length} de ${lista.length} fases concluídas`;
    $('#abas').innerHTML = materias
      .map((m) => `<button type="button" class="aba" aria-pressed="${m === materia}" data-materia="${m}">${m}</button>`)
      .join('');
    $('#mapa').innerHTML = lista
      .map((fase, i) => {
        const estado = feitas.has(fase.id) ? 'concluída' : jogadas.has(fase.id) ? 'para revisar' : 'nova';
        return `<button type="button" class="fase" data-fase="${i}" aria-label="Fase ${i + 1}: ${fase.titulo}, ${estado}">${i === atual && !feitas.has(fase.id) ? '<span class="marcador">Você</span>' : ''}<span class="desenho flutua">${MUNDO.cena(fase.id)}</span><span class="fase-nome">Fase ${i + 1}${feitas.has(fase.id) ? MUNDO.estrela(22) : ''}</span></button>`;
      })
      .join('');
    detalhar();
  }

  $('#game-grade').innerHTML = anos.map((n) => `<option value="${n}">${n}º ano</option>`).join('');
  $('#game-grade').value = String(ano);
  $('#game-grade').addEventListener('change', (e) => {
    ano = Number(e.target.value);
    aviso.textContent = '';
    desenhar();
  });
  $('#abas').addEventListener('click', (e) => {
    const botao = e.target.closest('[data-materia]');
    if (!botao) return;
    materia = botao.dataset.materia;
    desenhar();
  });
  $('#mapa').addEventListener('click', (e) => {
    const botao = e.target.closest('[data-fase]');
    if (!botao) return;
    escolhida = Number(botao.dataset.fase);
    detalhar();
  });
  $('#jogar').addEventListener('click', () => jogar('expedicao', escolhida));
  $('#game-grid').innerHTML = jogos
    .map(
      ([id, nome, texto, cor]) =>
        `<button type="button" class="jogo game-choice" data-jogo="${id}"><i style="background:${cor}"></i><strong>${nome}</strong><span>${texto}</span></button>`
    )
    .join('');
  $('#game-grid').addEventListener('click', (e) => {
    const botao = e.target.closest('[data-jogo]');
    if (botao) jogar(botao.dataset.jogo, 0);
  });
  desenhar();
});
