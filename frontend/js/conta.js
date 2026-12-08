document.addEventListener('DOMContentLoaded', () => {
  const $ = s => document.querySelector(s), params = new URLSearchParams(location.hash.slice(1));
  const action = params.get('acao'), token = params.get('token');
  history.replaceState(null, '', location.pathname);
  const linkAction = ['reset', 'verify'].includes(action) && token;
  if (linkAction) {
    $('#action-field').hidden = true; $('#email-field').hidden = true; $('[name=email]').required = false;
    $('#account-title').textContent = action === 'reset' ? 'Definir nova senha' : 'Confirmar e-mail';
    $('#account-copy').textContent = action === 'reset' ? 'Use pelo menos oito caracteres. A troca encerra suas sessões anteriores.' : 'Confirme para ativar o e-mail da sua conta.';
    $('#account-submit').textContent = action === 'reset' ? 'Salvar nova senha' : 'Confirmar meu e-mail';
    if (action === 'reset') { $('#password-field').hidden = false; $('#confirm-field').hidden = false; $('[name=senha]').required = true; $('[name=confirmacao]').required = true; }
  }
  $('#account-form').addEventListener('submit', async e => {
    e.preventDefault(); const form = e.currentTarget, data = new FormData(form), button = $('#account-submit'), message = $('#account-message');
    if (action === 'reset' && data.get('senha') !== data.get('confirmacao')) { message.textContent = 'As senhas precisam ser iguais.'; return; }
    button.disabled = true; message.textContent = 'Processando sua solicitação...';
    try {
      const endpoint = linkAction ? action === 'reset' ? 'reset-password' : 'verify-email' : data.get('action');
      const result = await GIE.request(`/api/auth/${endpoint}`, { method: 'POST', body: JSON.stringify(linkAction ? { token, senha: data.get('senha') } : { email: data.get('email') }) });
      message.textContent = result.mensagem; if (linkAction) form.hidden = true;
    } catch (error) { message.textContent = error.message; } finally { button.disabled = false; }
  });
});
