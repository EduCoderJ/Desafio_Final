# PostgreSQL — GIEducation

`schema.sql` define contas, responsáveis, tentativas, sessões de aprendizagem, resumo de domínio, tokens de recuperação/confirmação e auditoria.

Aplique o arquivo antes de iniciar esta versão, inclusive em instalações existentes. Ele é reaplicável; os testes executam a migração duas vezes. Faça backup de dados reais antes de atualizar.

- Banco novo no Docker: o volume executa o schema na primeira inicialização.
- Volume existente ou PostgreSQL local: `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/schema.sql`.
- Testes: use `TEST_DATABASE_URL` com banco dedicado terminado em `_test`; cada execução cria e remove apenas seu próprio schema.

As partidas conservam o retrato do conteúdo e expiram em sete dias. Tentativas incluem hash do conteúdo e identificador da operação para correção idempotente. O resumo `student_mastery` preserva domínio e evita XP repetido após a retenção das tentativas.

XP semanal é calculado por data das tentativas da semana; o campo legado `xp_week` não é a fonte do indicador. O total acumulado permanece no perfil. As metas são alteradas somente pelo responsável autenticado.

`npm run retention` na raiz mostra contagens. `npm run retention -- --apply` remove registros vencidos/antigos conforme o ambiente configurado. Não há agendamento nem exclusão automática de contas. Veja a política técnica em `docs/developer-guide.md`.

Nunca versionar .env ou credenciais reais.
