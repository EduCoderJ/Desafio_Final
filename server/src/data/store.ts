import fs from 'node:fs';
import path from 'node:path';

const atividadesPath = path.resolve(process.cwd(), 'data/atividades.json');
const atividadesJson = JSON.parse(fs.readFileSync(atividadesPath, 'utf8')) as unknown;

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

const atividades = atividadesJson as Atividade[];

export const dbMemoria: {
  alunoAtual: Aluno;
  atividades: Atividade[];
  tentativas: Tentativa[];
  semanaReferencia: string;
} = {
  alunoAtual: {
    nome: 'Estudante',
    email: '',
    serie: '5º Ano',
    xpTotal: 0,
    xpSemana: 0,
    nivel: 1,
    metaFamiliar: 'Estudar um pouco durante a semana e escolher uma atividade divertida em família.',
    metaXpSemanal: 250
  },
  atividades,
  tentativas: [],
  semanaReferencia: ''
};

export function normalizarResposta(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}
