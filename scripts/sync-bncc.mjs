#!/usr/bin/env node
/**
 * Sincroniza o conjunto de habilidades do Ensino Fundamental a partir da API
 * aberta bncc.dev, que publica registros rastreáveis à planilha e ao PDF oficiais
 * do MEC. Os dados são licenciados CC BY 4.0; mantenha a atribuição no arquivo.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const api = (process.env.BNCC_API_URL || 'https://api.bncc.dev/v1').replace(/\/+$/, '');
const output = path.join(root, 'data', 'bncc-ensino-fundamental.json');
const pageSize = 200;
const all = [];
let page = 1;
let expected = null;

while (expected === null || all.length < expected) {
  const url = new URL(`${api}/habilidades`);
  url.searchParams.set('etapa', 'EF');
  url.searchParams.set('limite', String(pageSize));
  url.searchParams.set('pagina', String(page));
  const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`API BNCC respondeu HTTP ${response.status} na página ${page}.`);
  const body = await response.json();
  if (!Array.isArray(body.itens)) throw new Error('Formato inesperado da API BNCC: campo itens ausente.');
  expected = Number(body.total || 0);
  all.push(...body.itens);
  if (!body.itens.length || page * pageSize >= expected) break;
  page += 1;
}

if (!all.length || (expected !== null && all.length !== expected)) {
  throw new Error(`Sincronização incompleta: recebidas ${all.length} habilidades; API informou ${expected}.`);
}
const codes = new Set(all.map(item => item.codigo));
if (codes.size !== all.length) throw new Error('A API retornou códigos BNCC repetidos.');
await fs.writeFile(output, `${JSON.stringify({
  meta: {
    nome: 'BNCC — Ensino Fundamental',
    dataset: 'bncc-dev/bncc-dados',
    api: api,
    etapa: 'EF',
    total: all.length,
    sincronizado_em: new Date().toISOString(),
    licenca: 'CC BY 4.0',
    proveniencia: 'Cada registro inclui localizador de origem e referência ao documento oficial do MEC.',
  },
  habilidades: all,
}, null, 2)}\n`, 'utf8');
console.log(`BNCC sincronizada: ${all.length} habilidades em ${path.relative(root, output)}.`);
