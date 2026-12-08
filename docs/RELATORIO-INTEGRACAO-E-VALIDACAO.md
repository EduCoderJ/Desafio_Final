# GIEducation — Relatório de integração e validação

## Decisão de integração das duas versões

A versão `Desafio_Final_dev` foi adotada como base principal por conter a implementação mais completa: autenticação e contas, sessões de aprendizagem persistidas, segurança, rotas de atividades, testes automatizados, documentação de arquitetura e fluxo n8n. A versão `Desafio_Final` foi comparada e suas diferenças úteis foram avaliadas. Foram descartados ambientes virtuais, `node_modules`, cache, estado local de protótipo e o backend duplicado em `server/`, pois não devem integrar a aplicação canônica.

O backend canônico é `backend-node/src`. A interface canônica fica em `frontend/`. O serviço de IA fica em `ia-python/`. O PostgreSQL usa `database/schema.sql`. A automação fica em `n8n/workflow_gieducation.json`.

## Análise de dados — já existe

- O endpoint Node `POST /api/ia/diagnostico` consulta até 100 tentativas reais do estudante autenticado no PostgreSQL.
- O serviço Python `POST /ia/diagnostico` calcula taxa de acerto, total de tentativas, revisões e principal tópico com erro recorrente, e sugere retomada pedagógica.
- O painel do aluno tem o botão “Ver orientação de estudo” para solicitar o resumo.
- O diagnóstico é apoio formativo, não avaliação formal nem diagnóstico clínico.

**Evolução recomendada:** acrescentar série temporal, comparação por habilidade/descritor BNCC, filtros por período e exportação de relatório para professor/responsável. O protótipo atual não deve ser apresentado como plataforma de BI completa.

## Automação — já existe, depende de ativação

- `backend-node/src/sessions.ts` emite evento após resposta/pareamento.
- O payload usa lista mínima de campos pedagógicos; não inclui nome nem e-mail.
- `n8n/workflow_gieducation.json` é importável e trata os eventos de aprendizagem.
- Para funcionar, é necessário importar e ativar o workflow, configurar autenticação Header Auth e definir `N8N_WEBHOOK_URL` e `N8N_WEBHOOK_TOKEN` no `.env`.
- O workflow não deve ser descrito como ativo até uma execução real aparecer no histórico do n8n.

## IA — integração Node.js + FastAPI + Groq

- Provedor preferencial: Groq, via SDK Python e variável `GROQ_API_KEY`.
- Modelo configurável por `GROQ_MODEL` (padrão `openai/gpt-oss-20b`).
- Gemini permanece como alternativa, caso `GEMINI_API_KEY` esteja configurada.
- Sem chave, os endpoints usam resposta de fallback pedagógica; a aplicação continua iniciando. `ia_usada` só é verdadeiro quando um provedor realmente gerou texto, e o campo `provedor` indica quem respondeu.
- `POST /api/ia/navi` exige sessão de estudante no Node. O serviço Python valida `AI_SERVICE_TOKEN` quando configurado; em produção a configuração é obrigatória.
- Para `openai/gpt-oss-20b`, a chamada usa `include_reasoning=False`, `stream=False` e `reasoning_effort=low`; somente `message.content` é entregue ao estudante.
- A chave fica exclusivamente no servidor, nunca no HTML/JavaScript.

### Configuração

No `.env` da raiz:

```env
GROQ_API_KEY=sua_chave_da_groq
GROQ_MODEL=openai/gpt-oss-20b
AI_SERVICE_TOKEN=gere_um_token_forte
AI_SERVICE_URL=http://127.0.0.1:8000
```

Instale o serviço Python com `pip install -r ia-python/requirements.txt`. No Docker Compose, as variáveis Groq já são encaminhadas ao serviço `ia-python`.

## Recuperação curricular do Navi

O Node recupera referências do Ensino Fundamental pelo código ou por busca textual, filtrando por ano e componente. A fonte configurada por padrão é a API aberta `https://api.bncc.dev/v1`, cujo dataset declara proveniência para a planilha e o PDF homologado do MEC, com compilação licenciada CC BY 4.0. `npm run bncc:sync` baixa as páginas do catálogo e gera `data/bncc-ensino-fundamental.json` para consulta local. Se a rede e o cache estiverem indisponíveis, o contexto de uma atividade existente é transmitido com a etiqueta `atividade_local_nao_verificada`; ele não é apresentado como texto normativo da BNCC. O Navi recebe até quatro registros curriculares, incluindo códigos, texto, ano/componente e localizadores de fonte.

Consulte `docs/CHAT-NAVI-BNCC.md` para instalação, sincronização e limites da recuperação.

## Navi flutuante

Foi adicionado um widget flutuante em `frontend/js/navi-widget.js`, com CSS próprio no final de `frontend/css/style.css`, incluído no painel (`aluno.html`) e na tela de atividade (`atividade-execucao.html`). O widget envia mensagens para `POST /api/ia/navi`, usa contexto de atividade quando disponível e apresenta fallback quando a IA não está configurada. O layout segue a referência visual 8-bit azul; não substitui nem reestrutura o restante da interface.

## Testes e limites

Validação executada nesta correção:

```bash
npm install
npm test
```

Para o serviço Python:

```bash
pip install -r ia-python/requirements.txt
pip install -r ia-python/requirements-dev.txt
cd ia-python
python -m unittest -v
```

Resultados desta execução: `npm run typecheck` aprovado; `npm test` com 10 aprovados, nenhum falhou e um teste PostgreSQL real ignorado por ausência de `TEST_DATABASE_URL`; `python -m unittest -v` com 16 aprovados; `node --check scripts/sync-bncc.mjs` aprovado; oito arquivos JSON validados. Os 28 arquivos de `frontend/` foram comparados por SHA-256 com o ZIP recebido e permaneceram idênticos.

Esses testes automatizados não substituem validação com PostgreSQL real, chave Groq válida, rede disponível para a API BNCC, webhook n8n ativo, navegação em navegador real e revisão de privacidade/LGPD pela instituição. A chamada real Groq, a sincronização online do catálogo e a aplicação de schema num PostgreSQL conectado não foram executadas neste ambiente.

## Observação sobre o tipo de mesclagem

Os materiais recebidos foram dois snapshots compactados (`Desafio_Final.rar` e `Desafio_Final_dev.rar`), não dois branches Git completos com histórico disponível. O arquivo `.git` presente no snapshot dev era apenas um ponteiro de worktree para um caminho local do Windows, sem o diretório de objetos/referências. Portanto, a integração realizada foi uma reconciliação de código/arquivos, não um `git merge` com preservação de histórico entre refs. A branch dev foi escolhida como base e os arquivos úteis da versão anterior foram comparados. O workflow antigo `workflow-eduquest.json` foi excluído por usar outro contrato de payload e incluir nome do aluno; manter o workflow GIEducation anonimizado é a opção mais segura.
