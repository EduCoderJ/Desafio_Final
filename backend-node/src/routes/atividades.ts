import { Express, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { Atividade, atividades, normalizarResposta } from '../data/store';

interface Contexto {
  pool: Pool | null;
  authUser: (req: Request) => any;
  requireDatabase: (res: Response) => boolean;
  sendError: (res: Response, status: number, message: string) => unknown;
  n8nUrl: string;
  n8nToken: string;
}

const MAX_ERROS = 2;
const VALIDADE_MS = 2 * 60 * 60 * 1000;

// Estado de curta duração, em memória: reiniciar o servidor encerra as sessões abertas.
const questoes = new Map<string, { erros: number; encerrada: boolean; em: number }>();
const jogos = new Map<string, { aluno: string; cartas: Map<string, string>; feitos: Set<string>; em: number }>();

function limparVencidos<T extends { em: number }>(mapa: Map<string, T>) {
  const limite = Date.now() - VALIDADE_MS;
  for (const [chave, valor] of mapa) if (valor.em < limite) mapa.delete(chave);
}

function embaralhar<T>(lista: T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function filtrar(ano?: number, materia?: string) {
  return atividades.filter(
    (item) => (!ano || item.ano === ano) && (!materia || materia === 'Todas' || item.materia === materia)
  );
}

export function registrarRotasAtividades(app: Express, ctx: Contexto) {
  const { authUser, requireDatabase, sendError } = ctx;

  function exigirEstudante(req: Request, res: Response): string | null {
    const auth = authUser(req);
    if (!auth?.sub || auth.role !== 'student') {
      sendError(res, 401, 'Entre novamente como estudante.');
      return null;
    }
    return auth.sub;
  }

  async function registrarTentativa(alunoId: string, activity: Atividade, correct: boolean) {
    const client = await ctx.pool!.connect();
    try {
      await client.query('BEGIN');
      const student = await client.query('SELECT 1 FROM students WHERE id=$1 FOR UPDATE', [alunoId]);
      if (!student.rowCount) {
        await client.query('ROLLBACK');
        return null;
      }
      const previous = await client.query(
        'SELECT 1 FROM activity_attempts WHERE student_id=$1 AND activity_id=$2 AND correct=TRUE LIMIT 1',
        [alunoId, activity.id]
      );
      const xp = correct && !previous.rowCount ? activity.xpRecompensa : 0;
      await client.query(
        'INSERT INTO activity_attempts(id,student_id,activity_id,topic_title,subject,school_year,correct,xp_earned) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
        [randomUUID(), alunoId, activity.id, activity.titulo, activity.materia, activity.ano, correct, xp]
      );
      const updated = await client.query(
        `UPDATE students SET xp_total=xp_total+$2,xp_week=(SELECT COALESCE(SUM(xp_earned),0) FROM activity_attempts WHERE student_id=$1 AND attempted_at >= date_trunc('week',NOW())),level=FLOOR((xp_total+$2)/250)+1,updated_at=NOW() WHERE id=$1 RETURNING xp_total,xp_week,level`,
        [alunoId, xp]
      );
      await client.query('COMMIT');
      if (ctx.n8nUrl) {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (ctx.n8nToken) headers['x-gieducation-token'] = ctx.n8nToken;
        void fetch(ctx.n8nUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            evento: 'atividade_respondida',
            attempt: {
              atividadeId: activity.id,
              tituloAtividade: activity.titulo,
              materia: activity.materia,
              ano: activity.ano,
              acertou: correct,
              xpGanho: xp,
              timestamp: new Date().toISOString()
            }
          })
        }).catch((error) => console.error('N8N:', error));
      }
      return { xp, aluno: updated.rows[0] };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  app.get('/api/atividades', (req: Request, res: Response) => {
    if (!authUser(req)?.sub) return sendError(res, 401, 'Entre novamente.');
    const ano = Number(req.query.ano) || undefined;
    const materia = typeof req.query.materia === 'string' ? req.query.materia : undefined;
    // Gabarito, explicação e dica só saem do servidor depois de uma tentativa.
    const items = filtrar(ano, materia).map(({ respostaCorreta, feedbackAcerto, dicaMelhoria, ...publica }) => publica);
    return res.json({ total: items.length, atividades: items });
  });

  app.post('/api/atividades/responder', async (req: Request, res: Response) => {
    if (!requireDatabase(res)) return;
    const alunoId = exigirEstudante(req, res);
    if (!alunoId) return;
    const activity = atividades.find((item) => item.id === String(req.body?.atividadeId || ''));
    const answer = String(req.body?.resposta || '')
      .trim()
      .slice(0, 100);
    const sessao = String(req.body?.sessaoId || '').slice(0, 64);
    if (!activity || !answer || !sessao) return sendError(res, 400, 'Atividade, resposta e sessão são obrigatórias.');
    limparVencidos(questoes);
    const chave = `${alunoId}:${sessao}:${activity.id}`;
    const estado = questoes.get(chave) || { erros: 0, encerrada: false, em: Date.now() };
    questoes.set(chave, estado);
    if (estado.encerrada) return sendError(res, 409, 'Esta questão já foi encerrada.');
    const correct = normalizarResposta(answer) === normalizarResposta(activity.respostaCorreta);
    const antes = { ...estado };
    if (!correct) estado.erros += 1;
    estado.encerrada = correct || estado.erros >= MAX_ERROS;
    const encerrada = estado.encerrada;
    const restantes = encerrada ? 0 : MAX_ERROS - estado.erros;
    try {
      const salvo = await registrarTentativa(alunoId, activity, correct);
      if (!salvo) {
        Object.assign(estado, antes);
        return sendError(res, 404, 'Estudante não encontrado.');
      }
      return res.json({
        acertou: correct,
        encerrada,
        tentativasRestantes: restantes,
        xpGanho: salvo.xp,
        aluno: salvo.aluno,
        respostaCorreta: encerrada ? activity.respostaCorreta : undefined,
        feedback: encerrada ? activity.feedbackAcerto : undefined,
        dicaMelhoria: correct ? undefined : activity.dicaMelhoria
      });
    } catch (error) {
      Object.assign(estado, antes);
      console.error('Resposta:', error);
      return sendError(res, 500, 'Não foi possível registrar a tentativa.');
    }
  });

  // Jogo da memória: o servidor guarda quais cartas formam par.
  app.post('/api/memoria/iniciar', (req: Request, res: Response) => {
    const alunoId = exigirEstudante(req, res);
    if (!alunoId) return;
    const quantidade = Math.min(10, Math.max(1, Number(req.body?.quantidade) || 5));
    const lista = embaralhar(filtrar(Number(req.body?.ano) || undefined, String(req.body?.materia || 'Todas'))).slice(
      0,
      quantidade
    );
    if (lista.length < quantidade) return sendError(res, 400, 'Não há atividades suficientes para esta seleção.');
    limparVencidos(jogos);
    const cartas = new Map<string, string>();
    const publicas = lista.flatMap((item) =>
      [item.titulo, item.contextoBncc || item.enunciado].map((texto) => {
        const id = randomUUID();
        cartas.set(id, item.id);
        return { id, texto };
      })
    );
    const jogoId = randomUUID();
    jogos.set(jogoId, { aluno: alunoId, cartas, feitos: new Set(), em: Date.now() });
    return res.json({ jogoId, totalPares: lista.length, cartas: embaralhar(publicas) });
  });

  app.post('/api/memoria/par', async (req: Request, res: Response) => {
    if (!requireDatabase(res)) return;
    const alunoId = exigirEstudante(req, res);
    if (!alunoId) return;
    const jogo = jogos.get(String(req.body?.jogoId || ''));
    if (!jogo || jogo.aluno !== alunoId) return sendError(res, 404, 'Jogo não encontrado. Comece um novo desafio.');
    const [a, b] = Array.isArray(req.body?.cartas) ? req.body.cartas.map(String) : [];
    if (!a || !b || a === b || !jogo.cartas.has(a) || !jogo.cartas.has(b))
      return sendError(res, 400, 'Escolha duas cartas diferentes.');
    const atividadeId = jogo.cartas.get(a)!;
    if (atividadeId !== jogo.cartas.get(b)) return res.json({ par: false });
    if (jogo.feitos.has(atividadeId)) return sendError(res, 409, 'Este par já foi encontrado.');
    const activity = atividades.find((item) => item.id === atividadeId)!;
    jogo.feitos.add(atividadeId);
    try {
      const salvo = await registrarTentativa(alunoId, activity, true);
      if (!salvo) {
        jogo.feitos.delete(atividadeId);
        return sendError(res, 404, 'Estudante não encontrado.');
      }
      return res.json({
        par: true,
        xpGanho: salvo.xp,
        atividade: { id: activity.id, titulo: activity.titulo, materia: activity.materia, ano: activity.ano }
      });
    } catch (error) {
      jogo.feitos.delete(atividadeId);
      console.error('Memória:', error);
      return sendError(res, 500, 'Não foi possível registrar o par.');
    }
  });
}
