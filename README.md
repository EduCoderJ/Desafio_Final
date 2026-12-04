# GIEducation — base de reformulação funcional

## 1. Objetivo desta entrega

A experiência do estudante usa o tema **Arquipélago**: cada matéria é um mundo, cada atividade é uma ilha desenhada em blocos 3D e o aluno joga a partir de um mapa de fases.

O pacote é uma base de desenvolvimento sobre o projeto recebido. Não representa certificação de produção nem afirma que todos os conteúdos curriculares ou jogos estejam concluídos.

## 2. Páginas do frontend

| Página | Responsabilidade |
|---|---|
| `frontend/index.html` | Entrada |
| `frontend/cadastro.html` | Cadastro individual e dados do responsável quando aplicável |
| `frontend/aluno.html` | Início: ilhas por matéria, meta da semana e últimas fases |
| `frontend/trilhas.html` | Trilhas recomendadas por etapa e ano |
| `frontend/catalogo.html` | Biblioteca de componentes curriculares, com filtros |
| `frontend/atividades.html` | Mapa de fases e os quatro modos de jogo |
| `frontend/atividade-execucao.html` | Execução isolada, uma questão por tela |
| `frontend/resultado.html` | Resultado e revisão da sessão |
| `frontend/familia.html` | Acesso separado do responsável e metas |
| `frontend/ajuda.html` | Ajuda do estudante, documentação pedagógica e família |
| `frontend/documentacao.html` | Documentação DEV |
| `frontend/estudios-apis.html` | Situação dos serviços e principais rotas |

Os estilos compartilhados ficam em `frontend/css/style.css`. Scripts comuns e específicos ficam em `frontend/js/`.

| Script | Responsabilidade |
|---|---|
| `js/mundo.js` | Motor das ilhas em SVG. Cada atividade tem uma cena em `CENAS`, pelo `id`; sem cena, aparece a ilha padrão |
| `js/shell.js` | Barra superior comum |
| `js/mapa.js` | Mapa de fases e modos de jogo |
| `js/execucao.js` | Fase: resposta, segunda chance, dica na cena, voz e jogo da memória |
| `js/portal.js` | Perfil, trilhas, catálogo, ajuda e situação dos serviços |

## 3. Separação funcional

### Minhas Trilhas
- Apresenta Anos Iniciais (1º ao 5º) e Anos Finais (6º ao 9º).
- A etapa recomendada parte do ano informado no cadastro.
- O cadastro direciona recomendações; não deve bloquear consulta a outros anos no catálogo.
- Trilhas são percursos de aprendizagem, não uma lista de disciplinas duplicada do catálogo.

### Catálogo de Aprendizagem
- Permite filtrar etapa, ano, disciplina e texto.
- Anos iniciais: Língua Portuguesa, Matemática, Ciências, História, Geografia, Arte, Educação Física e Ensino Religioso.
- Anos finais: os mesmos componentes e Língua Inglesa.
- Projetos de Vida é apresentado como percurso complementar/interdisciplinar.
- Ensino Religioso deve respeitar as regras de oferta e matrícula aplicáveis à rede. A oferta de Inglês nos anos iniciais pode variar por rede; a implementação local deve seguir a matriz curricular da escola.

### Mapa de fases
- Anos e matérias vêm do conteúdo cadastrado, então não existe seleção vazia.
- Cada ilha é uma atividade. Fases concluídas ganham estrela; nenhuma fica bloqueada.
- Quatro modos: Desafio do Milhão, Memória dos Conceitos, Escape Room Científico e Museu Interativo.
- `data/experiencias.json` mantém outros formatos catalogados como planejados.
- "Ouvir a pergunta" usa a voz do próprio navegador.

## 4. Estado real do conteúdo pedagógico recebido

O arquivo original `data/atividades.json` contém **20 questões**: 10 de Matemática e 10 de Geografia, distribuídas entre 2º e 5º anos (5 questões por combinação de ano e disciplina). Todas são de múltipla escolha.

Portanto, a plataforma lista os nove anos e os componentes curriculares, mas o banco atual ainda não contém questões para todos os anos e disciplinas. A seleção de 20 ou 50 questões será bloqueada quando não houver quantidade suficiente. Não há repetição automática nem perguntas fictícias para completar a lista.

`data/experiencias.json` contém 20 modelos de atividade. Isso é diferente de possuir 20 bancos de questões revisados. `data/catalogo-curricular.json` descreve os componentes e observações de oferta, não certifica a cobertura completa da BNCC/Referencial Curricular Gaúcho.

