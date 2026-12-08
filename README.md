# GIEducation — Arquipélago

A experiência do estudante parte de um mapa de ilhas: cada matéria é um mundo e cada fase apresenta uma questão com cena em SVG, apoio visual, leitura por voz e até duas tentativas. Esta revisão parte da branch `richard/ajustes` e é mantida em `dev` e preserva seu tema e suas cenas.

## Entrega funcional

- Cadastro e entrada com PostgreSQL, senhas com hash e sessão em cookie HttpOnly/SameSite. O acesso do estudante dura até sete dias; o do responsável, duas horas.
- Mapa gerado a partir do banco real de atividades, com escolha de ano, matéria e fase inicial. Nenhuma ilha fica bloqueada pelo cadastro.
- Expedição a partir da ilha escolhida e quatro modos iniciais: Desafio do Milhão, Memória dos Conceitos, Escape Room Científico e Museu Interativo.
- Primeira resposta errada: dica e segunda chance. Gabarito e explicação aparecem apenas quando a questão se encerra. Acertar de primeira vale duas estrelas; na segunda, uma; cada par de memória vale uma estrela.
- Partidas, segunda chance, pares, estrelas e resultados salvos no PostgreSQL. Recarregar a página ou reiniciar o backend preserva a partida por até sete dias. O mapa oferece a retomada da partida mais recente.
- Correção idempotente: o reenvio da mesma tentativa não duplica registros, XP ou eventos. O XP de cada questão é concedido uma única vez por estudante, inclusive entre modos diferentes.
- Trilhas com etapas e progresso por conceito; catálogo com filtros e quantidade real de conteúdo por ano/matéria, incluindo estados sem conteúdo.
- Início com progresso, meta semanal, histórico, conquistas e orientação de estudo do Navi. O Navi usa recuperação de referências BNCC por código/texto, ano e componente, com cache local opcional.
- Área familiar independente para acompanhamento e metas. O estudante não altera o combinado familiar pela API; o responsável não responde atividades como estudante.
- Recuperação de senha e confirmação de e-mail, mediante configuração do serviço de envio. Links têm prazo, uso único e token armazenado somente como hash. Trocar a senha encerra as sessões anteriores.
- Limites de requisições, proteção de origem nas escritas do navegador, auditoria de contas e comando de retenção com simulação por padrão.

Esta é uma base funcional validada localmente, não uma certificação de produção ou de cobertura curricular completa.

## Conteúdo disponível e limites

`data/atividades.json` mantém **20 questões**, sem conteúdo inventado nesta revisão: cinco de Matemática e cinco de Geografia para cada um dos anos 2 e 5. As cenas específicas ficam em `frontend/js/mundo.js`; uma nova questão sem cena usa uma ilha padrão.

O mapa oferece apenas anos e matérias com questões. O catálogo permite consultar todos os anos, mas sinaliza os componentes que aguardam conteúdo. Projetos de Vida aparece como percurso complementar. As observações de oferta curricular ficam em `data/catalogo-curricular.json`.

Os quatro modos são mecânicas iniciais: Escape e Museu contextualizam o percurso de perguntas; não são simuladores completos. Os outros **16 formatos em `data/experiencias.json` continuam planejados**, sem serem apresentados como jogos prontos. A ampliação curricular e novos formatos exigem conteúdo e revisão pedagógica próprios. Não foram criados códigos BNCC, gabaritos ou declarações de revisão por professor. Consulte `docs/content-roadmap.md`.

## Páginas e código

| Arquivo | Responsabilidade |
|---|---|
| `frontend/index.html`, `cadastro.html`, `conta.html` | Entrada, cadastro, recuperação e confirmação |
| `frontend/aluno.html` | Mundos, meta semanal, histórico e orientação de estudo |
| `frontend/atividades.html`, `js/mapa.js` | Mapa e abertura de partidas |
| `frontend/atividade-execucao.html`, `js/execucao.js` | Segunda chance, memória, cena, voz e dica |
| `frontend/resultado.html` | Resultado recuperado do servidor |
| `frontend/trilhas.html`, `catalogo.html` | Percursos e consulta curricular |
| `frontend/familia.html` | Acompanhamento e metas do responsável |
| `frontend/ajuda.html`, `documentacao.html`, `estudios-apis.html` | Guias e situação dos serviços |
| `frontend/privacidade.html` | Informações de uso do protótipo |
| `frontend/js/mundo.js`, `shell.js`, `shared.js` | Cenas SVG, navegação e cliente de API |
| `backend-node/src/server.ts` | Backend oficial e composição das rotas |
| `backend-node/src/accounts.ts`, `security.ts` | Contas, cookies, autorização e limites |
| `backend-node/src/learning.ts`, `sessions.ts` | Regras e persistência das partidas |
| `database/schema.sql` | Schema e migração reaplicável |
| `backend-node/src/curriculum.ts` | Recuperação curricular por código/texto, cache e filtros BNCC |
| `ia-python/main.py` | FastAPI, Groq/Gemini, dicas, Navi fundamentado em referências curriculares e diagnóstico pedagógico |

