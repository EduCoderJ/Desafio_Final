import { Express, Request, Response, NextFunction } from 'express';
import { Pool, PoolClient } from 'pg';
import { randomUUID, createHash } from 'node:crypto';
import { Atividade } from './data/store';
import { Answer, Correction, Session, buildTracks, createSession, fail, isUuid, memoryPair, quizAnswer, sessionView } from './learning';

type Principal = { sub: string; role: string };
export function installLearning(app: Express, pool: Pool | null, authenticate: (req: Request) => Principal | null) {
  const route = (handler: (req: Request, res: Response, user: Principal) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => {
    const user = authenticate(req);
    if (!user || user.role !== 'student') return res.status(401).json({ erro: 'Entre novamente como estudante.' });
    if (!pool) return res.status(503).json({ erro: 'Banco PostgreSQL não configurado.' });
    Promise.resolve(handler(req, res, user)).catch(next);
  };
  const load = async (client: PoolClient, id: string, studentId: string): Promise<Session> => {
    if (!isUuid(id)) fail(404, 'Sessão não encontrada.');
    const q = await client.query('SELECT state,expires_at FROM learning_sessions WHERE id=$1 AND student_id=$2 FOR UPDATE', [id, studentId]);
    if (!q.rowCount) fail(404, 'Sessão não encontrada.');
    if (new Date(q.rows[0].expires_at).getTime() < Date.now()) fail(410, 'Esta sessão expirou. Prepare um novo desafio.');
    return q.rows[0].state;
  };
  const save = async (client: PoolClient, id: string, state: Session) => {
    await client.query('UPDATE learning_sessions SET state=$2,updated_at=NOW(),completed_at=CASE WHEN $3 THEN COALESCE(completed_at,NOW()) ELSE NULL END WHERE id=$1', [id, JSON.stringify(state), state.attempts.length === state.questionIds.length]);
  };
  const transaction = async <T>(action: (client: PoolClient) => Promise<T>): Promise<T> => {
    const client = await pool!.connect();
    try { await client.query('BEGIN'); const value = await action(client); await client.query('COMMIT'); return value; }
    catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
  };
  const receipt = (state: Session, requestId: string, fingerprint: string) => {
    if (!isUuid(requestId)) fail(400, 'Identificador da tentativa inválido. Recarregue a página.');
    const previous = state.receipts[requestId];
    if (previous && previous.fingerprint !== fingerprint) fail(409, 'Esta tentativa já foi usada para outra resposta.');
    if (!previous && Object.keys(state.receipts).length >= 2000) fail(429, 'O limite desta sessão foi atingido. Inicie uma nova partida.');
    return previous?.result;
  };
  const record = async (client: PoolClient, studentId: string, sessionId: string, requestId: string, state: Session, activity: Atividade, correct: boolean, answer: string, errors: number, stars: number, closed: boolean): Promise<Answer> => {
    const student = await client.query('SELECT id FROM students WHERE id=$1 FOR UPDATE', [studentId]);
    if (!student.rowCount) fail(404, 'Estudante não encontrado.');
    const prior = await client.query('SELECT 1 FROM student_mastery WHERE student_id=$1 AND activity_id=$2', [studentId, activity.id]);
    const xp = correct && !prior.rowCount ? activity.xpRecompensa : 0;
    if (correct) await client.query('INSERT INTO student_mastery(student_id,activity_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [studentId, activity.id]);
    const hash = createHash('sha256').update(JSON.stringify(activity)).digest('hex');
    await client.query(`INSERT INTO activity_attempts(id,student_id,activity_id,topic_title,subject,school_year,correct,xp_earned,session_id,request_id,content_hash) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`, [randomUUID(), studentId, activity.id, activity.titulo, activity.materia, activity.ano, correct, xp, sessionId, requestId, hash]);
    await client.query(`UPDATE students SET xp_total=xp_total+$2,level=FLOOR((xp_total+$2)/250)+1,updated_at=NOW() WHERE id=$1`, [studentId, xp]);
    const result: Answer = { activityId: activity.id, title: activity.titulo, subject: activity.materia, grade: activity.ano, correct, xp,
      feedback: activity.feedbackAcerto, hint: activity.dicaMelhoria, answer, respostaCorreta: activity.respostaCorreta, stars, errors };
    if (closed) state.attempts.push(result);
    else state.wrongAnswers[activity.id] = [...(state.wrongAnswers[activity.id] || []), answer];
    return result;
  };
  const notify = (attempt: Answer, requestId: string) => {
    if (!process.env.N8N_WEBHOOK_URL) return;
    void fetch(process.env.N8N_WEBHOOK_URL, { method: 'POST', signal: AbortSignal.timeout(5000),
      headers: { 'Content-Type': 'application/json', 'x-gieducation-token': process.env.N8N_WEBHOOK_TOKEN || '' },
      body: JSON.stringify({ evento: 'atividade_respondida', eventoId: requestId, attempt: { atividadeId: attempt.activityId, tituloAtividade: attempt.title, materia: attempt.subject, ano: attempt.grade, acertou: attempt.correct, xpGanho: attempt.xp, timestamp: new Date().toISOString() } })
    }).catch(() => console.warn('Evento pedagógico não entregue ao n8n.'));
  };
  app.get('/api/trilhas', route(async (req, res, user) => {
    const profile = await pool!.query('SELECT grade FROM students WHERE id=$1', [user.sub]);
    if (!profile.rowCount) fail(404, 'Estudante não encontrado.');
    const grade = Number(req.query.ano || profile.rows[0].grade);
    if (!Number.isInteger(grade) || grade < 1 || grade > 9) fail(400, 'Ano inválido.');
    const attempts = await pool!.query('SELECT activity_id FROM student_mastery WHERE student_id=$1', [user.sub]);
    return res.json({ ano: grade, trilhas: buildTracks(grade, new Set(attempts.rows.map(r => r.activity_id))) });
  }));
  app.post('/api/sessoes', route(async (req, res, user) => {
    const state = createSession(req.body || {}), id = randomUUID();
    await pool!.query('INSERT INTO learning_sessions(id,student_id,state) VALUES($1,$2,$3)', [id, user.sub, JSON.stringify(state)]);
    return res.status(201).json(sessionView(id, state));
  }));
  app.get('/api/sessoes/ativa', route(async (_req, res, user) => {
    const q = await pool!.query('SELECT id,state FROM learning_sessions WHERE student_id=$1 AND completed_at IS NULL AND expires_at>NOW() ORDER BY updated_at DESC LIMIT 1', [user.sub]);
    return res.json({ sessao: q.rowCount ? sessionView(q.rows[0].id, q.rows[0].state) : null });
  }));
  app.get('/api/sessoes/:id', route(async (req, res, user) => {
    const result = await transaction(async client => sessionView(String(req.params.id), await load(client, String(req.params.id), user.sub)));
    return res.json(result);
  }));
  app.post('/api/sessoes/:id/responder', route(async (req, res, user) => {
    const id = String(req.params.id), requestId = String(req.body?.requestId || '');
    const result = await transaction(async client => {
      const state = await load(client, id, user.sub), answer = String(req.body?.resposta || '').trim().toUpperCase(), activityId = String(req.body?.atividadeId || '');
      const fingerprint = JSON.stringify([activityId, answer]), previous = receipt(state, requestId, fingerprint);
      if (previous) return { ...previous as Correction, replay: true, session: sessionView(id, state), event: null };
      const check = quizAnswer(state, activityId, answer);
      const attempt = await record(client, user.sub, id, requestId, state, check.activity, check.correct, answer, check.errors, check.stars, check.closed);
      const correction: Correction = { acertou: check.correct, encerrada: check.closed, tentativasRestantes: check.closed ? 0 : 1, xpGanho: attempt.xp, stars: check.stars,
        ...(!check.correct ? { dicaMelhoria: attempt.hint } : {}), ...(check.closed ? { respostaCorreta: attempt.respostaCorreta, feedback: attempt.feedback } : {}) };
      state.receipts[requestId] = { fingerprint, result: correction }; await save(client, id, state);
      return { ...correction, replay: false, session: sessionView(id, state), event: attempt };
    });
    if (result.event) notify(result.event, requestId);
    const { event, ...response } = result; return res.json(response);
  }));
  app.post('/api/sessoes/:id/pares', route(async (req, res, user) => {
    const id = String(req.params.id), requestId = String(req.body?.requestId || '');
    const result = await transaction(async client => {
      const state = await load(client, id, user.sub), first = String(req.body?.primeira || ''), second = String(req.body?.segunda || '');
      const fingerprint = JSON.stringify([first, second].sort()), previous = receipt(state, requestId, fingerprint);
      if (previous) return { ...previous as { matched: boolean; attempt: Answer | null }, replay: true, session: sessionView(id, state) };
      const pair = memoryPair(state, first, second);
      const attempt = pair.previous || (pair.activity ? await record(client, user.sub, id, requestId, state, pair.activity, true, '', 0, 1, true) : null);
      if (!pair.matched) state.memoryErrors++;
      const answer = { matched: pair.matched, attempt }; state.receipts[requestId] = { fingerprint, result: answer }; await save(client, id, state);
      return { ...answer, replay: Boolean(pair.previous), session: sessionView(id, state) };
    });
    if (result.attempt && !result.replay) notify(result.attempt, requestId);
    return res.json(result);
  }));
}
