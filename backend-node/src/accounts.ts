import { Express, Request, Response, NextFunction } from 'express';
import { Pool } from 'pg';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { authUser, clearSessions, setSession } from './security';
import { fail } from './learning';

const email = (value: unknown) => typeof value === 'string' ? value.trim().toLowerCase() : '';
const validEmail = (value: string) => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const validPassword = (value: unknown): value is string => typeof value === 'string' && value.length >= 8 && Buffer.byteLength(value) <= 72;
export const profile = (r: any) => ({ id: r.id, nome: r.display_name, email: r.email, ano: r.grade, serie: r.school_year,
  materias: r.subjects, xpTotal: r.xp_total, xpSemana: Number(r.xp_week || 0), nivel: r.level,
  metaXpSemanal: r.weekly_xp_goal, metaFamiliar: r.family_goal, temResponsavel: Boolean(r.guardian_email), emailVerificado: Boolean(r.email_verified_at) });
export const profileColumns = `id,display_name,email,grade,school_year,subjects,xp_total,
  COALESCE((SELECT SUM(xp_earned) FROM activity_attempts WHERE student_id=students.id AND attempted_at >= date_trunc('week',NOW())),0)::int AS xp_week,
  level,weekly_xp_goal,family_goal,guardian_email,email_verified_at,auth_version`;
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
export function installAccounts(app: Express, pool: Pool | null, secret: string) {
  const route = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => {
    if (!pool || !secret) return res.status(503).json({ erro: 'Configure PostgreSQL e JWT_SECRET para usar as contas.' });
    Promise.resolve(fn(req, res)).catch(next);
  };
  const audit = async (id: string | null, event: string) => { await pool!.query('INSERT INTO security_events(id,student_id,event) VALUES($1,$2,$3)', [randomUUID(), id, event]); };
  const deliver = async (student: any, purpose: 'verify' | 'reset') => {
    if (!process.env.MAIL_WEBHOOK_URL || !process.env.APP_URL || !process.env.MAIL_WEBHOOK_TOKEN) fail(503, 'O envio de e-mail ainda não foi configurado pela administração.');
    const token = randomBytes(32).toString('hex');
    await pool!.query('INSERT INTO account_tokens(token_hash,student_id,purpose,expires_at) VALUES($1,$2,$3,NOW()+$4::interval)', [digest(token), student.id, purpose, purpose === 'reset' ? '30 minutes' : '24 hours']);
    const link = `${process.env.APP_URL!.replace(/\/$/, '')}/conta.html#${new URLSearchParams({ acao: purpose, token })}`;
    try {
      const response = await fetch(process.env.MAIL_WEBHOOK_URL!, { method: 'POST', signal: AbortSignal.timeout(8000),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.MAIL_WEBHOOK_TOKEN}` },
        body: JSON.stringify({ to: student.email, subject: purpose === 'reset' ? 'Redefinir senha — GIEducation' : 'Confirme seu e-mail — GIEducation',
          text: `${purpose === 'reset' ? 'Para redefinir sua senha em até 30 minutos' : 'Para confirmar seu e-mail em até 24 horas'}, abra: ${link}\nSe você não solicitou esta ação, ignore esta mensagem.` }) });
      if (!response.ok) throw new Error('mail');
    } catch {
      await pool!.query('DELETE FROM account_tokens WHERE token_hash=$1', [digest(token)]);
      fail(503, 'O serviço de e-mail está temporariamente indisponível. Tente novamente mais tarde.');
    }
  };
  app.post('/api/auth/register', route(async (req, res) => {
    const b = req.body || {}, grade = Number(b.ano), cleanEmail = email(b.email);
    if (typeof b.nome !== 'string' || b.nome.trim().length < 3 || b.nome.trim().length > 100 || !validEmail(cleanEmail)
      || !validPassword(b.senha) || !Number.isInteger(grade) || grade < 1 || grade > 9) fail(400, 'Confira nome, e-mail, senha (8 caracteres ou mais, até 72 bytes) e ano escolar.');
    const guardian = grade <= 5 || Boolean(b.responsavelEmail || b.responsavelNome || b.responsavelSenha);
    if (guardian && (b.consentimento !== true || typeof b.responsavelNome !== 'string' || b.responsavelNome.trim().length < 3
      || b.responsavelNome.trim().length > 100 || !validEmail(email(b.responsavelEmail)) || !validPassword(b.responsavelSenha))) fail(400, 'Confira os dados e a autorização do responsável.');
    if (b.cidade != null && (typeof b.cidade !== 'string' || b.cidade.length > 100)) fail(400, 'Cidade inválida.');
    if (b.materias != null && (!Array.isArray(b.materias) || b.materias.length > 12 || b.materias.some((s: unknown) => typeof s !== 'string' || s.length > 80))) fail(400, 'Disciplinas inválidas.');
    const hash = await bcrypt.hash(b.senha, 12), guardianHash = guardian ? await bcrypt.hash(b.responsavelSenha, 12) : null;
    let student: any;
    try {
      const result = await pool!.query(`INSERT INTO students(id,display_name,email,password_hash,school_year,grade,school_network,city,subjects,guardian_name,guardian_email,guardian_password_hash,guardian_consent)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`, [randomUUID(), b.nome.trim(), cleanEmail, hash, `${grade}º Ano`, grade,
        b.redeclasse === 'privada' ? 'privada' : 'publica', b.cidade || null, b.materias || [], guardian ? b.responsavelNome.trim() : null, guardian ? email(b.responsavelEmail) : null, guardianHash, guardian]);
      student = result.rows[0];
    } catch (e: any) { if (e.code === '23505') fail(409, 'Este e-mail já possui cadastro. Entre na sua conta.'); throw e; }
    await audit(student.id, 'account_created');
    let verificationSent = false;
    if (process.env.MAIL_WEBHOOK_URL) { try { await deliver(student, 'verify'); verificationSent = true; } catch { /* conta criada; o reenvio permanece disponível */ } }
    if (process.env.REQUIRE_EMAIL_VERIFICATION === 'true') return res.status(201).json({ verificacaoPendente: true, verificacaoEnviada: verificationSent });
    setSession(res, { sub: student.id, role: 'student', ver: student.auth_version }, secret);
    return res.status(201).json({ authenticated: true, aluno: profile(student), verificacaoEnviada: verificationSent });
  }));
  app.post('/api/auth/login', route(async (req, res) => {
    const b = req.body || {};
    if (!validEmail(email(b.email)) || typeof (b.senha || b.password) !== 'string' || Buffer.byteLength(b.senha || b.password) > 72) fail(400, 'Confira e-mail e senha.');
    const result = await pool!.query(`SELECT ${profileColumns},password_hash FROM students WHERE email=$1`, [email(b.email)]);
    const student = result.rows[0];
    if (!student?.password_hash || !await bcrypt.compare(b.senha || b.password, student.password_hash)) { await audit(null, 'login_failed'); fail(401, 'E-mail ou senha incorretos.'); }
    if (process.env.REQUIRE_EMAIL_VERIFICATION === 'true' && !student.email_verified_at) return res.status(403).json({ erro: 'Confirme seu e-mail antes de entrar.', verificacaoPendente: true });
    await audit(student.id, 'login');
    setSession(res, { sub: student.id, role: 'student', ver: student.auth_version }, secret);
    return res.json({ authenticated: true, aluno: profile(student) });
  }));
  app.post('/api/auth/logout', route(async (req, res) => {
    const user = authUser(req);
    if (user?.role === 'student') await pool!.query('UPDATE students SET auth_version=auth_version+1 WHERE id=$1', [user.sub]);
    clearSessions(res); return res.json({ ok: true });
  }));
  for (const [endpoint, purpose] of [['forgot-password', 'reset'], ['resend-verification', 'verify']] as const) {
    app.post(`/api/auth/${endpoint}`, route(async (req, res) => {
      if (!process.env.MAIL_WEBHOOK_URL || !process.env.APP_URL || !process.env.MAIL_WEBHOOK_TOKEN) fail(503, 'O envio de e-mail ainda não foi configurado pela administração.');
      if (!validEmail(email(req.body?.email))) fail(400, 'Informe um e-mail válido.');
      const q = await pool!.query('SELECT id,email,email_verified_at FROM students WHERE email=$1', [email(req.body.email)]);
      if (q.rowCount && (purpose === 'reset' || !q.rows[0].email_verified_at)) {
        try { await deliver(q.rows[0], purpose); await audit(q.rows[0].id, `${purpose}_requested`); }
        catch { console.warn('Falha na entrega de e-mail de conta.'); }
      }
      return res.json({ mensagem: 'Se houver uma conta elegível, enviaremos as instruções ao e-mail informado.' });
    }));
  }
  for (const [endpoint, purpose] of [['reset-password', 'reset'], ['verify-email', 'verify']] as const) {
    app.post(`/api/auth/${endpoint}`, route(async (req, res) => {
      if (!/^[a-f0-9]{64}$/.test(String(req.body?.token || ''))) fail(400, 'Link inválido ou expirado. Solicite um novo.');
      if (purpose === 'reset' && !validPassword(req.body?.senha)) fail(400, 'Use uma senha com pelo menos 8 caracteres e até 72 bytes.');
      const hash = purpose === 'reset' ? await bcrypt.hash(req.body.senha, 12) : null;
      const client = await pool!.connect();
      try {
        await client.query('BEGIN');
        const q = await client.query('SELECT student_id FROM account_tokens WHERE token_hash=$1 AND purpose=$2 AND expires_at>NOW() FOR UPDATE', [digest(req.body.token), purpose]);
        if (!q.rowCount) fail(400, 'Link inválido ou expirado. Solicite um novo.');
        if (purpose === 'reset') await client.query('UPDATE students SET password_hash=$2,auth_version=auth_version+1,updated_at=NOW() WHERE id=$1', [q.rows[0].student_id, hash]);
        else await client.query('UPDATE students SET email_verified_at=NOW(),updated_at=NOW() WHERE id=$1', [q.rows[0].student_id]);
        await client.query('DELETE FROM account_tokens WHERE student_id=$1 AND purpose=$2', [q.rows[0].student_id, purpose]);
        await client.query('INSERT INTO security_events(id,student_id,event) VALUES($1,$2,$3)', [randomUUID(), q.rows[0].student_id, `${purpose}_completed`]);
        await client.query('COMMIT');
      } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
      if (purpose === 'reset') clearSessions(res);
      return res.json({ mensagem: purpose === 'reset' ? 'Senha atualizada. Entre novamente.' : 'E-mail confirmado. Você já pode entrar.' });
    }));
  }
}
