import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { dbMemoria, normalizarResposta } from './data/store';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const app = express();
const PORT = Number(process.env.PORT || 3000);
const FRONTEND_DIR = path.resolve(__dirname, '../../frontend');
const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || '';
const BNCC_API_BASE = 'https://api.bncc.dev/v1';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';

app.disable('x-powered-by');
app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : false }));
app.use(express.json({ limit: '100kb' }));
app.use(express.static(FRONTEND_DIR));

function sendError(res: Response, status: number, message: string) {
  return res.status(status).json({ erro: message });
}

function weekKey(date = new Date()): string {
  const local = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = local.getUTCDay() || 7;
  local.setUTCDate(local.getUTCDate() - day + 1);
  return local.toISOString().slice(0, 10);
}

function syncWeeklyProgress(): void {
  const currentWeek = weekKey();
  if (dbMemoria.semanaReferencia !== currentWeek) {
    dbMemoria.alunoAtual.xpSemana = 0;
    dbMemoria.semanaReferencia = currentWeek;
  }
}

function createAiClient(): GoogleGenAI | null {
  if (!GEMINI_API_KEY) return null;
  return new GoogleGenAI({ apiKey: GEMINI_API_KEY });
}

app.get('/api/saude', (_req, res) => {
  res.json({
    status: 'ok',
    projeto: 'GIEducation',
    atividadesDisponiveis: dbMemoria.atividades.length,
    iaConfigurada: Boolean(GEMINI_API_KEY),
    modeloIa: GEMINI_API_KEY ? GEMINI_MODEL : null,
    bncc: 'https://api.bncc.dev/v1'
  });
});

app.post('/api/login', (req: Request, res: Response) => {
  const nome = typeof req.body?.nome === 'string' ? req.body.nome.trim().slice(0, 70) : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().slice(0, 120) : '';
  const serie = req.body?.serie;

  if (!nome || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return sendError(res, 400, 'Informe nome e e-mail válidos para entrar.');
  }
  if (serie !== '2º Ano' && serie !== '5º Ano') {
    return sendError(res, 400, 'Nesta demonstração, selecione o 2º ou o 5º Ano.');
  }

  dbMemoria.alunoAtual.nome = nome;
  dbMemoria.alunoAtual.email = email;
  dbMemoria.alunoAtual.serie = serie;

  return res.json({ mensagem: 'Perfil identificado!', aluno: dbMemoria.alunoAtual });
});

app.get('/api/estado', (_req, res) => {
  syncWeeklyProgress();
  res.json({
    aluno: dbMemoria.alunoAtual,
    atividades: dbMemoria.atividades,
    tentativas: dbMemoria.tentativas
  });
});

app.get('/api/atividades', (req: Request, res: Response) => {
  const ano = req.query.ano ? Number(req.query.ano) : undefined;
  const materia = typeof req.query.materia === 'string' ? req.query.materia : undefined;
  const atividades = dbMemoria.atividades.filter((activity) =>
    (!ano || activity.ano === ano) && (!materia || materia === 'Todas' || activity.materia === materia)
  );
  res.json({ total: atividades.length, atividades });
});

app.post('/api/pais/meta', (req: Request, res: Response) => {
  syncWeeklyProgress();
  const metaFamiliar = typeof req.body?.metaFamiliar === 'string' ? req.body.metaFamiliar.trim().slice(0, 180) : '';
  const metaXpSemanal = Number(req.body?.metaXpSemanal);
  if (!metaFamiliar || !Number.isFinite(metaXpSemanal) || metaXpSemanal < 50 || metaXpSemanal > 5000) {
    return sendError(res, 400, 'Informe um combinado e uma meta entre 50 e 5.000 XP.');
  }
  dbMemoria.alunoAtual.metaFamiliar = metaFamiliar;
  dbMemoria.alunoAtual.metaXpSemanal = Math.round(metaXpSemanal);
  return res.json({ mensagem: 'Meta familiar atualizada!', aluno: dbMemoria.alunoAtual });
});

