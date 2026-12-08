import { Express, Request, Response, NextFunction } from 'express';
import { Pool } from 'pg';
import jwt from 'jsonwebtoken';
import { isUuid } from './learning';

export type Identity = { sub: string; role: 'student' | 'parent'; ver: number };
export function authUser(req: Request): Identity | null { return (req as Request & { identity?: Identity }).identity || null; }
const production = () => process.env.NODE_ENV === 'production';
export function setSession(res: Response, user: Identity, secret: string) {
  const parent = user.role === 'parent';
  const token = jwt.sign({ role: user.role, ver: user.ver }, secret, { subject: user.sub, expiresIn: parent ? '2h' : '7d', algorithm: 'HS256' });
  res.cookie(parent ? 'gie_family' : 'gie_session', token, { httpOnly: true, secure: production(), sameSite: 'strict', path: '/api', maxAge: (parent ? 2 : 168) * 3600000 });
}
export function clearSessions(res: Response) {
  for (const name of ['gie_session', 'gie_family']) res.clearCookie(name, { httpOnly: true, secure: production(), sameSite: 'strict', path: '/api' });
}
export function installSecurity(app: Express, pool: Pool | null, secret: string) {
  if (secret && secret.length < 32) throw new Error('JWT_SECRET deve conter pelo menos 32 caracteres aleatórios.');
  if (production() && (!secret || !pool)) throw new Error('Produção exige DATABASE_URL e JWT_SECRET.');
  if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
    if (production()) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    next();
  });
  const limits = new Map<string, { count: number; reset: number }>();
  const cleaner = setInterval(() => { for (const [key, value] of limits) if (value.reset < Date.now()) limits.delete(key); }, 60000);
  cleaner.unref();
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    const login = /^\/(auth\/(login|register|forgot-password|resend-verification)|familia\/confirmar)$/.test(req.path);
    const key = `${req.ip}:${login ? 'auth' : 'api'}`;
    const max = login ? 20 : 300, now = Date.now();
    const bucket = limits.get(key);
    if (!bucket || bucket.reset <= now) limits.set(key, { count: 1, reset: now + (login ? 900000 : 60000) });
    else if (++bucket.count > max) { res.setHeader('Retry-After', Math.ceil((bucket.reset - now) / 1000)); return res.status(429).json({ erro: 'Muitas solicitações. Aguarde antes de tentar novamente.' }); }
    next();
  });
  app.use('/api', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cookies = Object.fromEntries((req.headers.cookie || '').split(';').map(p => p.trim().split('=')));
      const family = req.path.startsWith('/pais/') || req.path.startsWith('/familia/');
      const publicRoute = /^\/auth\/(login|register|forgot-password|resend-verification|reset-password|verify-email)$/.test(req.path) || req.path === '/familia/confirmar';
      const bearer = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : '';
      const token = bearer || cookies[family ? 'gie_family' : 'gie_session'];
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !bearer) {
        const origins = [process.env.APP_URL, ...(process.env.CORS_ORIGIN || '').split(',')].filter(Boolean).map(s => s!.replace(/\/$/, ''));
        const ownOrigin = `${req.protocol}://${req.get('host')}`;
        if (req.headers['x-gie-request'] !== '1' || (req.headers.origin && req.headers.origin !== ownOrigin && !origins.includes(req.headers.origin))) {
          return res.status(403).json({ erro: 'Origem da solicitação inválida. Recarregue a página.' });
        }
      }
      if (!token || !secret || publicRoute) return next();
      let payload: jwt.JwtPayload;
      try { payload = jwt.verify(token, secret, { algorithms: ['HS256'] }) as jwt.JwtPayload; }
      catch { if (req.path === '/auth/logout') return next(); return res.status(401).json({ erro: 'Sessão expirada. Entre novamente.' }); }
      if (typeof payload.sub !== 'string' || !['student', 'parent'].includes(payload.role) || !isUuid(payload.sub)) return res.status(401).json({ erro: 'Sessão inválida.' });
      if (!pool) return res.status(503).json({ erro: 'Banco PostgreSQL não configurado.' });
      const account = await pool.query('SELECT auth_version FROM students WHERE id=$1', [payload.sub]);
      if (!account.rowCount || Number(payload.ver || 0) !== account.rows[0].auth_version) { if (req.path === '/auth/logout') return next(); return res.status(401).json({ erro: 'Sessão encerrada. Entre novamente.' }); }
      (req as Request & { identity?: Identity }).identity = { sub: payload.sub, role: payload.role, ver: Number(payload.ver || 0) };
      // O espaço familiar só pode acompanhar e definir metas.
      if (payload.role === 'parent' && !family && req.path !== '/auth/logout') return res.status(403).json({ erro: 'Este acesso é exclusivo do estudante.' });
      next();
    } catch (error) { next(error); }
  });
}
