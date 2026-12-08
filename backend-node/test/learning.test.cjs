const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createSession, quizAnswer, memoryPair, sessionView, buildTracks } = require('../dist/learning');
const config = { gameId: 'desafio-milhao', grade: 2, subject: 'Matemática', count: 5 };
test('rejeita conteúdo insuficiente, formato planejado e configuração adulterada', () => {
  for (const changes of [{ count: 10 }, { grade: 9 }, { gameId: 'english-quest' }, { count: 0 }, { count: 51 }, { grade: 2.5 }]) assert.throws(() => createSession({ ...config, ...changes }));
});
test('não repete questões nem revela gabarito, feedback ou dica antes da tentativa', () => {
  const state = createSession(config), view = sessionView('teste', state);
  assert.equal(new Set(state.questionIds).size, 5);
  for (const field of ['respostaCorreta', 'feedbackAcerto', 'dicaMelhoria']) assert.equal(view.question[field], undefined);
  for (const field of ['questions', 'questionIds', 'receipts']) assert.equal(view[field], undefined);
  assert.throws(() => quizAnswer(state, state.questionIds[1], 'A')); assert.throws(() => quizAnswer(state, state.questionIds[0], 'INVALIDA'));
});
test('expedição começa na fase escolhida e mantém a ordem do mapa', () => {
  const state = createSession({ ...config, gameId: 'expedicao', count: 3, startActivityId: '2MA03' });
  assert.deepEqual(state.questionIds, ['2MA03', '2MA04', '2MA05']); assert.equal(state.config.start, 2);
  assert.throws(() => createSession({ ...config, gameId: 'expedicao', startActivityId: '5MA01' }));
});
test('segunda chance preserva dica e oferece uma estrela, sem aceitar alternativa repetida', () => {
  const state = createSession(config), q = state.questions[0], wrong = Object.keys(q.opcoes).find(k => k !== q.respostaCorreta);
  const first = quizAnswer(state, q.id, wrong); assert.equal(first.closed, false); assert.equal(first.errors, 1);
  state.wrongAnswers[q.id] = [wrong];
  assert.equal(sessionView('teste', state).current.hint, q.dicaMelhoria);
  assert.throws(() => quizAnswer(state, q.id, wrong));
  const next = quizAnswer(state, q.id, q.respostaCorreta); assert.equal(next.closed, true); assert.equal(next.stars, 1);
  const otherWrong = Object.keys(q.opcoes).find(k => k !== wrong && k !== q.respostaCorreta);
  assert.equal(quizAnswer(state, q.id, otherWrong).closed, true);
});
test('memória exige duas cartas válidas e não revela a associação', () => {
  const state = createSession({ ...config, gameId: 'memoria-conceitos' }), first = state.cards[0];
  const partner = state.cards.find(c => c.pair === first.pair && c.id !== first.id), other = state.cards.find(c => c.pair !== first.pair);
  assert.ok(sessionView('teste', state).cards.every(c => !Object.hasOwn(c, 'pair')));
  assert.throws(() => memoryPair(state, first.id, first.id)); assert.throws(() => memoryPair(state, first.id, 'forjada'));
  assert.equal(memoryPair(state, first.id, other.id).matched, false); assert.equal(memoryPair(state, first.id, partner.id).activity.id, first.pair);
  assert.throws(() => quizAnswer(state, first.pair, 'A'));
});
test('trilhas refletem conceitos únicos dominados e anos sem conteúdo', () => {
  const tracks = buildTracks(2, new Set(['2MA01', '2MA02']));
  assert.equal(tracks.find(t => t.subject === 'Matemática').completed, 2); assert.equal(tracks.find(t => t.subject === 'Matemática').steps.length, 5);
  assert.deepEqual(buildTracks(9, new Set()), []);
});
