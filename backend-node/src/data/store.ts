import fs from 'node:fs';
import path from 'node:path';

const PROJECT_ROOT = path.resolve(__dirname, '../../../');
const ACTIVITIES_FILE = path.join(PROJECT_ROOT, 'data', 'atividades.json');
const STATE_FILE = process.env.STATE_FILE || path.join(PROJECT_ROOT, 'database', 'prototype-state.json');

export type Serie = '2º Ano' | '5º Ano';
export type ModoJogo =
  | 'desafio_conhecimento'
  | 'batalha_conhecimento'
  | 'escape_room'
  | 'detetives_saber'
  | 'caminho_descobertas'
  | 'supermercado_maluco'
  | 'museu_interativo'
  | 'maquina_tempo'
  | 'sobrevivencia_ilha';

export interface Atividade {
  id: string;
  ano: 2 | 5;
  serie: Serie;
  componente: 'MA' | 'GE';
  materia: 'Matemática' | 'Geografia';
  modo: ModoJogo;
  formato: 'alternativas';
  titulo: string;
  enunciado: string;
  visual: string;
  opcoes: { A: string; B: string; C: string };
  respostaCorreta: 'A' | 'B' | 'C';
  xpRecompensa: number;
  habilidadeBncc: string;
  contextoBncc: string;
  feedbackAcerto: string;
  dicaMelhoria: string;
}

export interface Tentativa {
  id: string;
  atividadeId: string;
  tituloAtividade: string;
  topicoTitulo: string;
  materia: string;
  ano: number;
  acertou: boolean;
  xpGanho: number;
  dicaMelhoria?: string;
  timestamp: string;
}

export interface Aluno {
  nome: string;
  email: string;
  serie: Serie;
  xpTotal: number;
  xpSemana: number;
  nivel: number;
  metaFamiliar: string;
  metaXpSemanal: number;
}

interface PersistedState {
  alunoAtual?: Partial<Aluno>;
  tentativas?: Tentativa[];
  semanaReferencia?: string;
}

const parsedActivities = JSON.parse(fs.readFileSync(ACTIVITIES_FILE, 'utf8')) as Atividade[];
if (parsedActivities.length !== 20) {
  throw new Error(`O banco local deve conter 20 atividades; foram encontradas ${parsedActivities.length}.`);
}

const defaultStudent: Aluno = {
  nome: 'Estudante',
  email: '',
  serie: '5º Ano',
  xpTotal: 0,
  xpSemana: 0,
  nivel: 1,
  metaFamiliar: 'Estudar um pouco durante a semana e escolher uma atividade divertida em família.',
  metaXpSemanal: 250
};

function readPersistedState(): PersistedState {
  try {
    if (!fs.existsSync(STATE_FILE)) return {};
    return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as PersistedState;
  } catch (error) {
    console.warn('Não foi possível ler o estado salvo. Um estado novo será iniciado.', error);
    return {};
  }
}

const savedState = readPersistedState();

export const dbMemoria = {
  alunoAtual: { ...defaultStudent, ...(savedState.alunoAtual || {}) } as Aluno,
  atividades: parsedActivities,
  tentativas: Array.isArray(savedState.tentativas) ? savedState.tentativas : [],
  semanaReferencia: savedState.semanaReferencia || ''
};

export function salvarEstado(): void {
  try {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    const temporaryFile = `${STATE_FILE}.tmp`;
    fs.writeFileSync(temporaryFile, JSON.stringify({
      alunoAtual: dbMemoria.alunoAtual,
      tentativas: dbMemoria.tentativas,
      semanaReferencia: dbMemoria.semanaReferencia
    }, null, 2), 'utf8');
    fs.renameSync(temporaryFile, STATE_FILE);
  } catch (error) {
    console.error('Não foi possível persistir o estado local:', error);
  }
}

export function normalizarResposta(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}