Os códigos BNCC existentes nas 20 questões foram preservados. Novos códigos, objetos de conhecimento e habilidades não devem ser inventados: precisam ser conferidos na documentação curricular oficial e revisados pedagogicamente antes de serem incluídos.

## 5. Backend oficial e duplicidade

A execução oficial passa a ser `backend-node/src/server.ts`, pois esse backend já é o alvo do Dockerfile e do workflow de CI e contém autenticação PostgreSQL/JWT. Os scripts da raiz (`npm run dev`, `build`, `start`, `typecheck`) agora delegam para `backend-node`.

O único backend é `backend-node/`. A pasta legada `server/` foi removida.

`data/atividades.json` aceita qualquer quantidade de atividades; o servidor valida o formato de cada uma ao iniciar.

Cada questão permite duas tentativas: a dica aparece no primeiro erro e o gabarito só é revelado quando a questão se encerra.

As rotas antigas duplicadas do backend oficial foram removidas na consolidação. As rotas pedagógicas foram mantidas em uma única implementação.

## 6. Endpoints principais

| Método | Rota | Uso |
|---|---|---|
| GET | `/api/saude` | Estado do backend e serviço IA |
| POST | `/api/auth/register` | Cadastro |
| POST | `/api/auth/login` | Login |
| GET | `/api/me` | Perfil autenticado |
| GET | `/api/estado` | Perfil e histórico de tentativas |
| GET | `/api/catalogo` | Metadados curriculares |
| GET | `/api/experiencias` | Vinte experiências |
| GET | `/api/atividades?ano=2&materia=Matemática` | Questões cadastradas |
| POST | `/api/atividades/responder` | Correção, tentativa e XP |
| POST | `/api/ia/dica` | Dica contextual do Navi via FastAPI |
| POST | `/api/ia/diagnostico` | Resumo pedagógico de tentativas |
| POST | `/api/familia/confirmar` | Autenticação do responsável |
| POST | `/api/pais/meta` | Meta e combinado familiar |

As rotas protegidas exigem `Authorization: Bearer <token>`. A chave Gemini fica no serviço Python, não no navegador.

## 7. Instalação local

Pré-requisitos: Node.js 22, npm, Python 3.12 ou superior e PostgreSQL (local ou Docker).

1. Copie `.env.example` para `.env`.
2. Configure `DATABASE_URL`, `JWT_SECRET` (mínimo 32 caracteres aleatórios), `AI_SERVICE_URL`, `AI_SERVICE_TOKEN` e, se usar IA, `GEMINI_API_KEY`.
3. Crie o banco PostgreSQL e aplique `database/schema.sql`.
4. Instale dependências: `npm install --prefix backend-node`.
5. Inicie o backend: `npm run dev --prefix backend-node`.
6. Em outro terminal, entre em `ia-python`, crie um ambiente virtual e execute `pip install -r requirements.txt`.
7. Inicie a IA: `uvicorn main:app --reload --port 8000`.
8. Acesse `http://localhost:3000`.

Com Docker Compose, configure as variáveis e execute `docker compose up --build`. O n8n é opcional e usa o profile `automation`.

## 8. Automação n8n

Importe `n8n/workflow_gieducation.json`, configure Header Auth com `x-gieducation-token`, ative o workflow e use a Production URL em `N8N_WEBHOOK_URL`. O backend envia um evento pedagógico mínimo sem nome ou e-mail do estudante. Consulte `n8n/README.md`.

## 9. Segurança e privacidade — pendências antes de produção

- Revisar fluxo de consentimento e base legal para crianças/adolescentes com orientação institucional/jurídica. O checkbox atual é apenas um controle de protótipo, não prova consentimento válido.
- Adicionar recuperação segura de senha, verificação de e-mail, rate limiting, auditoria e política de retenção.
- Restringir CORS aos domínios reais.
- Usar HTTPS e segredos fortes no ambiente de hospedagem.
- Avaliar cookie HttpOnly/SameSite em vez de manter JWT no sessionStorage para produção.
- Revisar autorização de responsável e garantir que tokens de responsável não possam responder atividades como estudante.
- Fazer minimização de dados enviados à IA e ao n8n.

## 10. Testes e publicação

Antes do push: `npm run typecheck`, `npm run build`, validar JSON, `python -m py_compile ia-python/main.py`, testar cadastro/login, consultar `/api/me`, `/api/atividades`, responder questão, revisar XP, testar dica IA e evento n8n, e conferir responsividade. A publicação no GitHub/Render só deve ser considerada concluída depois dos testes e do push efetivo.

Consulte também `docs/` para os guias detalhados.
