# Plano detalhado para completar os bancos de conteúdo

## Objetivo

Transformar o catálogo de disciplinas em uma biblioteca efetiva de aprendizagem, com questões revisadas por ano, habilidade e dificuldade.

## Matriz de cobertura

A matriz de produção deve cruzar:
- 9 anos escolares (1º ao 9º);
- componentes curriculares da etapa;
- unidades temáticas/campos de atuação;
- objetos de conhecimento;
- habilidades curriculares aplicáveis;
- três níveis de dificuldade;
- tipos de item (alternativa, associação, ordenação, resposta curta, interpretação, problema contextualizado).

## Ficha obrigatória de questão

```json
{
  "id": "identificador-estavel",
  "ano": 3,
  "materia": "Matemática",
  "unidadeTematica": "A preencher após validação curricular",
  "objetoConhecimento": "A preencher após validação curricular",
  "habilidadeBncc": "Código conferido em fonte oficial",
  "titulo": "Título curto",
  "enunciado": "Enunciado adequado ao ano escolar",
  "formato": "alternativas",
  "opcoes": {"A":"...","B":"...","C":"...","D":"..."},
  "respostaCorreta": "B",
  "nivelDificuldade": "facil",
  "feedbackAcerto": "Explicação do conceito",
  "dicaMelhoria": "Pista para retomada",
  "revisadoPorProfessor": false,
  "versaoConteudo": 1
}
```

O exemplo é um esquema de preenchimento, não uma questão curricular pronta nem um código BNCC real.

## Volume sugerido para a primeira cobertura

1. Produzir um conjunto mínimo por ano e disciplina prioritária.
2. Garantir variedade de habilidade, formato e contexto.
3. Separar itens de diagnóstico inicial dos itens de prática.
4. Ter pelo menos 10 itens validados por seleção antes de habilitar sessão de 10 perguntas; 20 e 50 exigem os respectivos volumes sem repetição.
5. Revisar tecnicamente o gabarito e pedagogicamente o feedback.

## Critérios de publicação

- Nenhum item entra em produção sem fonte curricular conferida.
- Toda questão tem gabarito único e justificativa.
- Questões inadequadas à faixa etária são bloqueadas.
- A IA pode apoiar a elaboração, mas o professor revisa e aprova.
- Histórico guarda versão da questão para permitir auditoria de tentativas antigas.
