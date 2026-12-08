// Mapa de fases: cada atividade é uma ilha. As opções vêm do conteúdo cadastrado.
document.addEventListener('DOMContentLoaded', async () => {
  const $ = (s) => document.querySelector(s), esc = GIE.escapeHtml;
  const jogos = [
    ['desafio-milhao', 'Desafio do Milhão', 'Uma rodada de até 50 desafios desta ilha.', '#ffc12e'],
    ['memoria-conceitos', 'Memória dos Conceitos', 'Encontre os pares de cartas.', '#7b55d9'],
    ['escape-cientifico', 'Escape Room Científico', 'Resolva pistas para abrir as salas.', '#1f9e86'],
    ['museu-historia', 'Museu Interativo', 'Visite exposições e responda desafios.', '#ef6a4c']
  ];
  const aviso = $('#challenge-message');
  let atividades = [];
  let tentativas = [];
  let estadoAtual;
  let iniciando = false;
  try {
    const [banco, estado] = await Promise.all([GIE.request('/api/atividades'), GIE.request('/api/estado')]);
    estadoAtual = estado;
    atividades = banco.atividades || [];
    tentativas = estado.tentativas || [];
  } catch (error) {
    aviso.textContent = error.message || 'Não foi possível carregar o mapa.';
    return;
  }
  if (!atividades.length) { aviso.textContent = 'Novas ilhas estão em preparação. Ainda não há fases cadastradas.'; return; }
  const feitas = new Set(estadoAtual.atividadesConcluidas);
  const jogadas = new Set(estadoAtual.atividadesJogadas);
  const consulta = new URLSearchParams(location.search);
  const doPerfil = Number(estadoAtual.aluno.ano);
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


  async function jogar(jogo, inicio) {
    if (iniciando) return; iniciando = true;
    const lista = fases(), count = jogo === 'memoria-conceitos' ? Math.min(10, lista.length) : Math.min(50, lista.length - inicio);
    document.querySelectorAll('#jogar,[data-jogo]').forEach(b => b.disabled = true); aviso.textContent = 'Preparando sua expedição...';
    try {
      const session = await GIE.request('/api/sessoes', { method: 'POST', body: JSON.stringify({ gameId: jogo, grade: ano, subject: materia, count, ...(jogo === 'expedicao' ? { startActivityId: lista[inicio].id } : {}) }) });
      GIE.write('gie_active_session', session.id); location.href = 'atividade-execucao.html?sessao=' + session.id;
    } catch (error) { aviso.textContent = error.message; iniciando = false; document.querySelectorAll('#jogar,[data-jogo]').forEach(b => b.disabled = false); }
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
    if (!materias.includes(materia)) { if (materia) aviso.textContent = `Ainda não há fases de ${materia} para o ${ano}º ano. Mostrando ${materias[0]}.`; materia = materias[0]; }
    const lista = fases();
    const atual = primeiraAberta();
    const solicitada = lista.findIndex(a => a.id === consulta.get('fase'));
    escolhida = solicitada >= 0 ? solicitada : atual;
    $('#mapa-titulo').textContent = `Arquipélago da ${materia}`;
    $('#mapa-sub').textContent =
      `${ano}º ano, ${lista.filter((a) => feitas.has(a.id)).length} de ${lista.length} fases concluídas`;
    $('#abas').innerHTML = materias
      .map((m) => `<button type="button" class="aba" aria-pressed="${m === materia}" data-materia="${esc(m)}">${esc(m)}</button>`)
      .join('');
    $('#mapa').innerHTML = lista
      .map((fase, i) => {
        const estado = feitas.has(fase.id) ? 'concluída' : jogadas.has(fase.id) ? 'para revisar' : 'nova';
        return `<button type="button" class="fase" data-fase="${i}" aria-label="Fase ${i + 1}: ${esc(fase.titulo)}, ${estado}">${i === atual && !feitas.has(fase.id) ? '<span class="marcador">Você</span>' : ''}<span class="desenho flutua">${MUNDO.cena(fase.id)}</span><span class="fase-nome">Fase ${i + 1}${feitas.has(fase.id) ? MUNDO.estrela(22) : ''}</span></button>`;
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
  try { const active = (await GIE.request('/api/sessoes/ativa')).sessao; if (active) { const link = document.createElement('a'); link.className = 'botao botao-claro'; link.href = 'atividade-execucao.html?sessao=' + active.id; link.textContent = 'Retomar ' + active.config.gameTitle + ' (' + active.attempts.length + '/' + active.total + ')'; aviso.after(link); } } catch (e) { GIE.notify(e.message); }
});
