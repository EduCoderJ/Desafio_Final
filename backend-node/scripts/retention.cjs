// Sem --apply, apenas informa contagens. Nunca imprime os registros pessoais.
const { Pool } = require('pg');
const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const days = (name, fallback, minimum) => { const n = Number(process.env[name] || fallback); if (!Number.isInteger(n) || n < minimum) throw new Error(`${name} inválido (mínimo ${minimum} dias).`); return n; };
(async () => {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL não configurado.');
  const attemptsDays = days('ATTEMPT_RETENTION_DAYS', 365, 8), eventsDays = days('AUDIT_RETENTION_DAYS', 90, 1);
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: true } : undefined });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const apply = process.argv.includes('--apply'), verb = apply ? 'DELETE FROM' : 'SELECT COUNT(*)::int AS total FROM';
    const tasks = [
      ['account_tokens', 'expires_at < NOW()', []],
      ['learning_sessions', 'expires_at < NOW()', []],
      ['security_events', "created_at < NOW() - $1::int * INTERVAL '1 day'", [eventsDays]],
      ['activity_attempts', "attempted_at < NOW() - $1::int * INTERVAL '1 day'", [attemptsDays]]
    ];
    for (const [table, where, values] of tasks) { const q = await client.query(`${verb} ${table} WHERE ${where}`, values); console.log(`${apply ? 'Removidos' : 'Elegíveis'} em ${table}: ${apply ? q.rowCount : q.rows[0].total}`); }
    await client.query('COMMIT');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); await pool.end(); }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
