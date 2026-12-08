// Navi flutuante: tutor contextual presente no painel e durante as atividades.
document.addEventListener('DOMContentLoaded', () => {
  if (!window.GIE || document.querySelector('#navi-widget')) return;
  const root = document.createElement('section');
  root.id = 'navi-widget'; root.className = 'navi-widget';
  root.innerHTML = `
    <button class="navi-orb" id="navi-toggle" type="button" aria-label="Abrir tutor Navi" aria-expanded="false">
      <span class="navi-orb-face" aria-hidden="true">🤖</span><span class="navi-orb-label">NAVI</span>
    </button>
    <section class="navi-window" id="navi-window" aria-label="Navi, seu tutor" hidden>
      <header class="navi-window-head"><div class="navi-avatar" aria-hidden="true">🤖</div><div><strong>NAVI · SEU TUTOR IA 8-BIT</strong><small>Olá, Aprendiz! Vamos aprender juntos.</small></div><button class="navi-close" id="navi-close" type="button" aria-label="Fechar tutor">×</button></header>
      <div class="navi-stage"><span>✦</span> MISSÃO DE APRENDIZAGEM <span>✦</span></div>
      <div class="navi-messages" id="navi-messages" aria-live="polite"><p class="navi-bubble navi-bubble-bot">Oi! Posso dar pistas, explicar conceitos e ajudar você a revisar. Não vou entregar a resposta pronta. 🎮</p></div>
      <div class="navi-shortcuts"><button type="button" data-navi-prompt="Me ajude a revisar o que errei.">VER QUESTÕES ERRADAS</button><button type="button" data-navi-prompt="Me dê uma dica para entender melhor o conteúdo.">DICAS DE ESTUDO</button><button type="button" data-navi-prompt="Sugira um mini-desafio de reforço sobre o conteúdo atual, sem dar a resposta.">MINI-GAME DE REFORÇO</button></div>
      <form class="navi-compose" id="navi-form"><label class="sr-only" for="navi-input">Mensagem para o Navi</label><input id="navi-input" maxlength="500" placeholder="Escreva sua dúvida..." autocomplete="off"/><button type="submit" aria-label="Enviar mensagem">➤</button></form>
      <small class="navi-footnote">O Navi é um apoio de estudo. Confira e pense junto!</small>
    </section>`;
  document.body.append(root);
  const panel = root.querySelector('#navi-window'), toggle = root.querySelector('#navi-toggle'), messages = root.querySelector('#navi-messages'), input = root.querySelector('#navi-input'), form = root.querySelector('#navi-form');
  const open = () => { panel.hidden = false; toggle.setAttribute('aria-expanded', 'true'); input.focus(); };
  const close = () => { panel.hidden = true; toggle.setAttribute('aria-expanded', 'false'); toggle.focus(); };
  const add = (text, who='bot') => { const p=document.createElement('p'); p.className=`navi-bubble navi-bubble-${who}`; p.textContent=text; messages.append(p); messages.scrollTop=messages.scrollHeight; };
  const send = async (message) => {
    const clean=String(message||'').trim(); if(!clean) return;
    add(clean,'user'); input.value=''; const waiting=document.createElement('p'); waiting.className='navi-bubble navi-bubble-bot navi-waiting'; waiting.textContent='Navi está pensando...'; messages.append(waiting); messages.scrollTop=messages.scrollHeight;
    [...root.querySelectorAll('button,input')].forEach(el=>el.disabled=true);
    try {
      const result=await GIE.request('/api/ia/navi',{method:'POST',body:JSON.stringify({mensagem:clean,atividadeId:window.GIE_NAVI_ACTIVITY_ID||''})});
      waiting.textContent=result.resposta||'Vamos tentar por outro caminho?';
      if(result.ia_usada) waiting.dataset.provider=result.provedor||'ia';
    } catch(error) { waiting.textContent='Não consegui falar com o serviço agora. Tente novamente em instantes.'; }
    finally { [...root.querySelectorAll('button,input')].forEach(el=>el.disabled=false); input.focus(); }
  };
  toggle.addEventListener('click',()=>panel.hidden?open():close()); root.querySelector('#navi-close').addEventListener('click',close);
  form.addEventListener('submit',e=>{e.preventDefault();void send(input.value);});
  root.querySelectorAll('[data-navi-prompt]').forEach(b=>b.addEventListener('click',()=>void send(b.dataset.naviPrompt)));
});
