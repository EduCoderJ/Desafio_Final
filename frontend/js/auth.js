document.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('#register-form');
  if (!form) return;
  const grade = document.querySelector('#reg-grade'),
    guardian = document.querySelector('#guardian-fields');
  const sync = () => {
    guardian.hidden = !(Number(grade.value) > 0 && Number(grade.value) <= 5);
    guardian.querySelectorAll('input').forEach((i) => (i.required = !guardian.hidden && i.type !== 'checkbox'));
    guardian.querySelector('input[type=checkbox]').required = !guardian.hidden;
  };
  grade.addEventListener('change', sync);
  sync();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = new FormData(form),
      materias = data.getAll('materias');
    const body = {
      nome: data.get('nome'),
      email: data.get('email'),
      senha: data.get('senha'),
      ano: Number(data.get('ano')),
      redeclasse: data.get('redeclasse'),
      cidade: data.get('cidade'),
      materias,
      responsavelNome: data.get('responsavelNome'),
      responsavelEmail: data.get('responsavelEmail'),
      responsavelSenha: data.get('responsavelSenha'),
      consentimento: data.get('consentimento') === 'true'
    };
    const msg = document.querySelector('#register-message');
    msg.textContent = 'Criando sua conta com segurança...';
    try {
      const r = await GIE.request('/api/auth/register', { method: 'POST', body: JSON.stringify(body) });
      sessionStorage.setItem('gie_token', r.token);
      GIE.write('gie_user', r.aluno);
      location.href = 'aluno.html';
    } catch (err) {
      msg.textContent = err.message || 'Não foi possível concluir o cadastro.';
    }
  });
});
