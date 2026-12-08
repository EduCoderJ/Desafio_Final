# Validação e publicação

## Confirmado nesta revisão local

- [x] Typecheck e build do backend oficial.
- [x] 22 testes Node com PostgreSQL real e 8 testes Python.
- [x] Cadastro, entrada e sessão com cookie HttpOnly.
- [x] Validação de responsável e separação de permissões.
- [x] Mapa com anos e matérias disponíveis, sem bloquear ilhas pelo cadastro.
- [x] Expedição completa, segunda chance e gabarito apenas ao encerrar a questão.
- [x] Concorrência e reenvio sem duplicar tentativas ou XP.
- [x] Memória validada no servidor, com pares e erros persistidos.
- [x] Retomada após recarregar e em outro processo do backend.
- [x] Trilhas e catálogo com progresso e disponibilidade reais.
- [x] Resultado, estrelas e histórico recuperados do servidor.
- [x] Retenção em banco de teste sem permitir novo XP para conteúdo já dominado.
- [x] Recuperação, verificação e expiração de links com serviço de e-mail local de teste.
- [x] Node → FastAPI local e fallback sem chave Gemini.
- [x] Webhook n8n validado com receptor local de teste e dados minimizados.
- [x] Navegação e layout conferidos em desktop e celular.

## Antes de uma publicação real

- [ ] Aplicar o schema atualizado no banco de destino, com backup.
- [ ] Configurar HTTPS, JWT_SECRET forte, APP_URL, CORS_ORIGIN e proxy da hospedagem.
- [ ] Configurar o serviço de e-mail e testar recebimento real, confirmação e recuperação.
- [ ] Conferir chave/modelo Gemini e testar resposta real na conta da instituição.
- [ ] Ativar workflow n8n e validar a credencial Header Auth e Production URL reais.
- [ ] Definir política de retenção, atendimento e exclusão de contas com a instituição.
- [ ] Validar fluxo de responsáveis, base legal e consentimento antes de cadastrar estudantes reais.
- [ ] Revisar pedagogicamente conteúdo, habilidades, acessibilidade e adequação ao ano.
- [ ] Fazer testes com leitores de tela e dispositivos usados pelos estudantes.
- [ ] Em múltiplas réplicas, substituir o limitador por um contador compartilhado.
- [ ] Se entrega garantida de eventos for necessária, implementar fila persistente/reenvio n8n.
- [ ] Revisar diff, confirmar branch, executar CI remoto após push e testar homologação.

Os 16 formatos futuros e a cobertura de outros anos/componentes permanecem no roadmap. Este checklist não declara que eles já foram implementados. Deploy não foi realizado nesta revisão.
