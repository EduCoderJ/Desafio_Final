import fs from 'node:fs';
import path from 'node:path';
import { atividades, Atividade, PROJECT_ROOT } from './data/store';

type JsonRecord = Record<string, any>;
export interface CurriculumSearchInput {
  query: string;
  grade?: number;
  subject?: string;
  activity?: Atividade;
}

const CACHE_FILE = path.join(PROJECT_ROOT, 'data', 'bncc-ensino-fundamental.json');
const apiBase = () => (process.env.BNCC_API_URL || 'https://api.bncc.dev/v1').replace(/\/+$/, '');
const cache = new Map<string, { expiresAt: number; value: any }>();
const CACHE_TTL_MS = 10 * 60 * 1000;
const SUBJECT_CODES: Record<string, string> = {
  'matemática': 'MA', matematica: 'MA', geografia: 'GE', história: 'HI', historia: 'HI',
  ciências: 'CI', ciencias: 'CI', 'língua portuguesa': 'LP', 'lingua portuguesa': 'LP',
  português: 'LP', portugues: 'LP', arte: 'AR', 'educação física': 'EF', 'educacao fisica': 'EF',
  'ensino religioso': 'ER', 'língua inglesa': 'LI', 'lingua inglesa': 'LI',
};

function normalize(value: unknown): string {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

function textOf(value: any): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(textOf).filter(Boolean).join(', ');
  if (value && typeof value === 'object') return String(value.nome || value.titulo || value.label || value.texto || value.id || '');
  return '';
}

function normalizeRecord(item: JsonRecord, origin = 'bncc.dev'): JsonRecord | null {
  if (!item || typeof item !== 'object' || !/^EF\d{2}[A-Z]{2}\d{2}$/.test(String(item.codigo || ''))) return null;
  const organization = item.organizacao || {};
  const source = item.fonte || {};
  return {
    codigo: String(item.codigo).toUpperCase(),
    etapa: textOf(item.etapa) || 'EF',
    texto: textOf(item.texto || item.descricao || item.habilidade).slice(0, 1200),
    anos: Array.isArray(item.anos) ? item.anos.filter((n: any) => Number.isInteger(n) && n >= 1 && n <= 9) : [],
    componente: textOf(item.componente_nome || item.nome_componente || item.componenteLabel || item.componente),
    unidade_tematica: textOf(item.unidade_tematica_nome || item.unidade_tematica || organization.unidade_tematica),
    objetos_conhecimento: textOf(item.objetos_conhecimento_nomes || item.objetos_conhecimento || item.objetosConhecimento || []),
    campo_atuacao: textOf(item.campo_atuacao_nome || item.campo_atuacao || organization.campos_atuacao),
    pratica_linguagem: textOf(item.pratica_linguagem_nome || item.pratica_linguagem || organization.pratica_linguagem),
    fonte: {
      localizador: textOf(source.localizador).slice(0, 240),
      localizador_pdf: textOf(source.localizador_pdf).slice(0, 240),
      documento: textOf(source.documento || item.documento).slice(0, 120),
    },
    origem: origin,
    url_referencia: `https://bncc.dev/habilidade/${encodeURIComponent(String(item.codigo).toUpperCase())}`,
  };
}

