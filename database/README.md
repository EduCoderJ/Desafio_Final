# Banco de dados GIEducation

O schema `schema.sql` define PostgreSQL para cadastro individual, autenticação por hash, ano escolar (1º ao 9º), matérias, rede de ensino, dados do responsável, consentimento, diagnóstico e tentativas por estudante.

## Inicialização
- Docker: `docker compose up -d postgres` (o schema é executado na primeira inicialização do volume).
- PostgreSQL existente: execute `psql "$DATABASE_URL" -f database/schema.sql`.
- Para instalações antigas, o final do schema inclui colunas de migração para o protótipo. Faça backup antes de aplicar em produção.

A aplicação usa `DATABASE_URL` e `JWT_SECRET`. Não comite `.env` nem credenciais reais.