app.post('/api/atividades/responder', (req: Request, res: Response) => {
  syncWeeklyProgress();
  const atividadeId = typeof req.body?.atividadeId === 'string' ? req.body.atividadeId : '';
  const resposta = typeof req.body?.resposta === 'string' ? req.body.resposta.trim().slice(0, 100) : '';
  if (!atividadeId || !resposta) return sendError(res, 400, 'Atividade e resposta são obrigatórias.');

  const atividade = dbMemoria.atividades.find((item) => item.id === atividadeId);
  if (!atividade) return sendError(res, 404, 'Atividade não encontrada.');

  const acertou = normalizarResposta(resposta) === normalizarResposta(atividade.respostaCorreta);
  const jaPontuada = dbMemoria.tentativas.some((attempt) => attempt.atividadeId === atividade.id && attempt.acertou);
  const xpGanho = acertou && !jaPontuada ? atividade.xpRecompensa : 0;
  if (acertou) {
    dbMemoria.alunoAtual.xpTotal += xpGanho;
    dbMemoria.alunoAtual.xpSemana += xpGanho;
    dbMemoria.alunoAtual.nivel = Math.floor(dbMemoria.alunoAtual.xpTotal / 250) + 1;
  }

  const tentativa = {
    id: `tent_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    atividadeId: atividade.id,
    tituloAtividade: atividade.titulo,
    materia: atividade.materia,
    ano: atividade.ano,
    acertou,
    xpGanho,
    dicaMelhoria: acertou ? undefined : atividade.dicaMelhoria,
    timestamp: new Date().toISOString()
  };
  dbMemoria.tentativas.unshift(tentativa);

  // O webhook recebe apenas dados pedagógicos agregados; nenhum nome ou e-mail do aluno.
  if (N8N_WEBHOOK_URL) {
    void fetch(N8N_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        evento: 'atividade_respondida',
        atividadeId: atividade.id,
        materia: atividade.materia,
        ano: atividade.ano,
        acertou,
        xpGanho,
        timestamp: tentativa.timestamp
      })
    }).catch((error) => console.error('Falha ao enviar evento ao N8N:', error));
  }

  return res.json({
    acertou,
    xpGanho,
    aluno: dbMemoria.alunoAtual,
    feedback: acertou ? atividade.feedbackAcerto : undefined,
    jaPontuada: acertou && jaPontuada,
    dicaMelhoria: acertou ? undefined : atividade.dicaMelhoria,
    tentativa
  });
});

async function gerarApoioIa(req: Request, res: Response) {
  const ai = createAiClient();
  if (!ai) {
    return res.status(503).json({ erro: 'IA não configurada. Defina GEMINI_API_KEY no arquivo .env.' });
  }

  const duvida = typeof req.body?.duvida === 'string' ? req.body.duvida.trim().slice(0, 500) : '';
  const tema = typeof req.body?.tema === 'string' ? req.body.tema.trim().slice(0, 140) : 'Matemática ou Geografia';
  const pontoMelhoria = typeof req.body?.pontoMelhoria === 'string' ? req.body.pontoMelhoria.trim().slice(0, 300) : '';
  if (!duvida) return sendError(res, 400, 'Escreva uma dúvida para receber orientação.');

  const prompt = [
    'Você é um tutor educacional acolhedor para estudantes do Ensino Fundamental no Brasil.',
    'Responda em português brasileiro, com linguagem simples, respeitosa e adequada a crianças.',
    'Sua função é somente apoiar a compreensão de um conteúdo já existente.',
    'Não crie uma nova atividade, não invente habilidade da BNCC e não entregue gabarito ou alternativa correta.',
    'Dê uma explicação breve em até 3 frases, depois uma pista ou pergunta orientadora.',
    'Não peça nome, e-mail, escola, endereço ou qualquer dado pessoal. Não repita dados pessoais caso apareçam.',
    `Tema da atividade: ${tema}`,
    `Ponto curricular para revisar: ${pontoMelhoria || 'Compreensão do conceito trabalhado.'}`,
    `Dúvida escrita pelo estudante: ${duvida}`
  ].join('\n');

  try {
    const result = await ai.models.generateContent({ model: GEMINI_MODEL, contents: prompt });
    const orientacao = String(result.text || '').trim();
    if (!orientacao) return res.status(502).json({ erro: 'A IA não retornou uma orientação nesta tentativa.' });
    return res.json({ orientacao, modelo: GEMINI_MODEL });
  } catch (error) {
    console.error('Erro ao consultar Gemini:', error);
    return res.status(502).json({ erro: 'Não foi possível consultar a IA. Confira a chave, o modelo e os limites da API.' });
  }
}

app.post('/api/ia/apoio', gerarApoioIa);
// Mantido para compatibilidade com a chamada antiga do front-end.
app.post('/api/ia/proxima-pergunta', gerarApoioIa);

app.get('/api/bncc/habilidade/:codigo', async (req: Request, res: Response) => {
  const codigo = String(req.params.codigo || '').toUpperCase();
  if (!/^EF\d{2}[A-Z]{2}\d{2}$/.test(codigo)) return sendError(res, 400, 'Código BNCC fora do formato esperado.');
  try {
    const response = await fetch(`${BNCC_API_BASE}/aprendizagens/${encodeURIComponent(codigo)}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000)
    });
    const body = await response.json();
    return res.status(response.status).json(body);
  } catch (error) {
    console.error('Falha na consulta BNCC:', error);
    return res.status(502).json({ erro: 'A API curricular está temporariamente indisponível.' });
  }
});

app.get('/api/bncc/habilidades', async (req: Request, res: Response) => {
  const params = new URLSearchParams();
  params.set('etapa', 'EF');
  for (const key of ['componente', 'ano', 'limite', 'pagina']) {
    const value = req.query[key];
    if (typeof value === 'string' && value.trim()) params.set(key, value.trim());
  }
  try {
    const response = await fetch(`${BNCC_API_BASE}/habilidades?${params.toString()}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000)
    });
    const body = await response.json();
    return res.status(response.status).json(body);
  } catch (error) {
    console.error('Falha ao listar habilidades BNCC:', error);
    return res.status(502).json({ erro: 'Não foi possível consultar as habilidades curriculares agora.' });
  }
});

app.get('/', (_req, res) => res.sendFile(path.join(FRONTEND_DIR, 'index.html')));

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Erro não tratado na API:', error);
  return res.status(500).json({ erro: 'Ocorreu um erro interno no servidor.' });
});

app.listen(PORT, () => {
  console.log(`\n🎓 GIEducation disponível em http://localhost:${PORT}`);
  console.log(`📚 ${dbMemoria.atividades.length} atividades carregadas (2º e 5º anos)`);
  console.log(`🤖 IA: ${GEMINI_API_KEY ? `configurada (${GEMINI_MODEL})` : 'não configurada — atividades locais seguem ativas'}`);
});
