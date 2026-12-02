# N8N — fluxo de tentativas do GIEducation

O workflow importável está em `workflow_gieducation.json`.

## Importar e ativar

1. Abra o N8N e escolha **Workflows → Import from File**.
2. Selecione `n8n/workflow_gieducation.json`.
3. Abra o node **Webhook GIEducation** e confira o método POST e o path `gieducation-eventos`.
4. Antes de produção, em **Authentication**, selecione **Header Auth** e crie uma credencial:
   - Header name: `x-gieducation-token`
   - Header value: o mesmo valor de `N8N_WEBHOOK_TOKEN` no `.env` do GIEducation.
5. Salve e ative/publique o workflow.
6. Copie a **Production URL** exibida pelo node e configure no `.env`:

   ```env
   N8N_WEBHOOK_URL=https://SEU-N8N/webhook/gieducation-eventos
   N8N_WEBHOOK_TOKEN=mesmo-token-da-credencial
   ```

7. Reinicie o backend Node. Faça uma atividade de teste e confira **Executions** no N8N.

O workflow recebe eventos anônimos, mantém apenas campos pedagógicos numa lista permitida e separa acertos de pontos para retomada. Não envia nome, e-mail, telefone ou identificadores pessoais para o N8N.

**Importante:** não use a Test URL em produção. O N8N distingue URL de teste e URL de produção; a URL de produção funciona quando o workflow está ativo/publicado. Veja a [documentação do Webhook](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/).

Este workflow demonstra o roteamento e o tratamento do evento. Para enviar notificações, gravar em planilha ou criar alertas, adicione o node correspondente e conecte sua própria credencial (Google Sheets, e-mail ou outro destino). Nenhuma conta externa é presumida ou criada automaticamente.
