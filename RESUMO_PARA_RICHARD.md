# GIEducation — entrega técnica para análise do Richard

## Situação consolidada

A base do protótipo já tinha telas, lógica de XP, correção de atividades e um serviço de IA em Python encaminhado pelo time. O trabalho desta revisão foi organizar essas peças na estrutura real do repositório e conectar as responsabilidades sem duplicar a chamada ao Gemini.

## O que está organizado nesta versão

1. **Frontend responsivo:** página inicial/login em layout dividido azul, inspirado na organização visual da referência da Alura; em celular o layout vira coluna. Há Minha área, Atividades e Estúdio & APIs.
2. **Banco inicial de atividades:** 20 registros JSON, divididos exatamente em Matemática e Geografia, para 2º e 5º anos, com cinco atividades por combinação.
3. **Backend Node/Express:** identifica o perfil demonstrativo, serve o frontend, corrige respostas, registra tentativas, calcula XP e mantém metas familiares.
4. **Serviço Python/FastAPI:** os endpoints enviados foram preservados e adaptados para `google-genai`; `POST /ia/dica` fornece pista sem gabarito e `POST /ia/diagnostico` agrega tentativas e taxa de acerto.
5. **BNCC:** as atividades ficam no JSON local e a API curricular é consultada à parte, para não tornar a apresentação dependente da disponibilidade externa.
6. **N8N:** workflow de webhook para receber evento anônimo, sanitizar campos, separar acerto de ponto para retomada e responder ao backend.
7. **Hospedagem e CI:** `render.yaml` prepara dois serviços (Express e FastAPI); GitHub Actions valida TypeScript, Python e o JSON.

## Arquitetura acordada

`Navegador → Node/Express → Python/FastAPI → Gemini`

`Node/Express → Webhook N8N` quando uma atividade é respondida.

O Node é a porta única do navegador. A chave Gemini só é usada pelo Python e não vai ao JavaScript. Nome e e-mail não são enviados à IA nem ao N8N.

## Fluxo sugerido para a apresentação (4 horas)

1. Entrar com perfil demonstrativo e selecionar 2º ou 5º ano.
2. Abrir as atividades locais filtradas por ano e matéria.
3. Responder uma questão e mostrar correção, ponto de melhoria e XP.
4. Pedir uma dica pedagógica pela camada Python/Gemini.
5. Abrir Minha área e mostrar progresso/meta/histórico.
6. Mostrar a execução do evento no N8N e o resumo de diagnóstico do Python.

O fluxo principal continua funcionando com o JSON local. A IA e o N8N são demonstrações complementares e precisam de suas chaves/URLs configuradas.

## Pendências externas antes de executar em conjunto

- Instalar dependências Node e Python no computador de execução.
- Inserir a chave Gemini no `.env`/ambiente de hospedagem.
- Importar e ativar `n8n/workflow_gieducation.json`, configurar Header Auth e inserir a Production URL.
- Conectar o repositório GitHub e executar push; depois conectar o Render ao repositório para deploy.
- Validar pedagogicamente os 20 itens e seus códigos BNCC.

## Limitações importantes

É um protótipo de demonstração. O login identifica perfil, mas não valida senha. O estado persiste em JSON local e ainda é um perfil compartilhado por instância. Antes de alunos reais, precisa de autenticação, banco multiusuário, autorização de responsáveis, consentimento e revisão LGPD/segurança.
