(() => {
  const $ = (s, r=document) => r.querySelector(s);
  const $$ = (s, r=document) => [...r.querySelectorAll(s)];
  const subjects = {
    iniciais:['Língua Portuguesa','Matemática','Ciências','História','Geografia','Arte','Educação Física','Ensino Religioso'],
    finais:['Língua Portuguesa','Matemática','Ciências','História','Geografia','Arte','Educação Física','Ensino Religioso','Língua Inglesa','Projetos de Vida']
  };
  const grades = { iniciais:[1,2,3,4,5], finais:[6,7,8,9] };
  const games = [
    ['desafio-milhao','Desafio do Milhão','Quiz progressivo, alternativas e pontuação.','01','game'],
    ['memoria-conceitos','Memória dos Conceitos','Associe termos, imagens, fórmulas e definições.','02','brain'],
    ['escape-cientifico','Escape Room Científico','Resolva pistas e enigmas para avançar.','03','key'],
    ['museu-historia','Museu Interativo da História','Explore exposições e responda desafios.','04','museum'],
    ['matematica-acao','Matemática em Ação','Situações-problema e raciocínio numérico.','05','math'],
    ['tabuada-relampago','Desafio da Tabuada','Rodadas curtas de multiplicação.','06','zap'],
    ['caca-palavras','Caça às Palavras','Vocabulário e conceitos por disciplina.','07','search'],
    ['detetives-leitura','Detetives da Leitura','Interpretação, pistas e inferências.','08','book'],
    ['laboratorio-virtual','Laboratório Virtual','Hipóteses, observação e evidências.','09','flask'],
    ['exploradores-planeta','Exploradores do Planeta','Mapas, paisagens e territórios.','10','globe'],
    ['linha-tempo','Linha do Tempo','Acontecimentos e temporalidade.','11','time'],
    ['oficina-escrita','Oficina de Escrita','Planejamento e revisão de textos.','12','pen'],
    ['batalha-fracoes','Batalha das Frações','Comparação e resolução de frações.','13','pie'],
    ['english-quest','English Quest','Vocabulário, leitura e expressões.','14','lang'],
    ['galeria-artes','Galeria das Artes','Artes visuais, música, dança e teatro.','15','art'],
    ['corpo-movimento','Corpo em Movimento','Jogos, esportes e práticas corporais.','16','move'],
    ['culturas-respeito','Culturas, Identidades e Respeito','Diversidade, tradições e convivência.','17','heart'],
    ['missao-sustentabilidade','Missão Sustentabilidade','Ambiente, consumo e cuidado coletivo.','18','leaf'],
    ['pensamento-logico','Desafio do Pensamento Lógico','Padrões, sequências e problemas.','19','logic'],
    ['projeto-vida','Projeto de Vida','Interesses, metas e planejamento.','20','compass']
  ];
  let user = GIE.read('gie_user', {}) || {};
  let grade = Number(user.ano || user.grade || 5);
  let stage = grade <= 5 ? 'iniciais' : 'finais';
  const setOptions = (select, values, selected) => {
    if (!select) return;
    select.innerHTML = values.map(v => `<option value="${String(v).replaceAll('"','&quot;')}">${v}</option>`).join('');
    if (selected !== undefined && values.includes(selected)) select.value = selected;
  };
  function mountShell() {
    const sidebar = $('#sidebar');
    if (!sidebar) return;
    const name = user.nome || user.display_name || 'Estudante';
    const avatar = name.trim().charAt(0).toUpperCase() || 'A';
    $('#sidebar-name') && ($('#sidebar-name').textContent = name);
    $('#sidebar-grade') && ($('#sidebar-grade').textContent = `${grade}º ano`);
    $('#sidebar-avatar') && ($('#sidebar-avatar').textContent = avatar);
    $('#header-avatar') && ($('#header-avatar').textContent = avatar);
    $('#header-xp') && ($('#header-xp').textContent = `${Number(user.xpTotal || 0).toLocaleString('pt-BR')} XP`);
    $('#page-grade') && ($('#page-grade').textContent = `${grade}º ano · ${stage === 'iniciais' ? 'Anos iniciais' : 'Anos finais'}`);
    $('#menu-toggle')?.addEventListener('click', () => sidebar.classList.toggle('open'));
    $('#logout-button')?.addEventListener('click', () => { sessionStorage.removeItem('gie_token'); GIE.write('gie_user', null); location.href='index.html'; });
    $('#navi-help')?.addEventListener('click', () => alert('O Navi poderá orientar você dentro das atividades. Abra uma atividade para pedir uma dica contextual.'));
    document.addEventListener('click', e => { if (sidebar.classList.contains('open') && !sidebar.contains(e.target) && !$('#menu-toggle')?.contains(e.target)) sidebar.classList.remove('open'); });
  }
  const toast = message => { const el=$('#toast'); if(!el)return; el.textContent=message; el.classList.add('show'); setTimeout(()=>el.classList.remove('show'),3500); };
  async function getProfile() {
    if (!sessionStorage.getItem('gie_token')) { location.href='index.html'; return null; }
    try { const r=await GIE.request('/api/me'); if(r.aluno){user=r.aluno;grade=Number(user.ano||user.grade||5);stage=grade<=5?'iniciais':'finais';GIE.write('gie_user',r.aluno);return r.aluno;} }
    catch(e){ if(e.message.includes('401') || e.message.toLowerCase().includes('sessão')) {sessionStorage.removeItem('gie_token');location.href='index.html';return null;} }
    return user;
  }
  function renderTracks() {
    const container=$('#track-grid'); if(!container)return;
    const activeStage=grade<=5?'Anos iniciais':'Anos finais';
    $('#path-title').textContent=`Trilhas recomendadas · ${grade}º ano`;
    $('#path-copy').textContent=`Seu cadastro indica ${activeStage.toLowerCase()}. Você pode explorar outras etapas, mas estas são suas recomendações iniciais.`;
    const tracks=[
      ['Matemática em Ação','Matemática','Raciocínio, números, medidas e resolução de problemas.','∑','math'],
      ['Clube dos Leitores','Língua Portuguesa','Leitura, interpretação, oralidade e produção textual.','Aa','read'],
      ['Laboratório de Descobertas','Ciências','Observe fenômenos, investigue e construa explicações.','⚗','science'],
      ['Memórias e Sociedades','História','Pessoas, tempos, culturas e transformações.','⌛','history'],
      ['Exploradores do Espaço','Geografia','Paisagens, mapas, território e relações espaciais.','◎','geo'],
      ['Expressões e Movimento','Arte e Educação Física','Criação, expressão, corpo e práticas culturais.','✦','arts']
    ];
    container.innerHTML=tracks.map((t,i)=>`<article class="track-card"><div class="track-card-top"><span class="track-icon ${t[4]}">${t[3]}</span><span class="track-index">TRILHA 0${i+1}</span></div><span class="card-subject">${t[1].toUpperCase()}</span><h3>${t[0]}</h3><p>${t[2]}</p><div class="track-card-bottom"><span>${grade}º ano · recomendada</span><a href="catalogo.html?disciplina=${encodeURIComponent(t[1])}" aria-label="Explorar trilha">↗</a></div></article>`).join('');
  }
  async function renderCatalog() {
    const stageEl=$('#catalog-stage'), gradeEl=$('#catalog-grade'), subjectEl=$('#catalog-subject'), grid=$('#subject-grid'); if(!grid)return;
    const query=new URLSearchParams(location.search); const requestedSubject=query.get('disciplina');
    const fillGrades=()=>setOptions(gradeEl,grades[stageEl.value].map(n=>`${n}º ano`),`${grade}º ano`);
    const fillSubjects=()=>{const list=subjects[stageEl.value];setOptions(subjectEl,['Todas as disciplinas',...list,...(stageEl.value==='finais'?['Projetos de Vida']:[])],requestedSubject||'Todas as disciplinas');};
    stageEl.value=stage; fillGrades();fillSubjects();
    const render=()=>{
      const g=gradeEl.value, subject=subjectEl.value, term=($('#catalog-search').value||'').toLocaleLowerCase('pt-BR');
      const items=subjects[stageEl.value].concat(stageEl.value==='finais'?['Projetos de Vida']:[]).filter(s=>(subject==='Todas as disciplinas'||s===subject)&&s.toLocaleLowerCase('pt-BR').includes(term));
      $('#catalog-results-title').textContent=`Conteúdos para ${g}`;$('#catalog-count').textContent=`${items.length} componentes nesta visualização`;
      grid.innerHTML=items.map((s,i)=>`<article class="subject-card"><div class="subject-card-icon">${['Aa','∑','⚗','⌛','◎','✦','◉','◇','A↔','✧'][subjects[stageEl.value].indexOf(s)]||'✦'}</div><span class="card-subject">${stageEl.value==='iniciais'?'ANOS INICIAIS':'ANOS FINAIS'} · ${g.toUpperCase()}</span><h3>${s}</h3><p>${subjectDescription(s)}</p><div class="subject-card-footer"><span class="content-status">Biblioteca curricular</span><button class="button button-outline" data-subject-open="${s}">Explorar conteúdo →</button></div></article>`).join('');
      if(!items.length)grid.innerHTML='<p class="empty-message">Nenhuma disciplina corresponde à pesquisa.</p>';
    };
    stageEl.addEventListener('change',()=>{fillGrades();fillSubjects();render();});gradeEl.addEventListener('change',render);subjectEl.addEventListener('change',render);$('#catalog-search').addEventListener('input',render);grid.addEventListener('click',e=>{const b=e.target.closest('[data-subject-open]');if(!b)return;const s=b.dataset.subjectOpen;location.href=`atividades.html?ano=${gradeEl.value.match(/\d+/)[0]}&materia=${encodeURIComponent(s)}`;});render();
  }
  function subjectDescription(s) {return ({'Língua Portuguesa':'Leitura, oralidade, análise linguística e produção de textos.','Matemática':'Números, álgebra, geometria, grandezas, medidas e probabilidade.','Ciências':'Matéria, energia, vida, evolução, Terra e universo.','História':'Temporalidades, sujeitos, culturas, sociedades e fontes históricas.','Geografia':'Espaço geográfico, território, natureza, paisagens e cartografia.','Arte':'Artes visuais, dança, música, teatro e processos de criação.','Educação Física':'Brincadeiras, jogos, esportes, ginásticas, danças e lutas.','Ensino Religioso':'Identidades, manifestações, tradições, diversidade e respeito.','Língua Inglesa':'Interação, repertório linguístico, leitura e comunicação.','Projetos de Vida':'Interesses, planejamento, convivência e desenvolvimento de projetos.'})[s]||'Conteúdos organizados por objetivos de aprendizagem.';}
  function renderGames() {
    const grid=$('#game-grid'); if(!grid)return;
    grid.innerHTML=games.map(g=>`<article class="game-card ${g[0]==='desafio-milhao'?'game-featured':''}"><div class="game-card-top"><span class="game-number">${g[3]}</span><span class="game-glyph">${g[4]==='game'?'✦':g[4]==='brain'?'◉':g[4]==='key'?'⌑':g[4]==='museum'?'⌂':'◇'}</span></div><h3>${g[1]}</h3><p>${g[2]}</p><div class="game-card-bottom"><span>${['desafio-milhao','memoria-conceitos','escape-cientifico','museu-historia'].includes(g[0])?'Mecânica inicial disponível':'Modelo de experiência'}</span><button type="button" data-select-game="${g[0]}">Selecionar →</button></div></article>`).join('');
    const gameSelect=$('#game-type');setOptions(gameSelect,games.map(g=>g[1]),'Desafio do Milhão');
    gameSelect.querySelectorAll('option').forEach((o,i)=>o.value=games[i][0]);
    const stageEl=$('#game-stage'),gradeEl=$('#game-grade'),subjectEl=$('#game-subject');stageEl.value=stage;const fill=()=>{setOptions(gradeEl,grades[stageEl.value].map(n=>`${n}º ano`),`${grade}º ano`);setOptions(subjectEl,['Todas',...subjects[stageEl.value]],'Todas');};fill();
    stageEl.addEventListener('change',fill);
    $('#game-grid').addEventListener('click',e=>{const b=e.target.closest('[data-select-game]');if(!b)return;const g=games.find(x=>x[0]===b.dataset.selectGame);gameSelect.value=g[0];$('#activity-config').scrollIntoView({behavior:'smooth'});toast(`${g[1]} selecionado. Configure seu desafio abaixo.`);});
    const qs=new URLSearchParams(location.search); if(qs.has('ano')){const n=Number(qs.get('ano'));stageEl.value=n<=5?'iniciais':'finais';fill();gradeEl.value=`${n}º ano`;} if(qs.has('materia'))subjectEl.value=qs.get('materia');
    $('#challenge-form').addEventListener('submit',async e=>{e.preventDefault();const config={gameId:gameSelect.value,gameTitle:games.find(g=>g[0]===gameSelect.value)?.[1]||'Desafio',stage:stageEl.value,grade:Number(gradeEl.value.match(/\d+/)[0]),subject:subjectEl.value,count:Number($('#game-count').value),difficulty:$('#game-difficulty').value,timing:$('input[name="timing"]:checked').value};const msg=$('#challenge-message');msg.textContent='Verificando o banco de questões disponível...';try{const q=await GIE.request(`/api/atividades?ano=${config.grade}${config.subject!=='Todas'?'&materia='+encodeURIComponent(config.subject):''}`);config.available=(q.atividades||[]).length; if(!['desafio-milhao','memoria-conceitos','escape-cientifico','museu-historia'].includes(config.gameId)){msg.textContent='Este formato já está no catálogo de experiências, mas sua mecânica específica ainda está em desenvolvimento. Nesta versão, estão disponíveis Desafio do Milhão, Memória dos Conceitos, Escape Room e Museu Interativo.';return;} if(config.available<config.count){msg.textContent=`Ainda não é possível iniciar com ${config.count} questões. Existem ${config.available} questões cadastradas para essa seleção. Não vamos repetir perguntas nem gerar conteúdo não revisado. Reduza a quantidade ou escolha outra disciplina/ano.`;return;} sessionStorage.setItem('gie_challenge',JSON.stringify(config));location.href='atividade-execucao.html';}catch(err){msg.textContent=err.message||'Não foi possível consultar as questões. Entre novamente e tente outra vez.';}});
  }
  function renderHelp(){const search=$('#help-search');if(!search)return;search.addEventListener('input',()=>{const term=search.value.toLocaleLowerCase('pt-BR');$$('.help-card, .help-article').forEach(el=>{el.hidden=!!term&&!el.textContent.toLocaleLowerCase('pt-BR').includes(term);});});}
  async function init(){mountShell();await getProfile();if(document.body.dataset.page==='trilhas')renderTracks();if(document.body.dataset.page==='catalogo')renderCatalog();if(document.body.dataset.page==='atividades')renderGames();if(document.body.dataset.page==='ajuda')renderHelp();}
  document.addEventListener('DOMContentLoaded',init);
})();