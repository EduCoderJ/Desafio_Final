Estado atual desta revisão: consulte docs/STATUS-DA-ENTREGA.md e README.md. O texto abaixo é o histórico da entrega anterior.

# GIEducation — revisão técnica desta versão

## Correções aplicadas nesta revisão
- Corrigidas quatro consultas PostgreSQL em `backend-node/src/server.ts`: agora usam template literals, evitando que `date_trunc('week', NOW())` quebre o parsing do TypeScript.
- A rota `GET /api/atividades` deixa de enviar `respostaCorreta` e `feedbackAcerto` antes da tentativa do estudante.
- A rota de resposta passa a devolver `respostaCorreta` somente depois do envio, para que a interface revele a alternativa correta após a resposta.
- O jogo da memória registra a conclusão de um par sem depender de enviar a chave da resposta ao navegador.
- Em execução local, o Node mantém fallback quando o FastAPI não responde. No Docker Compose desta correção, o backend aguarda o healthcheck do PostgreSQL e do FastAPI antes de iniciar o serviço HTTP.

## Estado confirmado pela inspeção do ZIP
- 20 questões válidas, sem IDs duplicados: 5 por combinação de Matemática/Geografia nos anos 2 e 5.
- 20 experiências cadastradas; quatro motores têm implementação inicial e 16 continuam como modelos em desenvolvimento.
- O front-end existente foi preservado; foram alterados somente `frontend/js/execucao.js` e o backend para corrigir a exposição do gabarito.
- `server/` continua sendo legado; `backend-node/` é o backend oficial.
- PostgreSQL, Gemini e n8n estão configurados como integrações, mas a execução real depende de credenciais e serviços do ambiente local/deploy.

## Pendências importantes antes de produção
1. Executar `npm ci --prefix backend-node`, `npm run typecheck --prefix backend-node` e `npm run build --prefix backend-node` em ambiente com dependências instaladas.
2. Testar cadastro, login, consulta de perfil, resposta, XP semanal e metas com PostgreSQL real.
3. Validar FastAPI + Gemini com chave real e confirmar o modelo disponível para a conta/projeto.
4. Importar e testar o workflow n8n com credencial Header Auth configurada.
5. Implementar rate limiting, recuperação de senha, verificação de e-mail, política de retenção e revisão de autorização de responsáveis.
6. Criar testes automatizados de API e navegador; revisar acessibilidade, foco por teclado, leitores de tela e preferência por movimento reduzido.
7. Implementar de fato os 16 motores ainda planejados e expandir o banco pedagógico para os demais anos/componentes. O catálogo curricular não significa que existam questões para todas essas opções.
8. Revisar com a instituição a base legal, consentimento e tratamento de dados de crianças e adolescentes antes de uso real.

## Observação de segurança
A validação do modo memória é uma regra de protótipo baseada no cliente. Para produção, a conclusão de pares deve ser validada por uma sessão de jogo emitida pelo servidor, com nonce/estado de sessão e limite de pontuação, para impedir chamadas forjadas ao endpoint.


## Correções desta revisão — Navi, BNCC e diagnóstico PostgreSQL

- Groq GPT-OSS: a chamada agora define `include_reasoning=False`, `stream=False` e `reasoning_effort=low`; valida `choices`, `message.content` e `finish_reason`; conteúdo vazio não é sucesso.
- Metadados de provedor: `provedor`, `modelo` e `ia_usada` correspondem ao provedor que efetivamente gerou texto, inclusive quando Gemini atua como alternativa.
- Navi: Node encaminha ano numérico (`students.grade`), componente, contexto da atividade e até quatro referências curriculares recuperadas. Nenhum dado pessoal é encaminhado.
- BNCC: busca por código e texto, filtros por ano/componente, cache local gerado com `npm run bncc:sync`, fallback local explicitamente identificado como não verificado e bloqueio determinístico de códigos não presentes nas referências verificadas.
- PostgreSQL: diagnóstico de inicialização identifica etapa e código sem imprimir a URL nem senha; `.env.example` e `scripts/setup-postgres-local.ps1` agora existem.
- Frontend: nesta rodada de correção, os 28 arquivos em `frontend/` foram comparados por SHA-256 com o ZIP recebido; nenhum arquivo foi alterado.

## Verificações executadas nesta revisão

- `npm run typecheck`: aprovado.
- `npm test`: 10 testes aprovados, 1 teste de integração PostgreSQL ignorado por ausência de `TEST_DATABASE_URL`.
- `python -m unittest -v` em `ia-python/`: 16 testes aprovados, incluindo bloqueio de códigos BNCC não recuperados ou oriundos somente de contexto interno.
- Chamada real à Groq e aplicação real do schema PostgreSQL: não executadas neste ambiente, pois as credenciais e o serviço PostgreSQL do usuário não foram incluídos no ZIP.
