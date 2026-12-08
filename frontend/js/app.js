document.addEventListener('DOMContentLoaded', () => {
  const $ = s => document.querySelector(s), form = $('#login-form');
  form.addEventListener('submit', async event => {
    event.preventDefault(); const data = new FormData(form), button = form.querySelector('[type=submit]'), message = $('#login-message'); button.disabled = true; message.textContent = 'Conferindo seus dados...';
    try { const result = await GIE.request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: data.get('email'), senha: data.get('password') }) }); GIE.write('gie_user', result.aluno); location.href = 'aluno.html'; }
    catch (e) { message.textContent = e.message; if (e.data?.verificacaoPendente) { const link = document.createElement('a'); link.href = 'conta.html'; link.textContent = ' Reenviar confirmação'; message.append(link); } }
    finally { button.disabled = false; }
  });
  $('#toggle-password').addEventListener('click', event => { const field = $('#password'), showing = field.type === 'password'; field.type = showing ? 'text' : 'password'; event.currentTarget.textContent = showing ? 'Ocultar' : 'Mostrar'; event.currentTarget.setAttribute('aria-label', showing ? 'Ocultar senha' : 'Mostrar senha'); });
});
