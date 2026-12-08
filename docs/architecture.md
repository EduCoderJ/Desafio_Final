# Arquitetura e responsabilidades

```mermaid
flowchart TD
    E[Estudante — Arquipélago] -->|cookie de estudante| N[Express / backend-node]
    F[Responsável — Família] -->|cookie familiar| N
    N --> P[(PostgreSQL)]
    N -->|contexto pedagógico + token interno| A[FastAPI / Navi]
    A -->|se configurado| G[Groq preferencial / Gemini alternativo]
    N -->|evento minimizado| W[n8n opcional]
    N -->|link de uso único| M[Serviço de e-mail configurado]
```

O Express serve frontend e API no mesmo domínio. O navegador não recebe gabaritos antes de encerrar uma questão e não guarda tokens de autenticação em storage.

## Fontes de verdade

- `data/atividades.json`: banco curricular disponível, validado ao iniciar.
- `data/catalogo-curricular.json` e `experiencias.json`: metadados e formatos futuros.
- `backend-node/src/learning.ts`: regras de seleção, duas tentativas, memória, trilhas e visão pública da sessão.
- `backend-node/src/sessions.ts`: transações, sessões persistentes e concessão única de XP.
- `backend-node/src/accounts.ts` e `security.ts`: identidade, cookies, autorização, limites e recuperação.
- `database/schema.sql`: estudantes, tentativas, sessões, domínio de conceitos, tokens de conta e auditoria.
- `frontend/js/mundo.js`: cenas das ilhas, com cena padrão para novos IDs.

## Consistência

Uma partida conserva um retrato das questões. A sessão é bloqueada durante cada operação, e o estudante é bloqueado durante a concessão de XP. As alterações são confirmadas em uma única transação. O UUID da operação permite repetir uma chamada que perdeu a resposta sem duplicar efeitos.

A primeira alternativa errada é registrada, mas não encerra a questão. O segundo erro ou um acerto encerra a fase e libera sua explicação. Estrelas pertencem à partida; XP e domínio pertencem ao estudante. O resumo de domínio permanece quando tentativas antigas são removidas.

A sessão expira em sete dias. O resultado é recuperado pela API e não depende do sessionStorage. O mapa usa o domínio completo dos conceitos; a lista de tentativas recentes é limitada a 100 itens e não determina o progresso total.

## Falhas e limites

Falhas no FastAPI, Groq/Gemini ou n8n não desfazem o progresso confirmado. A dica possui fallback de referência. O diagnóstico depende do FastAPI. O evento n8n é enviado uma vez, com timeout; não há outbox ou fila persistente.

O PostgreSQL é obrigatório para contas e aprendizagem. O limitador de requisições é por processo/instância; em múltiplas réplicas ele precisa ser compartilhado. E-mail, hospedagem e provedores externos devem ser configurados e homologados pela instituição.
