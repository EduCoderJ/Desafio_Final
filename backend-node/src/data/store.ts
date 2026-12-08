import fs from 'node:fs';
import path from 'node:path';

export const PROJECT_ROOT = path.resolve(__dirname, '../../../');
const ACTIVITIES_FILE = path.join(PROJECT_ROOT, 'data', 'atividades.json');

export interface Atividade {
  id: string;
  ano: number;
  serie: string;
  componente: string;
  materia: string;
  modo: string;
  formato: 'alternativas';
  titulo: string;
  enunciado: string;
  visual: string;
  opcoes: Record<string, string>;
  respostaCorreta: string;
  xpRecompensa: number;
  habilidadeBncc: string;
  contextoBncc: string;
  feedbackAcerto: string;
  dicaMelhoria: string;
}

// Aceita qualquer quantidade de atividades; o que se valida é o formato de cada uma.
function carregarAtividades(): Atividade[] {
  const lista = JSON.parse(fs.readFileSync(ACTIVITIES_FILE, 'utf8')) as Atividade[];
  if (!Array.isArray(lista) || !lista.length) throw new Error('data/atividades.json está vazio ou não é uma lista.');
  const ids = new Set<string>();
  for (const item of lista) {
    const rotulo = item?.id || '(sem id)';
    if (!item?.id || ids.has(item.id)) throw new Error(`Atividade com id ausente ou repetido: ${rotulo}`);
    ids.add(item.id);
    if (!Number.isInteger(item.ano) || item.ano < 1 || item.ano > 9) throw new Error(`Ano inválido em ${rotulo}`);
    if (!item.materia || !item.titulo || !item.enunciado || !item.dicaMelhoria)
      throw new Error(`Campos obrigatórios ausentes em ${rotulo}`);
    if (!item.opcoes?.[item.respostaCorreta]) throw new Error(`respostaCorreta não existe nas opções de ${rotulo}`);
    if (!Number.isInteger(item.xpRecompensa) || item.xpRecompensa < 0) throw new Error(`xpRecompensa inválido em ${rotulo}`);
  }
  return lista;
}

export const atividades = carregarAtividades();

export function publicActivity({ respostaCorreta, feedbackAcerto, dicaMelhoria, ...activity }: Atividade) { return activity; }

export function normalizarResposta(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}
