# Status da entrega — dev, baseada em richard/ajustes

## Funcionalidades verificadas

O tema Arquipélago, as cenas em SVG, a leitura por voz oferecida pelo navegador e o mapa por matéria foram preservados. O mapa permite iniciar na ilha escolhida. Expedição e os quatro modos iniciais continuam disponíveis; os 16 formatos futuros não são apresentados como prontos.

Agora há sessões persistidas no PostgreSQL: a segunda chance, pares encontrados, estrelas, resultado e progresso sobrevivem ao recarregamento e a um novo processo do backend. As tentativas usam um identificador idempotente, e o XP de um conceito não é concedido novamente nem ao mudar de modo, nem após a retenção do histórico detalhado.

As trilhas mostram etapas e domínio real. O catálogo mostra a disponibilidade por ano/matéria e os estados sem conteúdo. A navegação torna Trilhas e Catálogo acessíveis pelo menu. O início mostra histórico, meta, conquistas e orientação de estudo.

Contas usam cookies HttpOnly/SameSite, sem JWT em storage do navegador. Foram implementados recuperação de senha, confirmação de e-mail, limites de requisições, proteção de origem, auditoria e manutenção de retenção. A área familiar tem autorização separada e é a única que altera o combinado.

## Evidência de validação local

- Typecheck e compilação TypeScript aprovados.
- **22 testes Node/PostgreSQL aprovados**, sem ignorados na execução com banco real: concorrência, reenvio, duas tentativas, sigilo do gabarito, pares, autorização, expiração, recuperação/confirmação, reinício do backend e retenção sem repontuar XP.
- **8 testes Python aprovados**: token interno, limites de contexto, fallback, falha do SDK e resumo das tentativas.
- Sintaxe JavaScript e JSON conferidos; nenhuma questão ou código BNCC foi acrescentado.
- Chamadas reais Node → FastAPI local aprovadas para dica e diagnóstico, sem chave Gemini.
- No navegador: entrada, mapa, expedição completa de cinco questões, segunda chance após recarregar, resultado persistido, progresso nas trilhas, catálogo sem conteúdo, campos de cadastro, acesso e metas familiares persistidas e par de memória preservado após recarregar.
- Layout conferido em desktop e celular; cartas de memória ajustadas para duas colunas no celular.
- E-mail e evento n8n testados com endpoints locais de teste, sem enviar mensagens ou dados de estudantes a contas externas.

Os testes usaram dados fictícios em PostgreSQL isolado. O CI foi atualizado para executar a integração PostgreSQL e os testes Python; a execução remota ainda depende de push.

## Conteúdo e escopo que permanecem abertos

O banco tem 20 questões: Matemática e Geografia dos anos 2 e 5, cinco por combinação. Conteúdo dos demais anos/componentes, dificuldades revisadas individualmente, novas habilidades curriculares e revisão docente continuam sendo trabalho pedagógico pendente. Os 16 formatos catalogados além dos quatro iniciais continuam planejados e precisam de mecânica e conteúdo próprios.

Escape e Museu mantêm a mecânica inicial de perguntas contextualizadas. Não se afirma que sejam simuladores completos ou que exista cobertura curricular integral.

## Dependências de homologação externa

- Configurar serviço de envio e testar recebimento real antes de exigir confirmação de e-mail.
- Testar Gemini com a chave e modelo disponíveis na conta da instituição.
- Ativar e testar o workflow n8n real; o envio atual não tem fila de reenvio automático.
- Revisar base legal, fluxo de responsáveis, consentimento, canais de atendimento e política de dados com a instituição antes do uso com estudantes reais.
- Configurar HTTPS, CORS, proxy, backups e retenção na hospedagem. Para múltiplas réplicas, usar limitador compartilhado.
- A validação descrita acima é local; CI remoto e deploy devem ser verificados separadamente.

O trabalho preliminar feito sobre a main foi preservado em um stash identificado; esta entrega foi adaptada à richard/ajustes, sem aplicar sobre ela as telas antigas.
