# Guia DEV — Arquipélago

## Executar e testar

A API oficial é `backend-node/`; os scripts da raiz delegam a ela. Use `npm ci --prefix backend-node`, configure `.env`, aplique `database/schema.sql` e execute `npm run dev`. O Express serve o frontend no mesmo domínio da API.

`npm run typecheck` valida TypeScript. `npm test` compila e roda os testes; com `TEST_DATABASE_URL` apontando para um banco dedicado cujo nome termina em `_test`, também executa a integração PostgreSQL. Cada execução cria e remove somente seu próprio schema `gie_test_<identificador>`. Sem a variável, a integração aparece explicitamente como ignorada.

Para Python: instale `ia-python/requirements.txt` e `requirements-dev.txt` no ambiente virtual e rode `python -m unittest test_main -v` dentro de `ia-python`.

## Criar e retomar uma expedição

No navegador, `GIE.request` inclui o cookie HttpOnly e `X-GIE-Request: 1`. Não leia ou grave JWT em storage. O cache do perfil fica apenas no sessionStorage.

```javascript
const session = await GIE.request('/api/sessoes', {
  method: 'POST',
  body: JSON.stringify({
    gameId: 'expedicao', grade: 2, subject: 'Matemática',
    count: 3, startActivityId: '2MA03'
  })
});
location.href = `atividade-execucao.html?sessao=${session.id}`;
```

`expedicao` mantém a ordem das fases a partir da ilha escolhida. Os outros modos embaralham a seleção sem repetições. `startActivityId` só é aceito na expedição; a quantidade precisa existir no banco e ficar entre 1 e 50. O mapa limita memória a dez pares.

`GET /api/sessoes/:id` retorna somente a questão atual, os resultados encerrados e o progresso. As cartas têm IDs opacos, sem a associação de pares. `GET /api/sessoes/ativa` retorna a partida incompleta mais recente. Toda partida expira sete dias após a criação.

## Responder com segunda chance

```javascript
const requestId = GIE.newRequestId();
const payload = { atividadeId: session.question.id, resposta: 'B', requestId };
const result = await GIE.request(`/api/sessoes/${session.id}/responder`, {
  method: 'POST', body: JSON.stringify(payload)
});
```

Reutilize **o mesmo requestId e payload** ao repetir uma chamada cujo resultado se perdeu. Use outro UUID para a segunda alternativa. O servidor recusa reutilizar um UUID com outro conteúdo e não repete tentativas gravadas.

- Primeiro erro: `encerrada: false`, `tentativasRestantes: 1`, `dicaMelhoria`; sem gabarito nem explicação final.
- Acerto ou segundo erro: `encerrada: true`, gabarito, explicação e estrelas. O XP só é concedido no primeiro acerto desse conceito no histórico do estudante.
- Alternativas erradas já usadas e respostas fora da fase atual são recusadas.
- `session.current.wrongAnswers` e `session.current.hint` permitem reconstruir a segunda chance após recarregar.

As operações travam a linha da sessão e a do estudante em transação. A tentativa, o domínio do conceito, XP e estado da partida são confirmados juntos. Cada questão da partida conserva um retrato do conteúdo; tentativas também guardam seu hash SHA-256.

## Memória

```javascript
await GIE.request(`/api/sessoes/${session.id}/pares`, {
  method: 'POST',
  body: JSON.stringify({ primeira: cartaA.id, segunda: cartaB.id, requestId: GIE.newRequestId() })
});
```

O servidor valida as duas cartas, a associação e o dono da partida. Reenviar o mesmo par não repontua. Reenviar um erro com o mesmo UUID não aumenta novamente a contagem. O estado `matched` das cartas vem do banco.

## Autorização e contas

Cookies: `gie_session` para estudante, `gie_family` para responsável. Escritas por cookie exigem o cabeçalho do aplicativo e origem compatível. A área familiar usa sua própria credencial. Apenas o responsável altera `/api/pais/meta`; apenas o estudante pratica e solicita apoio pedagógico. O login não entrega token ao JavaScript.

Recuperação/confirmação usam `MAIL_WEBHOOK_URL`, `MAIL_WEBHOOK_TOKEN` e `APP_URL`. O webhook recebe JSON `{to, subject, text}` com Bearer token. Não existe provedor externo presumido. Sem envio configurado, a API informa a indisponibilidade; ela nunca devolve o link de recuperação. Com `REQUIRE_EMAIL_VERIFICATION=true`, a entrada fica bloqueada até confirmar o endereço. Uma troca de senha incrementa a versão de autenticação para invalidar sessões antigas.

`TRUST_PROXY=1` só deve ser usado atrás de exatamente um proxy confiável. Os limites são de 20 solicitações de autenticação por IP em 15 minutos e 300 outras solicitações de API por IP/minuto, por instância. Cookies usam Secure em produção. `DATABASE_SSL=true` exige certificado válido para a conexão PostgreSQL.

## IA e integrações

`POST /api/ia/dica` recebe `atividadeId` e, opcionalmente, a letra `resposta`. O Node monta o contexto cadastrado e envia `X-Service-Token` ao FastAPI. Nenhum texto livre ou perfil pessoal do cliente é repassado. O diagnóstico envia apenas série e recorte pedagógico das tentativas.

A implementação mantém `models.generate_content` do SDK Python e encerra o cliente após a chamada. O timeout do SDK usa milissegundos. Referências conferidas: [SDK Python](https://googleapis.github.io/python-genai/) e [configuração de timeout](https://ai.google.dev/gemini-api/docs/generate-content/flex-inference). Nenhuma chamada real paga ao Gemini foi feita durante os testes.

O n8n recebe evento pedagógico minimizado com `eventoId` para deduplicação no consumidor. A entrega é uma tentativa com timeout; não existe fila persistente de reenvio. Uma falha de entrega não desfaz a resposta do estudante.

## Retenção

Na raiz, `npm run retention` simula; `npm run retention -- --apply` remove registros elegíveis no banco configurado. `ATTEMPT_RETENTION_DAYS` tem padrão 365 e mínimo 8; `AUDIT_RETENTION_DAYS`, padrão 90 e mínimo 1. Tokens e partidas são removidos após expirar. O resumo de domínio permanece para impedir XP duplicado depois da remoção das tentativas detalhadas. O comando não exclui contas e não é agendado automaticamente.

## Migrar uma instalação existente

Aplique novamente `database/schema.sql` antes de iniciar esta revisão. São acrescentadas as tabelas de sessões, domínio, tokens de conta e auditoria, além de colunas nas tentativas e no perfil. O índice antigo de uma tentativa por questão/sessão é substituído pelo índice de operação idempotente, permitindo a segunda chance.

Clientes antigos que chamavam resposta direta ou memória recebem `410` e precisam adotar `/api/sessoes`. O antigo resultado em sessionStorage não é fonte de verdade. Reveja os clientes ao atualizar frontend e API.
