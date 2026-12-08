import { randomInt, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { atividades, Atividade, PROJECT_ROOT, publicActivity } from './data/store';

export const experiences: { id: string; titulo: string; engine: string; status: string }[] = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'data/experiencias.json'), 'utf8'));
export const curriculum = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'data/catalogo-curricular.json'), 'utf8'));
export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
export const fail = (status: number, message: string): never => { throw new HttpError(status, message); };
export const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) { const j = randomInt(i + 1); [result[i], result[j]] = [result[j], result[i]]; }
  return result;
}
export function selectActivities(grade: number, subject = 'Todas') { return atividades.filter(a => a.ano === grade && (subject === 'Todas' || a.materia === subject)); }
export type Answer = { activityId: string; title: string; correct: boolean; xp: number; feedback: string; hint: string; subject: string; grade: number; answer: string; respostaCorreta: string; stars: number; errors: number };
export type Correction = { acertou: boolean; encerrada: boolean; tentativasRestantes: number; xpGanho: number; dicaMelhoria?: string; respostaCorreta?: string; feedback?: string; stars: number };
export interface Session {
  config: { gameId: string; gameTitle: string; grade: number; subject: string; count: number; start: number };
  questionIds: string[]; questions: Atividade[];
  // A associação entre IDs opacos e os pares permanece somente no banco.
  cards: { id: string; pair: string; text: string }[];
  attempts: Answer[]; wrongAnswers: Record<string, string[]>; memoryErrors: number;
  receipts: Record<string, { fingerprint: string; result: Correction | { matched: boolean; attempt: Answer | null } }>;
}
export function createSession(input: Record<string, unknown>): Session {
  const game = input.gameId === 'expedicao' ? { id: 'expedicao', titulo: 'Expedição', engine: 'quiz' } : experiences.find(e => e.id === input.gameId);
  if (!game || game.engine === 'planned') fail(400, 'Este formato aguarda mecânica e conteúdo específico. Escolha um dos quatro formatos disponíveis.');
  const grade = Number(input.grade), count = Number(input.count), subject = String(input.subject || 'Todas');
  if (!Number.isInteger(grade) || grade < 1 || grade > 9 || !Number.isInteger(count) || count < 1 || count > 50) fail(400, 'Configuração inválida. Confira ano e quantidade de fases.');
  const available = selectActivities(grade, subject);
  const start = input.startActivityId ? available.findIndex(a => a.id === input.startActivityId) : 0;
  if (start < 0 || (input.startActivityId && game.id !== 'expedicao')) fail(400, 'Fase inicial inválida para esta expedição.');
  const candidates = available.slice(start);
  if (candidates.length < count) fail(409, `Existem ${candidates.length} fases nesta seleção; foram solicitadas ${count}. Volte ao mapa.`);
  const questions = (game.id === 'expedicao' ? candidates : shuffle(candidates)).slice(0, count);
  return { config: { gameId: game.id, gameTitle: game.titulo, grade, subject, count, start }, questions, questionIds: questions.map(q => q.id),
    cards: game.engine === 'memory' ? shuffle(questions.flatMap(q => [{ id: randomUUID(), pair: q.id, text: q.titulo }, { id: randomUUID(), pair: q.id, text: q.contextoBncc }])) : [],
    attempts: [], wrongAnswers: {}, receipts: {}, memoryErrors: 0 };
}
export function sessionView(id: string, state: Session) {
  const complete = state.attempts.length === state.questionIds.length;
  const current = state.questions.find(a => a.id === state.questionIds[state.attempts.length]);
  const wrongAnswers = current ? state.wrongAnswers[current.id] || [] : [];
  return { id, config: state.config, total: state.questionIds.length, completed: complete, attempts: state.attempts,
    correct: state.attempts.filter(a => a.correct).length, xp: state.attempts.reduce((n, a) => n + a.xp, 0), stars: state.attempts.reduce((n, a) => n + a.stars, 0),
    memoryErrors: state.memoryErrors, question: complete || state.cards.length ? null : publicActivity(current!),
    current: { wrongAnswers, hint: wrongAnswers.length ? current?.dicaMelhoria : '', tentativasRestantes: 2 - wrongAnswers.length },
    cards: state.cards.map(({ id, text, pair }) => ({ id, text, matched: state.attempts.some(a => a.activityId === pair) })) };
}
export function quizAnswer(state: Session, activityId: string, answer: string) {
  if (state.cards.length) fail(400, 'Use a associação de cartas nesta sessão.');
  if (state.questionIds[state.attempts.length] !== activityId) fail(409, 'Esta fase já foi encerrada ou não é a fase atual.');
  const activity = state.questions.find(a => a.id === activityId)!;
  if (!Object.hasOwn(activity.opcoes, answer)) fail(400, 'Selecione uma alternativa válida.');
  const wrong = state.wrongAnswers[activityId] || [];
  if (wrong.includes(answer)) fail(409, 'Você já tentou esta alternativa. Escolha outra resposta.');
  const correct = answer === activity.respostaCorreta;
  const errors = wrong.length + (correct ? 0 : 1);
  return { activity, correct, errors, closed: correct || errors >= 2, stars: correct ? (errors ? 1 : 2) : 0 };
}
export function memoryPair(state: Session, firstId: string, secondId: string) {
  const first = state.cards.find(c => c.id === firstId), second = state.cards.find(c => c.id === secondId);
  if (!first || !second || firstId === secondId) fail(400, 'Selecione duas cartas diferentes desta sessão.');
  if (first.pair !== second.pair) return { matched: false };
  const previous = state.attempts.find(a => a.activityId === first.pair);
  if (previous) return { matched: true, previous };
  return { matched: true, activity: state.questions.find(a => a.id === first.pair)! };
}
export function buildTracks(grade: number, mastered: Set<string>) {
  return [...new Set(selectActivities(grade).map(a => a.materia))].map(subject => {
    const items = selectActivities(grade, subject);
    return { id: `${grade}-${subject}`, title: subject === 'Matemática' ? 'Investigar e resolver' : subject === 'Geografia' ? 'Observar o mundo' : `Explorar ${subject}`,
      grade, subject, total: items.length, completed: items.filter(a => mastered.has(a.id)).length,
      steps: items.map((a, i) => ({ id: a.id, title: a.titulo, concept: a.contextoBncc, completed: mastered.has(a.id), order: i + 1 })), next: items.find(a => !mastered.has(a.id))?.id || null };
  });
}
