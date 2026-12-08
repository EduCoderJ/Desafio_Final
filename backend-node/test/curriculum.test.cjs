const test = require('node:test');
const assert = require('node:assert/strict');
const { buscarReferenciasBncc, _resetBnccApiCacheForTests } = require('../dist/curriculum');

const habilidade = {
  codigo: 'EF02MA06', etapa: 'EF', texto: 'Resolver e elaborar problemas de adição e de subtração.',
  anos: [2], componente: { id: 'ef-comp-ma', nome: 'Matemática' }, unidade_tematica: 'Números',
  objetos_conhecimento: 'Problemas envolvendo diferentes significados da adição e da subtração',
  fonte: { localizador: 'aba Matemática, linha de exemplo', localizador_pdf: 'BNCC homologada, página de referência' },
};

test('consulta por código BNCC recupera registro curricular e proveniência', async () => {
  const original = global.fetch;
  _resetBnccApiCacheForTests();
  global.fetch = async (url) => {
    assert.match(String(url), /\/aprendizagens\/EF02MA06$/);
    return { ok: true, json: async () => habilidade };
  };
  try {
    const result = await buscarReferenciasBncc({ query: 'Explique EF02MA06', grade: 2, subject: 'Matemática' });
    assert.equal(result.referencias[0].codigo, 'EF02MA06');
    assert.equal(result.referencias[0].componente, 'Matemática');
    assert.equal(result.referencias[0].origem, 'bncc.dev');
    assert.match(result.referencias[0].fonte.localizador_pdf, /BNCC homologada/);
    assert.equal(result.fonteStatus, 'referencias_curriculares_encontradas');
  } finally { global.fetch = original; }
});

test('consulta textual filtra etapa, ano e componente', async () => {
  const original = global.fetch;
  _resetBnccApiCacheForTests();
  global.fetch = async (url) => {
    const parsed = new URL(String(url));
    assert.equal(parsed.pathname, '/v1/busca');
    assert.equal(parsed.searchParams.get('etapa'), 'EF');
    assert.equal(parsed.searchParams.get('ano'), '2');
    assert.equal(parsed.searchParams.get('componente'), 'MA');
    return { ok: true, json: async () => ({ total: 1, itens: [habilidade] }) };
  };
  try {
    const result = await buscarReferenciasBncc({ query: 'problemas de adição', grade: 2, subject: 'Matemática' });
    assert.equal(result.referencias[0].codigo, 'EF02MA06');
  } finally { global.fetch = original; }
});

test('quando a API e o cache não estão disponíveis, contexto de atividade não é rotulado como oficial', async () => {
  const original = global.fetch;
  _resetBnccApiCacheForTests();
  global.fetch = async () => { throw new Error('offline'); };
  try {
    const result = await buscarReferenciasBncc({
      query: 'me ajude', grade: 2, subject: 'Matemática',
      activity: { habilidadeBncc: 'EF02MA06', ano: 2, materia: 'Matemática', contextoBncc: 'Problemas de adição', titulo: 'Adição', } ,
    });
    assert.equal(result.referencias[0].origem, 'atividade_local_nao_verificada');
    assert.equal(result.fonteStatus, 'somente_contexto_local_nao_verificado');
  } finally { global.fetch = original; }
});
