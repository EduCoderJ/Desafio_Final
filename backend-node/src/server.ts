import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'node:path';
import { Pool } from 'pg';
import bcrypt from 'bcryptjs';
import { atividades, PROJECT_ROOT, publicActivity } from './data/store';
import { HttpError, curriculum, experiences, fail, selectActivities } from './learning';
import { installLearning } from './sessions';
import { authUser, installSecurity, setSession } from './security';
import { installAccounts, profile, profileColumns } from './accounts';

dotenv.config({ path: path.join(PROJECT_ROOT, '.env') });
export const app = express();
export const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000, ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: true } : undefined }) : null;
const secret = process.env.JWT_SECRET || '';
const rawAiUrl = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000';
const aiUrl = (rawAiUrl.includes('://') ? rawAiUrl : `http://${rawAiUrl}`).replace(/\/+$/, '');
if (process.env.REQUIRE_EMAIL_VERIFICATION === 'true' && (!process.env.MAIL_WEBHOOK_URL || !process.env.MAIL_WEBHOOK_TOKEN || !process.env.APP_URL)) throw new Error('Verificação obrigatória exige APP_URL e serviço de e-mail configurado.');
app.disable('x-powered-by');
installSecurity(app, pool, secret);
app.use(cors({ credentials: true, origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map(s => s.trim()) : false }));
app.use(express.json({ limit: '100kb' }));
installAccounts(app, pool, secret);
installLearning(app, pool, authUser);
const route = (fn: (req: Request, res: Response) => Promise<unknown>, role: 'student' | 'parent' = 'student') =>
  (req: Request, res: Response, next: NextFunction) => {
    const user = authUser(req);
    if (!user || user.role !== role) return res.status(401).json({ erro: role === 'student' ? 'Entre novamente como estudante.' : 'Entre como responsável para continuar.' });
    if (!pool) return res.status(503).json({ erro: 'Banco PostgreSQL não configurado.' });
    Promise.resolve(fn(req, res)).catch(next);
  };
const studentProfile = async (id: string) => {
  const q = await pool!.query(`SELECT ${profileColumns} FROM students WHERE id=$1`, [id]);
  if (!q.rowCount) fail(404, 'Conta não encontrada.');
  return q.rows[0];
};
async function postAi(endpoint: string, payload: unknown) {
  const response = await fetch(`${aiUrl}${endpoint}`, { method: 'POST', signal: AbortSignal.timeout(18000),
    headers: { 'Content-Type': 'application/json', 'X-Service-Token': process.env.AI_SERVICE_TOKEN || '' }, body: JSON.stringify(payload) });
  if (!response.ok) throw new Error('Serviço IA indisponível.');
  return await response.json() as Record<string, unknown>;
}
app.get('/api/saude', async (_req, res) => {
  let bancoAtivo = false, iaServiceAtivo = false;
  await Promise.all([
    pool?.query('SELECT s.auth_version,l.state,m.activity_id FROM students s LEFT JOIN learning_sessions l ON l.student_id=s.id LEFT JOIN student_mastery m ON m.student_id=s.id LIMIT 0').then(() => { bancoAtivo = true; }).catch(() => undefined),
    fetch(`${aiUrl}/health`, { signal: AbortSignal.timeout(1800) }).then(r => { iaServiceAtivo = r.ok; }).catch(() => undefined)
  ]);
  return res.status(bancoAtivo ? 200 : 503).json({ status: bancoAtivo ? 'ok' : 'degradado', projeto: 'GIEducation', bancoAtivo,
    atividadesDisponiveis: atividades.length, iaServiceAtivo, n8nConfigurado: Boolean(process.env.N8N_WEBHOOK_URL), emailConfigurado: Boolean(process.env.MAIL_WEBHOOK_URL) });
});
app.get('/api/me', route(async (req, res) => res.json({ aluno: profile(await studentProfile(authUser(req)!.sub)) })));
app.get('/api/estado', route(async (req, res) => {
  const id = authUser(req)!.sub;
  const [student, attempts, totals] = await Promise.all([
    studentProfile(id),
    pool!.query(`SELECT id,activity_id AS "atividadeId",topic_title AS "tituloAtividade",topic_title AS "topicoTitulo",subject AS materia,school_year AS ano,correct AS acertou,xp_earned AS "xpGanho",attempted_at AS timestamp FROM activity_attempts WHERE student_id=$1 ORDER BY attempted_at DESC LIMIT 100`, [id]),
    pool!.query(`SELECT COUNT(*)::int AS total,COUNT(*) FILTER(WHERE correct)::int AS correct,ARRAY_AGG(DISTINCT activity_id) AS played FROM activity_attempts WHERE student_id=$1`, [id])
  ]);
  const mastery = await pool!.query('SELECT activity_id FROM student_mastery WHERE student_id=$1', [id]);
  const mastered = new Set(mastery.rows.map(r => r.activity_id)), available = selectActivities(student.grade);
  const completed = available.filter(a => mastered.has(a.id)).length;
  const achievements = [
    { id: 'primeiro-passo', title: 'Primeiro passo', description: 'Registre sua primeira tentativa.', earned: totals.rows[0].total > 0 },
    { id: 'cinco-conceitos', title: 'Cinco descobertas', description: 'Acerte cinco questões diferentes.', earned: mastered.size >= 5 },
    { id: 'meta-semanal', title: 'Constância', description: 'Alcance sua meta de XP nesta semana.', earned: Number(student.xp_week) >= student.weekly_xp_goal }
  ];
  return res.json({ aluno: profile(student), tentativas: attempts.rows, atividadesConcluidas: [...mastered], atividadesJogadas: totals.rows[0].played || [], resumo: { totalTentativas: totals.rows[0].total, acertos: totals.rows[0].correct,
    conteudosDisponiveis: available.length, conteudosConcluidos: completed, progresso: available.length ? Math.round(completed / available.length * 100) : 0 }, conquistas: achievements });
}));
app.get('/api/catalogo', (_req, res) => res.json({ ...curriculum, cobertura: Array.from({ length: 9 }, (_, i) => ({ ano: i + 1,
  disciplinas: [...new Set(atividades.filter(a => a.ano === i + 1).map(a => a.materia))].map(materia => ({ materia, total: selectActivities(i + 1, materia).length })) })) }));
