# Checklist de validação e publicação

## Antes de testar
- [ ] `.env` criado localmente e fora do Git.
- [ ] `DATABASE_URL` válido.
- [ ] `JWT_SECRET` forte e único.
- [ ] Schema SQL aplicado.
- [ ] Backend Node oficial iniciado.
- [ ] FastAPI iniciado (quando IA for testada).
- [ ] Workflow n8n ativo e Production URL configurada (quando automação for testada).

## Testes funcionais
- [ ] Criar conta do 6º ao 9º ano.
- [ ] Validar o fluxo adicional de responsável para 1º ao 5º ano.
- [ ] Login com credenciais corretas e incorretas.
- [ ] Perfil retorna o ano cadastrado.
- [ ] Minhas Trilhas seleciona etapa automaticamente.
- [ ] Catálogo permite explorar os nove anos.
- [ ] Catálogo apresenta componentes por etapa.
- [ ] Central apresenta 20 formatos e configura quantidade/dificuldade/tempo.
- [ ] Bloqueia sessão quando não há questões suficientes.
- [ ] Desafio do Milhão apresenta uma questão por tela.
- [ ] Resposta é corrigida no servidor.
- [ ] XP é concedido apenas conforme regra de primeira resposta correta.
- [ ] Feedback e explicação são apresentados.
- [ ] Navi recebe contexto e oferece dica sem gabarito.
- [ ] Resultado e histórico são coerentes.
- [ ] Área familiar valida as credenciais próprias.
- [ ] Ajuda e documentação DEV estão navegáveis.

## Qualidade e segurança
- [ ] Testar celular, tablet e desktop.
- [ ] Conferir contraste, teclado e leitores de tela.
- [ ] CORS restrito.
- [ ] Sem chaves ou tokens no frontend.
- [ ] n8n recebe somente dados necessários.
- [ ] Revisar LGPD, consentimento e autorização de responsáveis.
- [ ] `npm run typecheck` aprovado.
- [ ] `npm run build` aprovado.
- [ ] `python -m py_compile ia-python/main.py` aprovado.
- [ ] JSONs validados.
- [ ] CI verde.
- [ ] Commit revisado.
- [ ] Push para o repositório correto confirmado.
- [ ] Deploy testado em homologação.