A pasta legada `server/` e os motores antigos em memória não são usados. Os comandos da raiz delegam ao único backend, `backend-node/`.

## Instalação local

Pré-requisitos: Node.js 22, npm, Python 3.12 ou superior e PostgreSQL.

1. Copie `.env.example` para `.env` e configure `DATABASE_URL`, `JWT_SECRET` com pelo menos 32 caracteres aleatórios, `APP_URL`, `CORS_ORIGIN` e os endereços/tokens dos serviços usados.
2. Crie o banco e aplique `database/schema.sql`, inclusive em instalações anteriores. No Windows, use `powershell -ExecutionPolicy Bypass -File .\scripts\setup-postgres-local.ps1`. Faça backup antes de migrar uma instalação com dados reais.
3. Execute `npm ci --prefix backend-node` e `npm run dev` na raiz.
4. Para a IA, entre em `ia-python`, crie um ambiente virtual e instale `pip install -r requirements.txt`.
5. Execute `uvicorn main:app --host 127.0.0.1 --port 8000` no ambiente virtual e abra `http://localhost:3000`.

O frontend deve ser servido pelo próprio backend. Com Docker, configure `.env` e use `docker compose up --build`. O n8n permanece opcional, pelo profile `automation`. A inicialização de um volume PostgreSQL novo aplica o schema; em volumes já existentes a migração deve ser aplicada explicitamente.

## Contas e e-mail

O aplicativo não devolve JWT ao JavaScript. As requisições do navegador incluem o cookie e `X-GIE-Request: 1`; as escritas verificam também a origem quando informada. Bearer tokens válidos continuam aceitos para integrações autorizadas, mas o login do navegador retorna somente o perfil e o estado da autenticação.

Para enviar mensagens, configure:

- `APP_URL`: endereço público usado nos links, com HTTPS em produção.
- `MAIL_WEBHOOK_URL`: endpoint do serviço de envio. Recebe `POST` JSON `{ "to": "...", "subject": "...", "text": "..." }`.
- `MAIL_WEBHOOK_TOKEN`: enviado em `Authorization: Bearer ...` ao serviço de e-mail.
- `REQUIRE_EMAIL_VERIFICATION=true`: exige confirmação antes da entrada. Ative apenas depois de testar a entrega. Sem o serviço configurado, a recuperação informa a indisponibilidade; nenhum link secreto aparece na resposta da API.

A confirmação expira em 24 horas; a recuperação, em 30 minutos. Os links usam fragmento de URL, removido da barra de endereço pela página de conta. O envio real depende do provedor configurado pela instituição e não foi feito com contas reais nesta revisão.

## Endpoints principais

| Método | Rota | Uso |
|---|---|---|
| GET | `/api/saude` | Banco/schema, IA e configuração das integrações |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | Contas e sessão |
| POST | `/api/auth/forgot-password`, `/api/auth/reset-password` | Recuperação |
| POST | `/api/auth/resend-verification`, `/api/auth/verify-email` | Confirmação de e-mail |
| GET | `/api/me`, `/api/estado` | Perfil, histórico, domínio de conceitos e conquistas |
| GET | `/api/catalogo`, `/api/experiencias`, `/api/atividades` | Metadados e questões sem gabarito/dica antecipados |
| GET | `/api/trilhas?ano=2` | Percursos e progresso individual |
| POST | `/api/sessoes` | Emitir partida com seleção validada no servidor |
| GET | `/api/sessoes/ativa`, `/api/sessoes/:id` | Retomar e consultar resultado |
| POST | `/api/sessoes/:id/responder`, `/api/sessoes/:id/pares` | Responder ou associar cartas |
| POST | `/api/familia/confirmar` | Entrada do responsável |
| GET | `/api/familia/me` | Acompanhamento autenticado |
| POST | `/api/pais/meta` | Alterar meta, exclusivo do responsável |
| POST | `/api/ia/dica`, `/api/ia/diagnostico`, `/api/ia/navi` | Pistas, resumo pedagógico e chat contextual do Navi |

As rotas antigas de resposta direta e memória devolvem `410`. Clientes antigos precisam criar uma sessão. Cada envio de resposta/par usa um `requestId` UUID único, reutilizado no reenvio da mesma operação. Veja os exemplos em `docs/developer-guide.md`.

## IA e n8n

