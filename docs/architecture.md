# Arquitetura e responsabilidades

## Visão de componentes

```text
Browser: HTML / CSS / JavaScript
    | HTTPS + REST + Bearer token
    v
Node.js / Express (backend-node)
    |-- PostgreSQL: students, activity_attempts
    |-- FastAPI: dicas e diagnóstico
    |     `-- Gemini: segredo apenas no serviço Python
    `-- n8n: webhook com evento pedagógico minimizado
```

## Fonte de verdade

- `backend-node/src/server.ts`: API oficial.
- `backend-node/src/routes/atividades.ts`: atividades, tentativas e jogo da memória (estado de curta duração em memória).
- `data/atividades.json`: questões atualmente disponíveis.
- `data/experiencias.json`: catálogo de 20 formatos planejados.
- `data/catalogo-curricular.json`: metadados de etapas e componentes.
- `database/schema.sql`: estrutura PostgreSQL.

## Separação de domínios

1. Identidade: cadastro, autenticação e perfil.
2. Aprendizagem: trilhas, componentes curriculares e filtros.
3. Avaliação formativa: questões, tentativas, feedback e XP.
4. Assistência: Navi via FastAPI.
5. Acompanhamento: família e metas.
6. Automação: n8n com dados estritamente necessários.

## Regras essenciais

- Ano cadastrado define a recomendação inicial, não a única série consultável.
- Catálogo e trilhas não são a mesma funcionalidade.
- Atividade começa somente após configuração e validação da quantidade disponível.
- Questão individual é registrada após confirmação.
- O servidor corrige a resposta; o navegador não deve ser a autoridade do gabarito.
- Falha de IA ou n8n não pode apagar uma resposta já registrada.
