# Chat Navi — integração Groq e recuperação curricular BNCC

## Fluxo

O widget existente envia `mensagem` e `atividadeId` para `POST /api/ia/navi`. O Node autentica o estudante, identifica o ano escolar e a atividade, recupera referências curriculares e encaminha somente contexto pedagógico anonimizado ao serviço FastAPI. O Python consulta Groq, usa Gemini se estiver configurado e disponível, ou devolve uma orientação de contingência.

O frontend não é necessário para sincronizar ou pesquisar o catálogo: a recuperação acontece no backend. No Docker Compose, o Node aguarda o healthcheck do FastAPI e do PostgreSQL; em execução local, o Node mantém resposta de contingência caso o serviço Python esteja indisponível.

## Recuperação curricular

O backend consulta `BNCC_API_URL` (padrão `https://api.bncc.dev/v1`) para recuperar habilidades do Ensino Fundamental. A API `bncc.dev` é um serviço aberto que publica dados estruturados com proveniência para as planilhas e o PDF homologado do MEC. A compilação de dados é disponibilizada sob CC BY 4.0. O sistema mantém a atribuição e o localizador de fonte recebido em cada referência.

Para operar sem depender da rede em cada pergunta, gere um cache local:

```powershell
npm run bncc:sync
```

O comando pagina a listagem de habilidades do Ensino Fundamental, valida total e unicidade de códigos e grava `data/bncc-ensino-fundamental.json`. Se a API estiver indisponível, o Navi tenta usar o cache local e, na falta dele, pode usar somente o contexto pedagógico interno de uma atividade existente, sempre identificado como não verificado — nunca como transcrição oficial.

A lista cacheada cobre as habilidades do Ensino Fundamental da BNCC 2018 retornadas pela fonte configurada. O endpoint de busca mantém ano e componente como filtros. A base do MEC deve continuar sendo a autoridade normativa; confira o documento de origem quando houver divergência.

## Groq

Para `openai/gpt-oss-20b`, a chamada usa `include_reasoning=False`, `stream=False` e `reasoning_effort=low`. Apenas `message.content` é retornado ao estudante; o campo de raciocínio não é exibido. `ia_usada` e `provedor` indicam o provedor que realmente gerou texto, não somente a presença de uma chave.

A rota Python preserva o contrato de resposta do Navi (`resposta`, `ia_usada`, `provedor`) e acrescenta metadados opcionais de modelo e referências recuperadas.

## Configuração

1. Copie `.env.example` para `.env` na raiz e preencha localmente os valores.
2. Configure a mesma `AI_SERVICE_TOKEN` no Node e no FastAPI.
3. Configure `GROQ_API_KEY` somente no `.env` da raiz.
4. Execute o backend e o serviço Python conforme `docs/CONFIGURACAO-LOCAL-WINDOWS.md`.
5. Confirme `/health` nos dois serviços e faça uma pergunta real no widget para verificar `ia_usada=true`.

Não envie `.env`, senhas, JWT_SECRET, AI_SERVICE_TOKEN ou GROQ_API_KEY pelo chat ou para o Git.
