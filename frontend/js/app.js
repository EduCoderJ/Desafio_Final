// Tela de entrada.
document.addEventListener('DOMContentLoaded', () => {
  const $ = (selector) => document.querySelector(selector);

  $('#login-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const message = $('#login-message');
    message.textContent = 'Conferindo seus dados...';
    try {
      const result = await GIE.request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: String(form.get('email')).trim(), senha: String(form.get('password')) })
      });
      sessionStorage.setItem('gie_token', result.token);
      if (result.aluno) GIE.write('gie_user', result.aluno);
      location.href = 'aluno.html';
    } catch (error) {
      message.textContent = error.message.includes('Failed to fetch')
        ? 'Não foi possível conectar ao servidor. Verifique se ele está ligado.'
        : error.message;
    }
  });

  $('#toggle-password').addEventListener('click', (event) => {
    const field = $('#password');
    const mostrar = field.type === 'password';
    field.type = mostrar ? 'text' : 'password';
    event.currentTarget.textContent = mostrar ? 'Ocultar' : 'Mostrar';
  });
});
