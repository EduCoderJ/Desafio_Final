# Guia DEV

## Backend oficial

`backend-node/` é o backend de execução e publicação. Os scripts na raiz delegam a ele. Não iniciar `server/` em paralelo: essa pasta é a implementação demonstrativa antiga.

## Variáveis de ambiente

- `PORT`: porta Express.
- `DATABASE_URL`: conexão PostgreSQL.
- `DATABASE_SSL`: habilita SSL quando necessário.
- `JWT_SECRET`: segredo forte de assinatura JWT.
- `CORS_ORIGIN`: origens explicitamente autorizadas.
- `AI_SERVICE_URL`: URL privada do FastAPI.
- `AI_SERVICE_TOKEN`: segredo compartilhado Node/Python.
- `GEMINI_API_KEY`: segredo do serviço Python.
- `GEMINI_MODEL`: modelo configurado no servidor.
- `N8N_WEBHOOK_URL`: Production URL do webhook.
- `N8N_WEBHOOK_TOKEN`: token Header Auth do webhook.

Nunca commitar `.env` nem substituir segredos por valores públicos em código.

## Comandos

```bash
npm install --prefix backend-node
npm run typecheck --prefix backend-node
npm run build --prefix backend-node
npm run dev --prefix backend-node
```

```bash
cd ia-python
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

## Fluxo de resposta

1. Frontend envia `atividadeId` e alternativa escolhida.
2. Express localiza a questão em `data/atividades.json`.
3. Servidor compara resposta, grava tentativa e atualiza XP em transação PostgreSQL.
4. Servidor envia evento pedagógico mínimo ao n8n, se configurado.
5. Frontend exibe resultado e permite solicitar dica ao Navi.

## Integração IA

Node encaminha `/api/ia/dica` para FastAPI com token de serviço. FastAPI aplica fallback pedagógico quando Gemini não está configurado. A chave Gemini nunca deve chegar ao navegador.

## Publicação

O workflow `.github/workflows/ci.yml` valida TypeScript, Python e arquivos JSON. Antes de deploy, testar banco, autenticação, endpoints protegidos, responsividade, integração IA e webhook em ambiente de homologação.