app.get('/api/experiencias', (_req, res) => res.json({ total: experiences.length, experiencias: experiences }));
app.get('/api/atividades', route(async (req, res) => {
  const grade = req.query.ano === undefined ? null : Number(req.query.ano);
  if (grade !== null && (!Number.isInteger(grade) || grade < 1 || grade > 9)) fail(400, 'Ano escolar inválido.');
  const subject = typeof req.query.materia === 'string' ? req.query.materia : 'Todas';
  const items = atividades.filter(a => (grade === null || a.ano === grade) && (subject === 'Todas' || a.materia === subject));
  return res.json({ total: items.length, atividades: items.map(publicActivity) });
}));
// Clientes antigos não podem contornar a validação da sessão ou forjar o modo memória.
app.post('/api/atividades/responder', (_req, res) => res.status(410).json({ erro: 'Prepare uma sessão na Central de Atividades para responder.' }));
app.post(['/api/memoria/iniciar', '/api/memoria/par'], (_req, res) => res.status(410).json({ erro: 'Abra uma partida no mapa para usar a memória com sessão persistente.' }));
app.post('/api/pais/meta', route(async (req, res) => {
  const goal = Number(req.body?.metaXpSemanal), text = req.body?.metaFamiliar;
  if (!Number.isInteger(goal) || goal < 50 || goal > 5000 || typeof text !== 'string' || !text.trim() || text.length > 180) fail(400, 'Informe um combinado de até 180 caracteres e uma meta inteira entre 50 e 5.000 XP.');
  await pool!.query('UPDATE students SET family_goal=$2,weekly_xp_goal=$3,updated_at=NOW() WHERE id=$1', [authUser(req)!.sub, text.trim(), goal]);
  return res.json({ aluno: profile(await studentProfile(authUser(req)!.sub)) });
}, 'parent'));
app.post('/api/familia/confirmar', (req, res, next) => {
  if (!pool || !secret) return res.status(503).json({ erro: 'Banco ou autenticação não configurados.' });
  (async () => {
    const b = req.body || {};
    if (typeof b.senhaResponsavel !== 'string' || Buffer.byteLength(b.senhaResponsavel) > 72) fail(400, 'Confira os dados de acesso.');
    const q = await pool.query(`SELECT ${profileColumns},guardian_password_hash FROM students WHERE email=$1`, [String(b.emailAluno || '').trim().toLowerCase()]);
    const r = q.rows[0];
    if (!r?.guardian_password_hash || r.guardian_email !== String(b.emailResponsavel || '').trim().toLowerCase() || !await bcrypt.compare(b.senhaResponsavel, r.guardian_password_hash)) fail(403, 'Dados do responsável não conferem.');
    setSession(res, { sub: r.id, role: 'parent', ver: r.auth_version }, secret);
    const count = await pool.query('SELECT COUNT(*)::int AS total FROM activity_attempts WHERE student_id=$1', [r.id]);
    return res.json({ authenticated: true, aluno: profile(r), tentativas: count.rows[0].total });
  })().catch(next);
});
app.get('/api/familia/me', route(async (req, res) => {
  const r = await studentProfile(authUser(req)!.sub);
  const count = await pool!.query('SELECT COUNT(*)::int AS total FROM activity_attempts WHERE student_id=$1', [r.id]);
  return res.json({ aluno: profile(r), tentativas: count.rows[0].total });
}, 'parent'));
app.post('/api/ia/dica', route(async (req, res) => {
  const activity = atividades.find(a => a.id === req.body?.atividadeId);
  if (!activity) fail(400, 'Informe uma questão cadastrada para receber uma dica.');
  const answer = String(req.body?.resposta || '').slice(0, 1);
  const context = { disciplina: activity.materia, enunciado: activity.enunciado, resposta_aluno: answer && Object.hasOwn(activity.opcoes, answer) ? `Alternativa ${answer}` : 'Quero compreender o conceito', explicacao_base: activity.dicaMelhoria };
  try { return res.json(await postAi('/ia/dica', context)); }
  catch { return res.json({ dica: activity.dicaMelhoria, ia_usada: false, modelo: null }); }
}));
app.post('/api/ia/diagnostico', route(async (req, res) => {
  const r = await studentProfile(authUser(req)!.sub);
  const q = await pool!.query(`SELECT topic_title AS "topicoTitulo",subject AS materia,correct AS acertou FROM activity_attempts WHERE student_id=$1 ORDER BY attempted_at DESC LIMIT 100`, [r.id]);
  try { return res.json(await postAi('/ia/diagnostico', { aluno: { serie: r.school_year }, tentativas: q.rows })); }
  catch { fail(503, 'Serviço de diagnóstico indisponível. Seu progresso continua salvo.'); }
}));
app.post('/api/perfil/diagnostico', route(async (req, res) => {
  const answers = req.body?.respostas;
  if (!Array.isArray(answers) || answers.length > 10 || answers.some(a => typeof a !== 'string' || a.length > 200)) fail(400, 'Respostas de diagnóstico inválidas.');
  await pool!.query('UPDATE students SET diagnostic_answers=$2,diagnostic_completed_at=NOW() WHERE id=$1', [authUser(req)!.sub, JSON.stringify(answers)]);
  return res.json({ ok: true });
}));
app.use('/api', (_req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));
app.get('/health', (_req, res) => res.redirect('/api/saude'));
app.use(express.static(path.join(PROJECT_ROOT, 'frontend'), { extensions: ['html'] }));
app.use((error: any, _req: Request, res: Response, _next: NextFunction) => {
  const status = error instanceof HttpError ? error.status : error.type === 'entity.parse.failed' ? 400 : error.type === 'entity.too.large' ? 413 : 500;
  if (status === 500) console.error('Falha interna na API:', error.code || error.name || 'erro');
  return res.status(status).json({ erro: error instanceof HttpError ? error.message : status === 400 ? 'JSON inválido.' : status === 413 ? 'Solicitação muito grande.' : 'Não foi possível concluir a solicitação. Tente novamente.' });
});
if (require.main === module) {
  const server = app.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log(`GIEducation na porta ${process.env.PORT || 3000} — ${atividades.length} questões carregadas.`));
  const shutdown = () => server.close(() => { void pool?.end().finally(() => process.exit(0)); if (!pool) process.exit(0); });
  process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);
}
