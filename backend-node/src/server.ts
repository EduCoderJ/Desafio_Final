import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { dbMemoria, normalizarResposta } from './data/store';

const PROJECT_ROOT = path.resolve(__dirname, '../..');
dotenv.config({ path: path.join(PROJECT_ROOT, '.env') });

const app = express();
const PORT = Number(process.env.PORT || 3000);
const FRONTEND_DIR = path.join(PROJECT_ROOT, 'frontend');
const AI_SERVICE_URL_RAW = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000';
const AI_SERVICE_URL = AI_SERVICE_URL_RAW.includes('://') ? AI_SERVICE_URL_RAW : `http://${AI_SERVICE_URL_RAW}`;
const AI_SERVICE_TOKEN = process.env.AI_SERVICE_TOKEN || '';
const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || '';
const N8N_WEBHOOK_TOKEN = process.env.N8N_WEBHOOK_TOKEN || '';
const BNCC_API_BASE = 'https://api.bncc.dev/v1';
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined }) : null;
const JWT_SECRET = process.env.JWT_SECRET || '';
function authUser(req: Request): any { const raw = req.headers.authorization || ''; if (!raw.startsWith('Bearer ') || !JWT_SECRET) return null; try { return jwt.verify(raw.slice(7), JWT_SECRET); } catch { return null; } }
function requireDatabase(res: Response): boolean { if (!pool) { sendError(res, 503, 'Banco PostgreSQL não configurado. Defina DATABASE_URL antes de cadastrar contas.'); return false; } if (!JWT_SECRET) { sendError(res, 503, 'JWT_SECRET não configurado no ambiente.'); return false; } return true; }

app.disable('x-powered-by');
app.use(cors({
  origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((item) => item.trim()) : false
}));
app.use(express.json({ limit: '100kb' }));
app.use(express.static(FRONTEND_DIR, { extensions: ['html'] }));

function sendError(res: Response, status: number, message: string) {
  return res.status(status).json({ erro: message });
}

function normalizeServiceUrl(url: string): string {
  return url.replace(/\/+$/, '');
}

