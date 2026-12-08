const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { randomBytes, randomUUID } = require('node:crypto');
const { Pool } = require('pg');
const jwt = require('jsonwebtoken');
const { spawn, spawnSync } = require('node:child_process');

test('API com PostgreSQL real', { skip: !process.env.TEST_DATABASE_URL }, async t => {
  const url = new URL(process.env.TEST_DATABASE_URL);
  assert.match(url.pathname, /_test$/, 'Use um banco dedicado cujo nome termine em _test.');
  const schema = `gie_test_${randomBytes(8).toString('hex')}`, admin = new Pool({ connectionString: url.href });
  await admin.query(`CREATE SCHEMA ${schema}`); url.searchParams.set('options', `-c search_path=${schema}`);
  Object.assign(process.env, { DATABASE_URL: url.href, DATABASE_SSL: 'false', JWT_SECRET: 'segredo-aleatorio-exclusivo-dos-testes-com-mais-de-32', NODE_ENV: 'test', REQUIRE_EMAIL_VERIFICATION: 'false' });
  const mail = [], events = [], ai = []; let aiDown = false;
  const mock = http.createServer(async (req, res) => {
    let body = ''; for await (const chunk of req) body += chunk;
    const data = body ? JSON.parse(body) : {}; res.setHeader('Content-Type', 'application/json');
    if (req.url === '/mail') { assert.equal(req.headers.authorization, 'Bearer mail-test'); mail.push(data); }
    if (req.url === '/n8n') { assert.equal(req.headers['x-gieducation-token'], 'n8n-test'); events.push(data); }
    if (req.url === '/ia/dica') { assert.equal(req.headers['x-service-token'], 'ai-test'); ai.push(data); if (aiDown) { res.writeHead(503); res.end('{}'); return; } res.end(JSON.stringify({ dica: 'Observe os dados do enunciado.', ia_usada: false })); return; }
    if (req.url === '/ia/diagnostico') { res.end(JSON.stringify({ total_tentativas: data.tentativas.length })); return; }
    res.end('{}');
  });
  await new Promise(resolve => mock.listen(0, '127.0.0.1', resolve)); const mockUrl = `http://127.0.0.1:${mock.address().port}`;
  Object.assign(process.env, { AI_SERVICE_URL: mockUrl, AI_SERVICE_TOKEN: 'ai-test', N8N_WEBHOOK_URL: `${mockUrl}/n8n`, N8N_WEBHOOK_TOKEN: 'n8n-test', MAIL_WEBHOOK_URL: `${mockUrl}/mail`, MAIL_WEBHOOK_TOKEN: 'mail-test', APP_URL: 'http://localhost:3000' });
  const { app, pool } = require('../dist/server'); let server;
  try {
    const sql = fs.readFileSync(path.resolve(__dirname, '../../database/schema.sql'), 'utf8'); await pool.query(sql); await pool.query(sql);
    server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const client = () => {
      const cookies = new Map();
      return { cookies, async request(endpoint, method = 'GET', body, extra = {}) {
        const headers = { 'Content-Type': 'application/json', 'X-GIE-Request': '1', Cookie: [...cookies].map(([k,v]) => `${k}=${v}`).join('; '), ...extra };
        const r = await fetch(base + endpoint, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
        for (const cookie of r.headers.getSetCookie()) { const [key,value] = cookie.split(';')[0].split('='); if (value) cookies.set(key,value); else cookies.delete(key); }
        return { status: r.status, headers: r.headers, body: await r.json() };
      } };
    };
    const student = client(), stranger = client(), parent = client();
    const registration = { nome: 'Aluno Teste', email: 'aluno@example.test', senha: 'senha-local-teste', ano: 2, materias: ['Matemática'], responsavelNome: 'Responsável Teste', responsavelEmail: 'familia@example.test', responsavelSenha: 'senha-familia-teste', consentimento: true };
    const config = { gameId: 'desafio-milhao', grade: 2, subject: 'Matemática', count: 5 }, bank = require('../../data/atividades.json');
    let studentId, sessionId, memoryId;
    await t.test('cadastro valida tipos e limites, guarda cookies HttpOnly e separa perfis', async () => {
      assert.equal((await student.request('/api/auth/register','POST',{...registration,responsavelNome:42})).status,400);
      assert.equal((await student.request('/api/auth/register','POST',{...registration,consentimento:'false'})).status,400);
      const r = await student.request('/api/auth/register','POST',registration); assert.equal(r.status,201); studentId = r.body.aluno.id;
      assert.equal(r.body.token,undefined); assert.match(r.headers.get('set-cookie'),/HttpOnly/); assert.match(r.headers.get('set-cookie'),/SameSite=Strict/);
      assert.equal((await student.request('/api/me')).body.aluno.ano,2); assert.equal((await stranger.request('/api/me')).status,401);
      assert.equal((await student.request('/api/auth/register','POST',registration)).status,409);
      assert.equal((await stranger.request('/api/auth/register','POST',{...registration,email:'outro@example.test'})).status,201);
    });
    await t.test('protege origem, JSON, disponibilidade e impede contorno pelas rotas antigas', async () => {
      assert.equal((await fetch(base+'/api/sessoes',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,403);
      assert.equal((await student.request('/api/sessoes','POST',config,{Origin:'https://invalido.example'})).status,403);
      assert.equal((await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json','X-GIE-Request':'1'},body:'{'})).status,400);
      const r = await student.request('/api/atividades?ano=2'); assert.equal(r.body.total,10); assert.ok(r.body.atividades.every(a=>!a.respostaCorreta&&!a.feedbackAcerto&&!a.dicaMelhoria));
      assert.equal((await student.request('/api/sessoes','POST',{...config,count:10})).status,409);
      assert.equal((await student.request('/api/atividades/responder','POST',{modo:'memoria',resposta:'par-concluido'})).status,410);
      assert.equal((await student.request('/api/memoria/par','POST',{})).status,410);
    });
    await t.test('quiz completo com concorrência e reenvio concede XP uma única vez', async () => {
      const created = await student.request('/api/sessoes','POST',config); assert.equal(created.status,201); sessionId=created.body.id;
      assert.equal((await stranger.request(`/api/sessoes/${sessionId}`)).status,404);
      assert.equal((await student.request('/api/sessoes/------------------------------------')).status,404);
      for(let i=0;i<5;i++){
        const q=(await student.request(`/api/sessoes/${sessionId}`)).body.question;
        const body={atividadeId:q.id,resposta:bank.find(a=>a.id===q.id).respostaCorreta,requestId:randomUUID()};
        const results=await Promise.all([student.request(`/api/sessoes/${sessionId}/responder`,'POST',body),student.request(`/api/sessoes/${sessionId}/responder`,'POST',body)]);
        assert.ok(results.every(r=>r.status===200)); assert.equal(results.filter(r=>r.body.replay).length,1);
        assert.equal((await student.request(`/api/sessoes/${sessionId}/responder`,'POST',{...body,resposta:'Z'})).status,409);
      }
      const r=await student.request(`/api/sessoes/${sessionId}`); assert.equal(r.body.completed,true); assert.equal(r.body.correct,5); assert.equal(r.body.stars,10);
      const q=await pool.query('SELECT COUNT(*)::int AS n,SUM(xp_earned)::int AS xp FROM activity_attempts WHERE student_id=$1',[studentId]);
      assert.equal(q.rows[0].n,5); assert.equal(r.body.xp,q.rows[0].xp);
      const state=(await student.request('/api/estado')).body; assert.equal(state.resumo.progresso,50); assert.equal(state.aluno.xpTotal,q.rows[0].xp);
      assert.equal((await student.request('/api/trilhas?ano=2')).body.trilhas.find(t=>t.subject==='Matemática').completed,5);
    });
    await t.test('primeiro erro persiste, esconde gabarito e permite acertar na segunda tentativa', async () => {
      const created=await student.request('/api/sessoes','POST',{...config,gameId:'expedicao',count:1,startActivityId:'2GE01'});
      assert.equal(created.status,400); // disciplina e fase precisam corresponder.
      const r=await student.request('/api/sessoes','POST',{...config,gameId:'expedicao',subject:'Geografia',count:1,startActivityId:'2GE01'}),id=r.body.id,q=r.body.question;
      const right=bank.find(a=>a.id===q.id).respostaCorreta,wrong=Object.keys(q.opcoes).find(k=>k!==right),requestId=randomUUID();
      const body={atividadeId:q.id,resposta:wrong,requestId};
      const first=await student.request(`/api/sessoes/${id}/responder`,'POST',body); assert.equal(first.status,200); assert.equal(first.body.encerrada,false); assert.equal(first.body.respostaCorreta,undefined); assert.equal(first.body.feedback,undefined); assert.ok(first.body.dicaMelhoria);
      assert.equal((await student.request(`/api/sessoes/${id}/responder`,'POST',body)).body.replay,true);
      const resumed=(await student.request(`/api/sessoes/${id}`)).body; assert.deepEqual(resumed.current.wrongAnswers,[wrong]); assert.ok(resumed.current.hint); assert.equal(resumed.question.respostaCorreta,undefined);
      assert.equal((await student.request('/api/sessoes/ativa')).body.sessao.id,id);
      assert.equal((await student.request(`/api/sessoes/${id}/responder`,'POST',{...body,requestId:randomUUID()})).status,409);
      const correct=await student.request(`/api/sessoes/${id}/responder`,'POST',{atividadeId:q.id,resposta:right,requestId:randomUUID()}); assert.equal(correct.body.stars,1); assert.equal(correct.body.encerrada,true); assert.ok(correct.body.respostaCorreta); assert.equal(correct.body.session.completed,true);
    });
    await t.test('segundo erro encerra sem XP e resultados mantêm o retrato da questão', async () => {
      const r=await student.request('/api/sessoes','POST',{...config,gameId:'escape-cientifico',subject:'Geografia',count:1}),id=r.body.id,q=r.body.question;
      const right=bank.find(a=>a.id===q.id).respostaCorreta,wrong=Object.keys(q.opcoes).filter(k=>k!==right);
      for(const answer of wrong.slice(0,2)){
        const result=await student.request(`/api/sessoes/${id}/responder`,'POST',{atividadeId:q.id,resposta:answer,requestId:randomUUID()}); assert.equal(result.status,200);
      }
      const state=(await student.request(`/api/sessoes/${id}`)).body; assert.equal(state.completed,true); assert.equal(state.stars,0); assert.equal(state.xp,0); assert.ok(state.attempts[0].feedback);
      const saved=(await pool.query('SELECT state FROM learning_sessions WHERE id=$1',[id])).rows[0].state; assert.ok(saved.questions[0].respostaCorreta);
      const hashes=await pool.query('SELECT content_hash FROM activity_attempts WHERE session_id=$1',[id]); assert.ok(hashes.rows.every(r=>r.content_hash.length===64));
    });
    await t.test('museu permite começar pela seleção disponível e expiração é explícita', async () => {
      const r=await student.request('/api/sessoes','POST',{...config,gameId:'museu-historia',count:1}); assert.equal(r.status,201);
      await pool.query("UPDATE learning_sessions SET expires_at=NOW()-INTERVAL '1 second' WHERE id=$1",[r.body.id]);
      assert.equal((await student.request(`/api/sessoes/${r.body.id}`)).status,410);
    });
    await t.test('memória valida pares, reenvio de erro e retomada sem repontuar conceitos dominados', async () => {
      const r=await student.request('/api/sessoes','POST',{...config,gameId:'memoria-conceitos'}); memoryId=r.body.id; assert.ok(r.body.cards.every(c=>!c.pair));
      assert.equal((await student.request(`/api/sessoes/${memoryId}/pares`,'POST',{primeira:'falsa',segunda:'falsa2',requestId:randomUUID()})).status,400);
      const state=(await pool.query('SELECT state FROM learning_sessions WHERE id=$1',[memoryId])).rows[0].state,first=state.cards[0],other=state.cards.find(c=>c.pair!==first.pair);
      const mismatch={primeira:first.id,segunda:other.id,requestId:randomUUID()};
      assert.equal((await student.request(`/api/sessoes/${memoryId}/pares`,'POST',mismatch)).body.matched,false);
      assert.equal((await student.request(`/api/sessoes/${memoryId}/pares`,'POST',mismatch)).body.session.memoryErrors,1);
      for(const activityId of state.questionIds){const cards=state.cards.filter(c=>c.pair===activityId),pair={primeira:cards[0].id,segunda:cards[1].id,requestId:randomUUID()};
        const match=await student.request(`/api/sessoes/${memoryId}/pares`,'POST',pair); assert.equal(match.body.matched,true); assert.equal(match.body.attempt.xp,0);
        assert.equal((await student.request(`/api/sessoes/${memoryId}/pares`,'POST',pair)).body.replay,true);
        assert.equal((await student.request(`/api/sessoes/${memoryId}`)).body.cards.filter(c=>c.matched).length,match.body.session.attempts.length*2);
      }
      const final=(await student.request(`/api/sessoes/${memoryId}`)).body; assert.equal(final.completed,true); assert.equal(final.stars,5); assert.equal(final.memoryErrors,1);
    });
    await t.test('responsável acompanha e define metas sem acesso às atividades do estudante', async () => {
      assert.equal((await student.request('/api/pais/meta','POST',{metaXpSemanal:500,metaFamiliar:'Praticar em família'})).status,401);
      assert.equal((await parent.request('/api/familia/confirmar','POST',{emailAluno:registration.email,emailResponsavel:registration.responsavelEmail,senhaResponsavel:registration.responsavelSenha})).status,200);
      assert.equal((await parent.request('/api/pais/meta','POST',{metaXpSemanal:500,metaFamiliar:'Praticar em família'})).status,200);
      const token=parent.cookies.get('gie_family');
      for(const endpoint of ['/api/me','/api/estado','/api/atividades','/api/trilhas'])assert.equal((await parent.request(endpoint,'GET',undefined,{Authorization:`Bearer ${token}`})).status,403);
      assert.equal((await parent.request('/api/sessoes','POST',config,{Authorization:`Bearer ${token}`})).status,403);
      assert.equal((await parent.request('/api/familia/me')).body.aluno.metaXpSemanal,500);
    });
    await t.test('IA usa apenas contexto cadastrado e mantém dica de apoio quando o serviço falha', async () => {
      const hint=await student.request('/api/ia/dica','POST',{atividadeId:'2MA01',resposta:'A',email:registration.email,enunciado:'Dado pessoal a ignorar'}); assert.equal(hint.status,200); assert.ok(!JSON.stringify(ai).includes(registration.email)); assert.ok(!JSON.stringify(ai).includes('Dado pessoal'));
      aiDown=true; const fallback=await student.request('/api/ia/dica','POST',{atividadeId:'2MA01'}); aiDown=false; assert.equal(fallback.status,200); assert.equal(fallback.body.ia_usada,false); assert.ok(fallback.body.dica);
      const diagnosis=await student.request('/api/ia/diagnostico','POST',{}); assert.ok(diagnosis.body.total_tentativas>=14);
      await new Promise(resolve=>setImmediate(resolve)); assert.ok(events.length>=14); assert.ok(events.every(e=>!e.attempt.email&&!e.attempt.nome));
      assert.equal(new Set(events.map(e=>e.eventoId)).size,events.length);
    });
    await t.test('verificação e recuperação usam tokens de uso único e invalidam sessões anteriores', async () => {
      const verification=mail.find(m=>m.to===registration.email&&m.subject.includes('Confirme')),token=new URLSearchParams(verification.text.match(/#([^\s]+)/)[1]).get('token');
      assert.equal((await student.request('/api/auth/verify-email','POST',{token})).status,200); assert.equal((await student.request('/api/auth/verify-email','POST',{token})).status,400);
      assert.equal((await student.request('/api/me')).body.aluno.emailVerificado,true);
      const known=await student.request('/api/auth/forgot-password','POST',{email:registration.email}),unknown=await student.request('/api/auth/forgot-password','POST',{email:'inexistente@example.test'}); assert.deepEqual(known.body,unknown.body);
      const reset=mail.findLast(m=>m.to===registration.email&&m.subject.includes('Redefinir')),resetToken=new URLSearchParams(reset.text.match(/#([^\s]+)/)[1]).get('token'),oldToken=student.cookies.get('gie_session');
      const resetter=client(); assert.equal((await resetter.request('/api/auth/reset-password','POST',{token:resetToken,senha:'nova-senha-local'})).status,200);
      assert.equal((await resetter.request('/api/auth/reset-password','POST',{token:resetToken,senha:'outra-senha-local'})).status,400);
      assert.equal((await student.request('/api/me')).status,401); assert.equal((await student.request('/api/auth/login','POST',{email:registration.email,senha:'nova-senha-local'})).status,200);
      assert.equal((await student.request('/api/me','GET',undefined,{Authorization:`Bearer ${oldToken}`})).status,401);
      assert.equal((await student.request('/api/auth/logout','POST',{})).status,200); assert.equal((await student.request('/api/me')).status,401);
      const expired=jwt.sign({role:'student'},process.env.JWT_SECRET,{subject:studentId,expiresIn:-1}); assert.equal((await stranger.request('/api/me','GET',undefined,{Authorization:`Bearer ${expired}`})).status,401);
    });
    await t.test('retomada continua disponível em um novo processo do backend', async () => {
      const child = spawn(process.execPath, ['-e', "const {app}=require('./dist/server');const s=app.listen(0,'127.0.0.1',()=>console.log('PORT='+s.address().port));"], { cwd: path.resolve(__dirname, '..'), env: process.env, windowsHide: true, stdio: ['ignore','pipe','pipe'] });
      try {
        const port = await new Promise((resolve,reject) => {
          const timer=setTimeout(()=>reject(new Error('O backend de retomada não iniciou.')),10000);
          child.once('error',error=>{clearTimeout(timer);reject(error);});
          child.stdout.on('data',chunk=>{const match=String(chunk).match(/PORT=(\d+)/);if(match){clearTimeout(timer);resolve(Number(match[1]));}});
        });
        const response = await fetch(`http://127.0.0.1:${port}/api/sessoes/${memoryId}`, { headers: { Cookie: [...stranger.cookies].map(([k,v])=>`${k}=${v}`).join('; ') } });
        assert.equal(response.status,404); // continua isolada do outro estudante.
        const version = (await pool.query('SELECT auth_version FROM students WHERE id=$1',[studentId])).rows[0].auth_version;
        const token = jwt.sign({role:'student',ver:version},process.env.JWT_SECRET,{subject:studentId,expiresIn:'1m'});
        const own = await fetch(`http://127.0.0.1:${port}/api/sessoes/${memoryId}`,{headers:{Authorization:`Bearer ${token}`}});
        assert.equal(own.status,200); const resumed=await own.json(); assert.equal(resumed.completed,true); assert.equal(resumed.stars,5);
      } finally { child.kill(); }
    });
    await t.test('retenção remove detalhes antigos e preserva domínio e XP acumulado', async () => {
      await pool.query("UPDATE activity_attempts SET attempted_at=NOW()-INTERVAL '400 days'");
      const command = apply => spawnSync(process.execPath,['scripts/retention.cjs',...(apply?['--apply']:[])],{cwd:path.resolve(__dirname,'..'),env:process.env,encoding:'utf8',windowsHide:true,timeout:15000});
      const preview=command(false); assert.equal(preview.status,0,preview.stderr); assert.match(preview.stdout,/Elegíveis em activity_attempts:/);
      assert.ok((await pool.query('SELECT COUNT(*)::int AS n FROM activity_attempts')).rows[0].n>0);
      const applied=command(true); assert.equal(applied.status,0,applied.stderr);
      assert.equal((await pool.query('SELECT COUNT(*)::int AS n FROM activity_attempts')).rows[0].n,0);
      const login=await stranger.request('/api/auth/login','POST',{email:registration.email,senha:'nova-senha-local'}); assert.equal(login.status,200);
      const before=(await stranger.request('/api/me')).body.aluno.xpTotal;
      const session=(await stranger.request('/api/sessoes','POST',{...config,gameId:'expedicao',count:1,startActivityId:'2MA01'})).body;
      const answer=await stranger.request(`/api/sessoes/${session.id}/responder`,'POST',{atividadeId:'2MA01',resposta:bank.find(a=>a.id==='2MA01').respostaCorreta,requestId:randomUUID()});
      assert.equal(answer.body.xpGanho,0); assert.equal((await stranger.request('/api/me')).body.aluno.xpTotal,before);
      assert.equal((await stranger.request('/api/trilhas?ano=2')).body.trilhas.find(t=>t.subject==='Matemática').completed,5);
    });
    await t.test('verificação obrigatória bloqueia a entrada até a confirmação e rejeita link vencido', async () => {
      process.env.REQUIRE_EMAIL_VERIFICATION='true'; const pending=client();
      try {
        const account={nome:'Conta Pendente',email:'pendente@example.test',senha:'senha-local-pendente',ano:9};
        const created=await pending.request('/api/auth/register','POST',account); assert.equal(created.status,201); assert.equal(created.body.verificacaoPendente,true); assert.equal(pending.cookies.size,0);
        assert.equal((await pending.request('/api/auth/login','POST',{email:account.email,senha:account.senha})).status,403);
        const verification=mail.find(m=>m.to===account.email),token=new URLSearchParams(verification.text.match(/#([^\s]+)/)[1]).get('token');
        await pool.query("UPDATE account_tokens SET expires_at=NOW()-INTERVAL '1 minute'");
        assert.equal((await pending.request('/api/auth/verify-email','POST',{token})).status,400);
      } finally { process.env.REQUIRE_EMAIL_VERIFICATION='false'; }
    });
    await t.test('autenticação recusa solicitações excessivas', async () => {
      let limited=false; for(let i=0;i<25;i++)if((await student.request('/api/auth/login','POST',{email:'fake@example.test',senha:'incorreta'})).status===429){limited=true;break;} assert.equal(limited,true);
    });
  } finally {
    if(server)await new Promise(resolve=>server.close(resolve)); await pool.end(); await new Promise(resolve=>mock.close(resolve));
    assert.match(schema,/^gie_test_[a-f0-9]{16}$/); await admin.query(`DROP SCHEMA ${schema} CASCADE`); await admin.end();
  }
});