function loadLocalRecords(): JsonRecord[] {
  try {
    if (!fs.existsSync(CACHE_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    const list = Array.isArray(parsed) ? parsed : parsed.habilidades || parsed.itens || [];
    return list.map((item: JsonRecord) => normalizeRecord(item, 'cache_bncc')).filter(Boolean) as JsonRecord[];
  } catch (error: any) {
    console.warn(`Cache BNCC local ignorado: ${error?.name || 'erro de leitura'}.`);
    return [];
  }
}

function rankLocal(records: JsonRecord[], query: string, grade?: number, subject?: string): JsonRecord[] {
  const normalizedQuery = normalize(query);
  const tokens = normalizedQuery.split(/\s+/).filter(token => token.length >= 3);
  const code = query.match(/\bEF\d{2}[A-Z]{2}\d{2}\b/i)?.[0]?.toUpperCase();
  const subjectCode = SUBJECT_CODES[normalize(subject || '')];
  return records.map(record => {
    const haystack = normalize([
      record.codigo, record.texto, record.componente, record.unidade_tematica,
      record.objetos_conhecimento, record.campo_atuacao, record.pratica_linguagem,
    ].join(' '));
    let score = code && record.codigo === code ? 1000 : 0;
    for (const token of tokens) if (haystack.includes(token)) score += token.length > 6 ? 3 : 2;
    if (normalizedQuery && haystack.includes(normalizedQuery)) score += 8;
    if (grade && Array.isArray(record.anos) && record.anos.includes(grade)) score += 4;
    if (subjectCode && record.codigo.slice(4, 6) === subjectCode) score += 5;
    return { record, score };
  }).filter(item => item.score > 0).sort((a, b) => b.score - a.score || a.record.codigo.localeCompare(b.record.codigo))
    .slice(0, 5).map(item => item.record);
}

async function requestApi(pathname: string): Promise<any | null> {
  if (process.env.NODE_ENV === 'test') return null;
  const key = `${apiBase()}${pathname}`;
  const previous = cache.get(key);
  if (previous && previous.expiresAt > Date.now()) return previous.value;
  try {
    const response = await fetch(key, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(3500) });
    if (!response.ok) return null;
    const value = await response.json();
    cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
    return value;
  } catch {
    return null;
  }
}

async function searchRemote(query: string, grade?: number, subject?: string): Promise<JsonRecord[]> {
  if (!query.trim()) return [];
  const params = new URLSearchParams({ q: query.slice(0, 180), etapa: 'EF', limite: '5', pagina: '1' });
  if (grade && grade >= 1 && grade <= 9) params.set('ano', String(grade));
  const subjectCode = SUBJECT_CODES[normalize(subject || '')];
  if (subjectCode) params.set('componente', subjectCode);
  const result = await requestApi(`/busca?${params.toString()}`);
  return (Array.isArray(result?.itens) ? result.itens : []).map((item: JsonRecord) => normalizeRecord(item, 'bncc.dev'))
    .filter(Boolean) as JsonRecord[];
}

async function lookupRemoteCode(code: string): Promise<JsonRecord | null> {
  const result = await requestApi(`/aprendizagens/${encodeURIComponent(code)}`);
  return result ? normalizeRecord(result, 'bncc.dev') : null;
}

function localActivityReference(activity: Atividade): JsonRecord {
  return {
    codigo: activity.habilidadeBncc,
    etapa: 'EF',
    texto: activity.contextoBncc,
    anos: [activity.ano],
    componente: activity.materia,
    unidade_tematica: '',
    objetos_conhecimento: '',
    fonte: { localizador: 'data/atividades.json — contexto pedagógico interno', localizador_pdf: '', documento: 'GIEducation' },
    origem: 'atividade_local_nao_verificada',
    url_referencia: '',
  };
}

export async function buscarReferenciasBncc(input: CurriculumSearchInput): Promise<{ referencias: JsonRecord[]; fonteStatus: string }> {
  const query = input.query.trim().slice(0, 180);
  const code = (query.match(/\bEF\d{2}[A-Z]{2}\d{2}\b/i)?.[0] || input.activity?.habilidadeBncc || '').toUpperCase();
  const localRecords = loadLocalRecords();
  const references: JsonRecord[] = [];

  if (code && /^EF\d{2}[A-Z]{2}\d{2}$/.test(code)) {
    const localExact = localRecords.find(item => item.codigo === code);
    const remoteExact = localExact ? null : await lookupRemoteCode(code);
    if (localExact || remoteExact) references.push(localExact || remoteExact!);
  }

  if (references.length < 4 && query) {
    const localMatches = rankLocal(localRecords, query, input.grade, input.subject);
    for (const item of localMatches) if (!references.some(existing => existing.codigo === item.codigo)) references.push(item);
    if (references.length < 3) {
      const remoteMatches = await searchRemote(query, input.grade, input.subject);
      for (const item of remoteMatches) if (!references.some(existing => existing.codigo === item.codigo)) references.push(item);
    }
  }

  if (input.activity && !references.some(item => item.codigo === input.activity!.habilidadeBncc)) {
    references.push(localActivityReference(input.activity));
  }

  const official = references.filter(item => item.origem === 'bncc.dev' || item.origem === 'cache_bncc');
  const limited = references.slice(0, 4).map(item => ({
    codigo: item.codigo, etapa: item.etapa, texto: item.texto, anos: item.anos,
    componente: item.componente, unidade_tematica: item.unidade_tematica,
    objetos_conhecimento: item.objetos_conhecimento, campo_atuacao: item.campo_atuacao,
    pratica_linguagem: item.pratica_linguagem, fonte: item.fonte,
    origem: item.origem, url_referencia: item.url_referencia,
  }));
  return {
    referencias: limited,
    fonteStatus: official.length ? 'referencias_curriculares_encontradas' : limited.length ? 'somente_contexto_local_nao_verificado' : 'nenhuma_referencia_encontrada',
  };
}

export function _resetBnccApiCacheForTests() { cache.clear(); }
