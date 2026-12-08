# Status da entrega — dev, baseada em richard/ajustes

## Funcionalidades verificadas

O tema Arquipélago, as cenas em SVG, a leitura por voz oferecida pelo navegador e o mapa por matéria foram preservados. O mapa permite iniciar na ilha escolhida. Expedição e os quatro modos iniciais continuam disponíveis; os 16 formatos futuros não são apresentados como prontos.

Agora há sessões persistidas no PostgreSQL: a segunda chance, pares encontrados, estrelas, resultado e progresso sobrevivem ao recarregamento e a um novo processo do backend. As tentativas usam um identificador idempotente, e o XP de um conceito não é concedido novamente nem ao mudar de modo, nem após a retenção do histórico detalhado.

As trilhas mostram etapas e domínio real. O catálogo mostra a disponibilidade por ano/matéria e os estados sem conteúdo. A navegação torna Trilhas e Catálogo acessíveis pelo menu. O início mostra histórico, meta, conquistas e orientação de estudo.

Contas usam cookies HttpOnly/SameSite, sem JWT em storage do navegador. Foram implementados recuperação de senha, confirmação de e-mail, limites de requisições, proteção de origem, auditoria e manutenção de retenção. A área familiar tem autorização separada e é a única que altera o combinado.

## Evidência de validação desta revisão

- `npm run typecheck`: aprovado.
- `npm test`: 10 testes aprovados; teste PostgreSQL real ignorado por ausência de `TEST_DATABASE_URL`.
- `python -m unittest -v` em `ia-python/`: 16 testes aprovados, incluindo `include_reasoning=False`, tratamento de conteúdo vazio, identificação do provedor real, contexto curricular no prompt e bloqueio de código não verificado.
- Os testes BNCC de Node simulam a API para validar busca por código, filtros de ano/componente, proveniência e fallback sem fonte oficial.
- Não foram executadas chamadas reais à Groq, sincronização online do catálogo BNCC ou aplicação do schema num PostgreSQL real, pois o ZIP não contém credenciais e este ambiente não dispõe de um serviço PostgreSQL conectado.
- O frontend foi preservado sem alterações nesta revisão.

A suíte de integração PostgreSQL continua disponível por `TEST_DATABASE_URL` apontando a banco de teste dedicado com nome terminado em `_test`.

## Conteúdo e escopo que permanecem abertos

O banco tem 20 questões: Matemática e Geografia dos anos 2 e 5, cinco por combinação. Conteúdo dos demais anos/componentes, dificuldades revisadas individualmente, novas habilidades curriculares e revisão docente continuam sendo trabalho pedagógico pendente. Os 16 formatos catalogados além dos quatro iniciais continuam planejados e precisam de mecânica e conteúdo próprios.

Escape e Museu mantêm a mecânica inicial de perguntas contextualizadas. Não se afirma que sejam simuladores completos ou que exista cobertura curricular integral.

## Dependências de homologação externa

- Configurar serviço de envio e testar recebimento real antes de exigir confirmação de e-mail.
- Configurar e testar Groq com a chave e modelo disponíveis; Gemini permanece como alternativa opcional.
- Ativar e testar o workflow n8n real; o envio atual não tem fila de reenvio automático.
- Revisar base legal, fluxo de responsáveis, consentimento, canais de atendimento e política de dados com a instituição antes do uso com estudantes reais.
- Configurar HTTPS, CORS, proxy, backups e retenção na hospedagem. Para múltiplas réplicas, usar limitador compartilhado.
- A validação descrita acima é local; CI remoto e deploy devem ser verificados separadamente.

O trabalho preliminar feito sobre a main foi preservado em um stash identificado; esta entrega foi adaptada à richard/ajustes, sem aplicar sobre ela as telas antigas.
