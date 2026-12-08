Estado atual desta revisão: consulte docs/STATUS-DA-ENTREGA.md e README.md. O texto abaixo é o histórico da entrega anterior.

# GIEducation — relatório técnico da revisão

## Escopo aplicado nesta revisão

A revisão foi feita sobre o arquivo `Desafio_Final.rar` recebido. O conteúdo do arquivo foi inspecionado e os arquivos-fonte relevantes foram extraídos para a área de trabalho, sem copiar dependências instaladas e ambientes virtuais.

### Frontend

- Mantida a identidade azul-marinho e o mascote Navi no login.
- Corrigido o direcionamento do cadastro para uma página própria.
- Criadas páginas independentes para Minhas Trilhas, Catálogo, Central de Atividades, execução, resultado, ajuda e documentação DEV.
- Separadas as etapas Anos Iniciais (1º–5º) e Anos Finais (6º–9º).
- O ano cadastrado personaliza recomendações e filtros iniciais.
- O catálogo permite consultar outras séries sem alterar o ano do perfil.
- Criada uma central com 20 experiências/metadados.
- Criado fluxo de configuração para 10, 20 ou 50 questões, dificuldade e tempo.
- Implementado fluxo inicial do Desafio do Milhão, Memória dos Conceitos, Escape Room e Museu Interativo; o motor de memória faz associação de pares e os outros três utilizam o motor de questão individual com contexto visual/narrativo.
- Execução mostra uma questão por vez, registra resposta no backend, apresenta feedback e oferece acesso ao Navi.
- Criada área de resultado e revisão.
- Criada área de família com autenticação separada do responsável e meta familiar.
- Criada Central de Ajuda com guias do aluno, pedagogia, família e documentação técnica.

### Backend e organização

- `backend-node/src/server.ts` foi definido como backend oficial, por ser o backend já utilizado pelo Dockerfile e pelo CI.
- Scripts da raiz delegam ao backend oficial.
- Rotas pedagógicas duplicadas do backend oficial foram consolidadas em uma implementação por endpoint.
- Corrigida compatibilidade do login entre frontend (`senha`) e backend.
- Adicionadas rotas de catálogo e experiências.
- Restauradas/organizadas rotas de estado, atividades, resposta, XP, metas familiares e diagnóstico IA.
- Adicionada rota Node para encaminhar dica do Navi ao FastAPI.
- Ajustada origem CORS padrão para não abrir acesso cross-origin quando não configurada.
- `server/` foi mantido como legado e documentado como não oficial.

## Limites constatados no conteúdo original

O banco `data/atividades.json` tem 20 questões, todas de Matemática ou Geografia, distribuídas entre 2º e 5º anos. São cinco questões para cada combinação de ano e disciplina. Não há questões de 1º, 3º, 4º, 6º, 7º, 8º ou 9º ano nem das demais disciplinas no conteúdo recebido.

Foram criados metadados para 20 experiências de gamificação e um catálogo de componentes curriculares. Isso não deve ser confundido com 20 bancos de questões revisados ou cobertura curricular completa. A configuração bloqueia a sessão quando não existem questões suficientes; não duplica ou inventa perguntas.

## Testes executados no ambiente de revisão

- Sintaxe JavaScript: `node --check` nos scripts do frontend.
- Sintaxe Python: `python -m py_compile ia-python/main.py`.
- JSON: arquivos JSON do projeto validados.
- HTML: verificados caminhos locais de scripts e CSS e IDs duplicados nas páginas novas.

## Testes ainda não comprovados

A instalação das dependências Node não terminou no ambiente de revisão. Por isso, `npm run typecheck` e `npm run build` não foram confirmados. Também não foram executados testes integrados com PostgreSQL, FastAPI/Gemini, n8n ou navegador real. Esses testes devem ser feitos no computador de desenvolvimento antes do commit/push.

## Próximas etapas obrigatórias

1. Completar bancos de questões para todos os anos e componentes, com revisão pedagógica e códigos curriculares verificados.
2. Criar regras e interfaces próprias para cada uma das 20 experiências; nesta revisão, quatro mecânicas iniciais foram conectadas e as demais permanecem como modelos no catálogo.
3. Incluir classificação de dificuldade revisada nas questões; atualmente a escolha de dificuldade altera principalmente o cronômetro e o rótulo da sessão.
4. Implementar revisão de atividade com recuperação exata da sessão e questões respondidas.
5. Validar fluxo legal e operacional de responsáveis, consentimento e LGPD.
6. Completar recuperação de senha, verificação de e-mail, rate limiting, auditoria e política de retenção.
7. Executar testes integrados, revisar logs e só então publicar no GitHub.