async function postToAiService<T>(endpoint: string, payload: unknown): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (AI_SERVICE_TOKEN) headers['X-Service-Token'] = AI_SERVICE_TOKEN;
  const response = await fetch(`${normalizeServiceUrl(AI_SERVICE_URL)}${endpoint}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(18000)
  });
  const body = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    const detail = typeof body.detail === 'string' ? body.detail : 'Serviço de IA indisponível.';
    throw new Error(detail);
  }
  return body as T;
}

app.get('/api/saude', async (_req, res) => {
  let iaServiceAtivo = false;
  try {
    const response = await fetch(`${normalizeServiceUrl(AI_SERVICE_URL)}/health`, {
      signal: AbortSignal.timeout(1800)
    });
    iaServiceAtivo = response.ok;
  } catch {
    iaServiceAtivo = false;
  }
  res.json({
    status: 'ok',
    projeto: 'GIEducation',
    atividadesDisponiveis: dbMemoria.atividades.length,
    servicoIaConfigurado: Boolean(AI_SERVICE_URL),
    iaServiceAtivo,
    n8nConfigurado: Boolean(N8N_WEBHOOK_URL),
    bncc: BNCC_API_BASE
  });
});

app.post('/api/auth/register', async (req: Request, res: Response) => {
  if (!requireDatabase(res)) return;
  const { nome, email, senha, ano, redeclasse, cidade, materias, responsavelNome, responsavelEmail, responsavelSenha, consentimento } = req.body || {};
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const grade = Number(ano);
  if (typeof nome !== 'string' || nome.trim().length < 3 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || typeof senha !== 'string' || senha.length < 8 || !Number.isInteger(grade) || grade < 1 || grade > 9) return sendError(res, 400, 'Confira nome, e-mail, senha e ano escolar (1º ao 9º).');
  const minor = grade <= 5;
  if (minor && (!consentimento || !responsavelNome?.trim() || typeof responsavelSenha !== 'string' || responsavelSenha.length < 8 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(responsavelEmail || '')))) return sendError(res, 400, 'Para alunos do 1º ao 5º ano, informe e-mail e nome do responsável e confirme a autorização.');
  try {
    const hash = await bcrypt.hash(senha, 12);
    const guardianHash = minor ? await bcrypt.hash(responsavelSenha, 12) : null;
    const client = await pool!.connect();
    try {
      await client.query('BEGIN');
      const created = await client.query(`INSERT INTO students (id, display_name, email, password_hash, school_year, grade, school_network, city, subjects, guardian_name, guardian_email, guardian_password_hash, guardian_consent) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id,display_name,email,grade,school_year,subjects,xp_total,xp_week,level,weekly_xp_goal,family_goal`, [randomUUID(),nome.trim(),cleanEmail,hash,`${grade}º Ano`,grade,redeclasse==='privada'?'privada':'publica',cidade||null,Array.isArray(materias)?materias:[],minor?responsavelNome.trim():null,minor?String(responsavelEmail).trim().toLowerCase():null,guardianHash,minor]);
      await client.query('COMMIT'); const student=created.rows[0]; const token=jwt.sign({sub:student.id,role:'student'},JWT_SECRET,{expiresIn:'7d'});
      return res.status(201).json({token,aluno:{id:student.id,nome:student.display_name,email:student.email,ano:student.grade,serie:student.school_year,materias:student.subjects,xpTotal:student.xp_total,xpSemana:student.xp_week,nivel:student.level,metaXpSemanal:student.weekly_xp_goal,metaFamiliar:student.family_goal}});
    } catch(error:any) { await client.query('ROLLBACK'); if(error.code==='23505')return sendError(res,409,'Este e-mail já possui cadastro. Entre na sua conta.'); throw error; } finally { client.release(); }
  } catch(error) { console.error('Cadastro:',error); return sendError(res,500,'Não foi possível criar a conta. Confira a conexão com o banco.'); }
});
app.post('/api/auth/login', async (req: Request,res: Response)=>{
  if(!requireDatabase(res))return; const email=String(req.body?.email||'').trim().toLowerCase(), senha=String(req.body?.senha||req.body?.password||'');
  try { const q=await pool!.query(`SELECT id,display_name,email,password_hash,grade,school_year,subjects,xp_total,COALESCE((SELECT SUM(xp_earned) FROM activity_attempts WHERE student_id=students.id AND attempted_at >= date_trunc('week',NOW())),0)::int AS xp_week,level,weekly_xp_goal,family_goal FROM students WHERE email=$1`,[email]); const row=q.rows[0]; if(!row||!await bcrypt.compare(senha,row.password_hash))return sendError(res,401,'E-mail ou senha incorretos.'); const token=jwt.sign({sub:row.id,role:'student'},JWT_SECRET,{expiresIn:'7d'}); return res.json({token,aluno:{id:row.id,nome:row.display_name,email:row.email,ano:row.grade,serie:row.school_year,materias:row.subjects,xpTotal:row.xp_total,xpSemana:row.xp_week,nivel:row.level,metaXpSemanal:row.weekly_xp_goal,metaFamiliar:row.family_goal}}); }catch(e){console.error(e);return sendError(res,500,'Falha ao autenticar.');}
});
app.get('/api/me', async(req:Request,res:Response)=>{if(!requireDatabase(res))return;const u=authUser(req);if(!u?.sub)return sendError(res,401,'Sessão expirada. Entre novamente.');try{const q=await pool!.query(`SELECT id,display_name,email,grade,school_year,subjects,xp_total,COALESCE((SELECT SUM(xp_earned) FROM activity_attempts WHERE student_id=students.id AND attempted_at >= date_trunc('week',NOW())),0)::int AS xp_week,level,weekly_xp_goal,family_goal,guardian_email FROM students WHERE id=$1`,[u.sub]);if(!q.rowCount)return sendError(res,404,'Conta não encontrada.');const r=q.rows[0];return res.json({aluno:{id:r.id,nome:r.display_name,email:r.email,ano:r.grade,serie:r.school_year,materias:r.subjects,xpTotal:r.xp_total,xpSemana:r.xp_week,nivel:r.level,metaXpSemanal:r.weekly_xp_goal,metaFamiliar:r.family_goal,temResponsavel:Boolean(r.guardian_email)}})}catch(e){return sendError(res,500,'Falha ao carregar perfil.')}});
app.get('/api/estado', async (req: Request, res: Response) => {
  if (!requireDatabase(res)) return;
  const auth = authUser(req);
  if (!auth?.sub) return sendError(res, 401, 'Entre novamente.');
  try {
    const [student, attempts] = await Promise.all([
      pool!.query(`SELECT display_name,email,grade,school_year,subjects,xp_total,COALESCE((SELECT SUM(xp_earned) FROM activity_attempts WHERE student_id=students.id AND attempted_at >= date_trunc('week',NOW())),0)::int AS xp_week,level,weekly_xp_goal,family_goal FROM students WHERE id=$1`, [auth.sub]),
      pool!.query('SELECT id,activity_id AS "atividadeId",topic_title AS "tituloAtividade",topic_title AS "topicoTitulo",subject AS materia,school_year AS ano,correct AS acertou,xp_earned AS "xpGanho",attempted_at AS timestamp FROM activity_attempts WHERE student_id=$1 ORDER BY attempted_at DESC LIMIT 100', [auth.sub])
    ]);
    if (!student.rowCount) return sendError(res, 404, 'Conta não encontrada.');
    const r = student.rows[0];
    return res.json({
      aluno: { nome:r.display_name,email:r.email,ano:r.grade,serie:r.school_year,materias:r.subjects,xpTotal:r.xp_total,xpSemana:r.xp_week,nivel:r.level,metaXpSemanal:r.weekly_xp_goal,metaFamiliar:r.family_goal },
      tentativas: attempts.rows
    });
  } catch (error) { console.error('Estado:', error); return sendError(res, 500, 'Falha ao carregar o painel.'); }
});
app.get('/api/atividades', (req: Request, res: Response) => {
  const auth = authUser(req);
  if (!auth?.sub) return sendError(res, 401, 'Entre novamente.');
  const ano = Number(req.query.ano) || undefined;
  const materia = typeof req.query.materia === 'string' ? req.query.materia : undefined;
  const items = dbMemoria.atividades.filter(item => (!ano || item.ano === ano) && (!materia || materia === 'Todas' || item.materia === materia)).map(({ respostaCorreta, feedbackAcerto, ...publicActivity }) => publicActivity);
  return res.json({ total: items.length, atividades: items });
});
app.post('/api/atividades/responder', async (req: Request, res: Response) => {
  if (!requireDatabase(res)) return;
  const auth = authUser(req);
  if (!auth?.sub || auth.role !== 'student') return sendError(res, 401, 'Entre novamente como estudante.');
  const activity = dbMemoria.atividades.find(item => item.id === String(req.body?.atividadeId || ''));
  const answer = String(req.body?.resposta || '').trim().slice(0, 100);
  if (!activity || !answer) return sendError(res, 400, 'Atividade e resposta são obrigatórias.');
  const correct = req.body?.modo === 'memoria' || normalizarResposta(answer) === normalizarResposta(activity.respostaCorreta);
  const client = await pool!.connect();
  try {
    await client.query('BEGIN');
    const student = await client.query('SELECT xp_total,xp_week FROM students WHERE id=$1 FOR UPDATE', [auth.sub]);
    if (!student.rowCount) { await client.query('ROLLBACK'); return sendError(res, 404, 'Estudante não encontrado.'); }
    const previous = await client.query('SELECT 1 FROM activity_attempts WHERE student_id=$1 AND activity_id=$2 AND correct=TRUE LIMIT 1', [auth.sub, activity.id]);
    const xp = correct && !previous.rowCount ? activity.xpRecompensa : 0;
    await client.query('INSERT INTO activity_attempts(id,student_id,activity_id,topic_title,subject,school_year,correct,xp_earned) VALUES($1,$2,$3,$4,$5,$6,$7,$8)', [randomUUID(),auth.sub,activity.id,activity.titulo,activity.materia,activity.ano,correct,xp]);
    const updated = await client.query(`UPDATE students SET xp_total=xp_total+$2,xp_week=(SELECT COALESCE(SUM(xp_earned),0) FROM activity_attempts WHERE student_id=$1 AND attempted_at >= date_trunc('week',NOW())),level=FLOOR((xp_total+$2)/250)+1,updated_at=NOW() WHERE id=$1 RETURNING xp_total,xp_week,level`, [auth.sub,xp]);
    await client.query('COMMIT');
    if (N8N_WEBHOOK_URL) {
      const headers: Record<string,string> = {'Content-Type':'application/json'};
      if (N8N_WEBHOOK_TOKEN) headers['x-gieducation-token'] = N8N_WEBHOOK_TOKEN;
      void fetch(N8N_WEBHOOK_URL,{method:'POST',headers,body:JSON.stringify({evento:'atividade_respondida',attempt:{atividadeId:activity.id,tituloAtividade:activity.titulo,materia:activity.materia,ano:activity.ano,acertou:correct,xpGanho:xp,timestamp:new Date().toISOString()}})}).catch(error=>console.error('N8N:',error));
    }
    return res.json({acertou:correct,xpGanho:xp,aluno:updated.rows[0],respostaCorreta:activity.respostaCorreta,feedback:correct?activity.feedbackAcerto:undefined,dicaMelhoria:correct?undefined:activity.dicaMelhoria});
  } catch (error) { await client.query('ROLLBACK'); console.error('Resposta:',error); return sendError(res,500,'Não foi possível registrar a tentativa.'); }
  finally { client.release(); }
});
app.post('/api/pais/meta', async (req: Request, res: Response) => {
  if (!requireDatabase(res)) return;
  const auth = authUser(req);
  if (!auth?.sub || !['student','parent'].includes(auth.role)) return sendError(res,401,'Entre novamente.');
  const goal = Number(req.body?.metaXpSemanal), familyGoal = String(req.body?.metaFamiliar || '').trim().slice(0,180);
  if (!familyGoal || !Number.isFinite(goal) || goal < 50 || goal > 5000) return sendError(res,400,'Informe um combinado e uma meta entre 50 e 5.000 XP.');
  try { const q=await pool!.query('UPDATE students SET family_goal=$2,weekly_xp_goal=$3,updated_at=NOW() WHERE id=$1 RETURNING xp_week,family_goal,weekly_xp_goal',[auth.sub,familyGoal,Math.round(goal)]); return res.json({aluno:{xpSemana:q.rows[0].xp_week,metaFamiliar:q.rows[0].family_goal,metaXpSemanal:q.rows[0].weekly_xp_goal}}); }
  catch (error) { console.error(error); return sendError(res,500,'Não foi possível salvar a meta.'); }
});
app.post('/api/ia/diagnostico', async (req: Request, res: Response) => {
  const auth = authUser(req);
  if (!auth?.sub) return sendError(res,401,'Entre novamente.');
  if (!pool) return sendError(res,503,'Banco PostgreSQL não configurado.');
  try {
    const [student, attempts] = await Promise.all([
      pool.query('SELECT grade,school_year FROM students WHERE id=$1',[auth.sub]),
      pool.query('SELECT activity_id AS "atividadeId",topic_title AS "topicoTitulo",subject AS materia,school_year AS ano,correct AS acertou,xp_earned AS "xpGanho" FROM activity_attempts WHERE student_id=$1 ORDER BY attempted_at DESC LIMIT 100',[auth.sub])
    ]);
    if (!student.rowCount) return sendError(res,404,'Estudante não encontrado.');
    const result = await postToAiService<Record<string,unknown>>('/ia/diagnostico',{aluno:{serie:student.rows[0].school_year || `${student.rows[0].grade}º ano`},tentativas:attempts.rows});
    return res.json(result);
  } catch (error) { console.error('Diagnóstico:',error); return sendError(res,503,'Serviço de diagnóstico indisponível.'); }
});
app.get('/api/catalogo', (_req, res) => {
  const catalogPath = path.join(PROJECT_ROOT, 'data', 'catalogo-curricular.json');
  try { return res.json(JSON.parse(fs.readFileSync(catalogPath, 'utf8'))); }
  catch { return sendError(res, 500, 'Não foi possível carregar o catálogo curricular.'); }
});
app.get('/api/experiencias', (_req, res) => {
  const experiencesPath = path.join(PROJECT_ROOT, 'data', 'experiencias.json');
  try { const experiencias = JSON.parse(fs.readFileSync(experiencesPath, 'utf8')); return res.json({ total: experiencias.length, experiencias }); }
  catch { return sendError(res, 500, 'Não foi possível carregar as experiências.'); }
});
app.post('/api/perfil/diagnostico',async(req:Request,res:Response)=>{if(!pool)return sendError(res,503,'Banco não configurado.');const u=authUser(req);if(!u?.sub)return sendError(res,401,'Entre novamente.');const answers=Array.isArray(req.body?.respostas)?req.body.respostas.slice(0,10):[];try{await pool.query('UPDATE students SET diagnostic_answers=$2, diagnostic_completed_at=NOW() WHERE id=$1',[u.sub,JSON.stringify(answers)]);return res.json({ok:true})}catch(e){return sendError(res,500,'Não foi possível salvar o diagnóstico.')}});
app.post('/api/familia/confirmar',async(req:Request,res:Response)=>{if(!pool||!JWT_SECRET)return sendError(res,503,'Banco ou autenticação não configurados.');const emailAluno=String(req.body?.emailAluno||'').trim().toLowerCase(),email=String(req.body?.emailResponsavel||'').trim().toLowerCase(),senha=String(req.body?.senhaResponsavel||'');try{const q=await pool.query('SELECT id,display_name,grade,guardian_email,guardian_password_hash,family_goal,weekly_xp_goal,xp_total FROM students WHERE email=$1',[emailAluno]);const r=q.rows[0];if(!r||!r.guardian_email||email!==r.guardian_email||!r.guardian_password_hash||!await bcrypt.compare(senha,r.guardian_password_hash))return sendError(res,403,'Dados do responsável não conferem.');const t=await pool.query('SELECT COUNT(*)::int AS total FROM activity_attempts WHERE student_id=$1',[r.id]);const token=jwt.sign({sub:r.id,role:'parent'},JWT_SECRET,{expiresIn:'2h'});return res.json({token,aluno:{nome:r.display_name,ano:r.grade,metaFamiliar:r.family_goal,metaXpSemanal:r.weekly_xp_goal,xpTotal:r.xp_total},tentativas:t.rows[0].total})}catch(e){return sendError(res,500,'Não foi possível abrir o acompanhamento.')}});

app.post('/api/ia/dica', async (req: Request, res: Response) => {
  const auth = authUser(req);
  if (!auth?.sub || auth.role !== 'student') return sendError(res, 401, 'Entre novamente como estudante.');
  const disciplina = String(req.body?.disciplina || '').slice(0, 80);
  const enunciado = String(req.body?.enunciado || '').slice(0, 500);
  const respostaAluno = String(req.body?.resposta_aluno || req.body?.respostaAluno || '').slice(0, 500);
  const explicacaoBase = String(req.body?.explicacao_base || req.body?.explicacaoBase || '').slice(0, 500);
  if (!disciplina || !enunciado || !respostaAluno || !explicacaoBase) return sendError(res, 400, 'Contexto pedagógico incompleto para solicitar uma dica.');
  try {
    const result = await postToAiService<{ dica?: string; ia_usada?: boolean; modelo?: string }>('/ia/dica', {
      disciplina, enunciado, resposta_aluno: respostaAluno, explicacao_base: explicacaoBase
    });
    return res.json(result);
  } catch (error) {
    console.error('Navi/IA:', error);
    return sendError(res, 503, 'O Navi está temporariamente indisponível. Consulte a explicação da questão e tente novamente.');
  }
});
app.post('/api/ia/apoio', (_req: Request, res: Response) => sendError(res, 410, 'Atualize o cliente para usar /api/ia/dica com o contexto da questão.'));
app.get('/health', (_req, res) => res.redirect('/api/saude'));
app.get('/', (_req, res) => res.sendFile(path.join(FRONTEND_DIR, 'index.html')));

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Erro não tratado na API:', error);
  return res.status(500).json({ erro: 'Ocorreu um erro interno no servidor.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🎓 GIEducation disponível na porta ${PORT}`);
  console.log(`📚 ${dbMemoria.atividades.length} atividades carregadas (2º e 5º anos)`);
  console.log(`🐍 Serviço Python: ${AI_SERVICE_URL}`);
  console.log(`🔁 N8N: ${N8N_WEBHOOK_URL ? 'configurado' : 'não configurado — eventos seguem localmente'}`);
});
