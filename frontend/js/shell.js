// Barra superior única. A página indica o item ativo em data-nav.
(() => {
  const topo = document.querySelector('#topo[data-nav]');
  if (!topo) return;
  const atual = topo.dataset.nav;
  const familia = atual === 'familia';
  const itens = familia
    ? [['familia', 'familia.html', 'Família']]
    : [
        ['inicio', 'aluno.html', 'Início'],
        ['mapa', 'atividades.html', 'Mapa'],
        ['familia', 'familia.html', 'Família'],
        ['ajuda', 'ajuda.html', 'Ajuda']
      ];
  topo.innerHTML = `
    <a class="marca" href="${familia ? 'index.html' : 'aluno.html'}"><i></i>GIEducation</a>
    <nav class="menu" aria-label="Menu principal">${itens
      .map(([id, href, nome]) => `<a href="${href}"${atual === id ? ' aria-current="page"' : ''}>${nome}</a>`)
      .join('')}</nav>
    ${familia ? '' : `<div class="chip">${MUNDO.estrela(24)}<span id="header-xp">0 XP</span></div>`}
    <button class="chip" id="logout-button" type="button">${familia ? '' : '<span class="avatar" id="header-avatar">E</span>'}Sair</button>`;
  topo.querySelector('#logout-button').addEventListener('click', () => {
    sessionStorage.clear();
    localStorage.removeItem('gie_user');
    location.href = 'index.html';
  });
})();