A integração de IA fica exclusivamente no serviço Python. Groq é o provedor preferencial (`GROQ_API_KEY` e `GROQ_MODEL`); Gemini permanece como alternativa (`GEMINI_API_KEY` e `GEMINI_MODEL`). O backend Node resolve o contexto da atividade e do histórico usando a sessão autenticada; o navegador nunca recebe a chave nem envia gabarito. Sem provedor configurado ou em caso de falha, o serviço usa respostas de fallback pedagógicas. O Navi flutuante chama `POST /api/ia/navi` no painel e durante as atividades.

O token `AI_SERVICE_TOKEN` deve coincidir nos dois serviços. Em produção ele é obrigatório no FastAPI. Para GPT-OSS 20B, a chamada usa `include_reasoning=false`, `stream=false` e esforço baixo; somente o texto em `message.content` é retornado. O Node recupera até quatro referências BNCC antes da chamada; a fonte padrão é a API aberta bncc.dev, com cache offline gerado por `npm run bncc:sync`. A fonte informa proveniência para materiais oficiais do MEC e licença CC BY 4.0. Sem internet/cache, o Navi identifica explicitamente o contexto de atividade como não verificado e não inventa habilidades; uma validação posterior também bloqueia códigos não presentes nas referências curriculares verificadas. Consulte `docs/CHAT-NAVI-BNCC.md`. A chamada real à Groq ainda precisa ser validada com a chave da sua conta.

Para n8n, importe `n8n/workflow_gieducation.json` e configure Header Auth com `x-gieducation-token`. O evento contém apenas contexto pedagógico e um identificador da operação, sem nome, e-mail ou ID do estudante. Falhas no webhook não desfazem o progresso; a entrega é uma tentativa com timeout, sem fila de reenvio automático. Consulte `n8n/README.md`.

## Retenção e operação

`npm run retention` apenas informa as contagens elegíveis. `npm run retention -- --apply` aplica a remoção de tokens/partidas vencidos, eventos de segurança antigos e tentativas detalhadas antigas. Os prazos padrão são 90 dias para auditoria e 365 para tentativas; podem ser configurados em `.env`. O resumo de domínio e o XP acumulado permanecem, para não conceder novamente XP de uma questão após a limpeza. Não há remoção automática de contas nem agendamento implícito.

Antes de uso com estudantes reais, a instituição ainda precisa definir sua política de dados, canais de atendimento, base legal e fluxo de responsáveis. O checkbox não prova consentimento válido. Configure HTTPS, segredos fortes e origens reais; teste os serviços externos e os backups. O limitador atual é por instância; instalações com múltiplas réplicas precisam de um contador compartilhado.

## Validação

```powershell
npm run typecheck
npm test
# Ativa a integração com um banco dedicado cujo nome termina em _test:
$env:TEST_DATABASE_URL = 'postgresql://usuario:senha@localhost:5432/gieducation_test'
npm test
```

```bash
cd ia-python
pip install -r requirements.txt -r requirements-dev.txt
python -m unittest test_main -v
python -m py_compile main.py
```

Na revisão deste ZIP, `npm run typecheck` passou e `npm test` passou com 10 testes aprovados e um teste de integração PostgreSQL ignorado porque `TEST_DATABASE_URL` não foi configurada. A suíte Python passou com 16 testes. Os testes BNCC usam respostas simuladas para validar código, filtros, proveniência e fallback; a sincronização real do catálogo requer internet. Não foi possível testar a chamada Groq com sua chave privada nem executar PostgreSQL real neste ambiente. Consulte `docs/RELATORIO-INTEGRACAO-E-VALIDACAO.md` para os limites exatos.

O CI executa os testes com PostgreSQL descartável e valida o frontend e os dados. Detalhes e limites em `docs/STATUS-DA-ENTREGA.md` e `docs/release-checklist.md`.

## Execução local no Windows (PostgreSQL instalado)

Siga o passo a passo atualizado em [`docs/CONFIGURACAO-LOCAL-WINDOWS.md`](docs/CONFIGURACAO-LOCAL-WINDOWS.md). Ele cobre o `.env` na raiz, URL-encoding da senha do PostgreSQL, aplicação do schema, cadastro/login, validação da persistência e inicialização da Groq/Navi. O backend valida a conexão e as tabelas do PostgreSQL antes de abrir a porta HTTP.

## Groq / Navi

Configure `GROQ_API_KEY` no `.env` (obtenha a chave no console da Groq) e mantenha `GROQ_MODEL=openai/gpt-oss-20b` ou outro modelo disponível na sua conta. A chave fica somente no serviço Python. Reinicie o serviço Python depois de salvar o `.env`. Para testar o catálogo completo offline, execute `npm run bncc:sync`. Sem chave, o Navi usa fallback; a aplicação não deve expor a chave ao navegador.
