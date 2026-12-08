document.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('#register-form'), grade = document.querySelector('#reg-grade'), guardian = document.querySelector('#guardian-fields');
  const sync = () => {
    const mandatory = Number(grade.value) > 0 && Number(grade.value) <= 5;
    guardian.hidden = !mandatory && !document.querySelector('#enable-guardian').checked;
    document.querySelector('#optional-guardian').hidden = mandatory;
    guardian.querySelectorAll('input').forEach(input => { input.disabled = guardian.hidden; input.required = !guardian.hidden; });
  };
  grade.addEventListener('change', sync); document.querySelector('#enable-guardian').addEventListener('change', sync); sync();
  form.addEventListener('submit', async event => {
    event.preventDefault(); const data = new FormData(form), button = form.querySelector('[type=submit]'), message = document.querySelector('#register-message'); button.disabled = true; message.textContent = 'Criando sua conta...';
    const body = Object.fromEntries(data); body.ano = Number(data.get('ano')); body.materias = data.getAll('materias'); body.consentimento = data.get('consentimento') === 'true';
    try {
      const result = await GIE.request('/api/auth/register', { method: 'POST', body: JSON.stringify(body) });
      if (result.verificacaoPendente) { message.textContent = result.verificacaoEnviada ? 'Conta criada. Confira seu e-mail para ativar o acesso.' : 'Conta criada. Solicite o reenvio da confirmação na tela de entrada.'; return; }
      GIE.write('gie_user', result.aluno); location.href = 'aluno.html';
    } catch (error) { message.textContent = error.message; } finally { button.disabled = false; }
  });
});
