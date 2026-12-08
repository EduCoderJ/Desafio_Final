# GIEducation — configuração local no Windows (PostgreSQL + cadastro + Groq)

Este guia usa a estrutura desta revisão. O arquivo `.env` fica **na raiz do projeto**, ao lado de `package.json`, `database/` e `backend-node/`. Não coloque o `.env` dentro de `backend-node/`, `ia-python/` ou `frontend/`.

## 1. Preparar o `.env`

Abra PowerShell na raiz do projeto e confira a pasta:

```powershell
Get-Location
Test-Path .\backend-node\src\server.ts
Test-Path .\database\schema.sql
```

Os dois `Test-Path` precisam retornar `True`.

Crie o `.env` somente se ainda não existir (não sobrescreva o que já configurou):

```powershell
if (-not (Test-Path .\.env)) { Copy-Item .\.env.example .\.env }
notepad .\.env
```

Configure pelo menos estas linhas no `.env`:

```env
PORT=3000
CORS_ORIGIN=http://localhost:3000
APP_URL=http://localhost:3000
DATABASE_SSL=false
DATABASE_URL=postgresql://postgres:SENHA_URL_ENCODED@localhost:5432/gieducation
JWT_SECRET=COLE_AQUI_UM_SEGREDO_ALEATORIO_DE_64_CARACTERES_HEXADECIMAIS
REQUIRE_EMAIL_VERIFICATION=false
AI_SERVICE_URL=http://127.0.0.1:8000
AI_SERVICE_TOKEN=COLE_AQUI_UM_TOKEN_ALEATORIO_FORTE
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-20b
```

Na `DATABASE_URL`, substitua apenas o trecho `SENHA_URL_ENCODED` pela senha do usuário PostgreSQL `postgres`, codificando os caracteres reservados. Exemplos: `@` vira `%40`, `#` vira `%23`, `%` vira `%25`, `:` vira `%3A`, `/` vira `%2F` e `?` vira `%3F`. O `@localhost` que separa a senha do host permanece sem codificação. Não coloque aspas em volta dos valores.

Gere um `JWT_SECRET` local sem publicar o resultado:

```powershell
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$bytes = New-Object byte[] 32
$rng.GetBytes($bytes)
$jwt = [BitConverter]::ToString($bytes).Replace('-', '').ToLower()
$rng.Dispose()
"JWT_SECRET=$jwt"
```

Copie a linha impressa para o `.env`. Gere outro segredo independente para `AI_SERVICE_TOKEN` pelo mesmo processo e cole o valor depois de `AI_SERVICE_TOKEN=`. O `AI_SERVICE_TOKEN` deve ficar igual no `.env` usado pelos dois serviços (há apenas um `.env` na raiz).

**Não compartilhe o `.env`, senha do PostgreSQL, `JWT_SECRET`, `AI_SERVICE_TOKEN` nem `GROQ_API_KEY`.** O `.gitignore` desta revisão já ignora `.env`.

## 2. Aplicar o schema SQL

O teste `psql -h localhost` já deve conseguir autenticar no banco. Agora aplique o schema/migrações desta versão para garantir as colunas e seis tabelas usadas pelo cadastro e progresso.

Na raiz do projeto, execute:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup-postgres-local.ps1
```

Digite a senha do PostgreSQL quando o script solicitar. Ele cria o banco `gieducation` se ainda não existir e aplica `database/schema.sql` com `ON_ERROR_STOP`. O script é reaplicável e não deve ser usado contra outro banco por engano.

## 3. Instalar e validar o backend Node

Ainda na raiz:

```powershell
npm ci --prefix backend-node
npm run typecheck
```

O `typecheck` precisa terminar sem erros. Em seguida inicie o backend:

```powershell
npm run dev
```

Nesta revisão, o Node testa a conexão e as tabelas do PostgreSQL **antes** de abrir a porta 3000. A inicialização correta deve exibir duas linhas semelhantes a:

```text
PostgreSQL conectado: gieducation (usuário postgres).
GIEducation na porta 3000 — 20 questões carregadas.
```

Se aparecer `28P01`, o processo agora deve parar antes de abrir a porta. Confira: (a) `.env` na raiz, (b) `DATABASE_URL` sem senha antiga no ambiente do Windows, (c) todos os `@` da senha convertidos em `%40`, e (d) se reiniciou o processo Node depois de salvar `.env`. Não cole a senha no terminal compartilhado ou no chat.

Com o backend rodando, abra outro PowerShell e confira:

```powershell
Invoke-RestMethod http://localhost:3000/api/saude | ConvertTo-Json -Depth 5
```

O resultado esperado antes de iniciar a IA é `status: ok`, `bancoAtivo: true` e `atividadesDisponiveis: 20`. `iaServiceAtivo: false` nesse momento é normal.

## 4. Criar sua conta GIEducation

Abra `http://localhost:3000/cadastro.html` (não abra o HTML com duplo clique no Explorador; o site precisa ser servido pelo Node).

Use o e-mail que será seu identificador no sistema e escolha uma **nova senha do GIEducation**. Não use a senha do Gmail. A conta Google não é conectada automaticamente e esta versão não implementa OAuth/“Entrar com Google”.

A API atual cria perfis de estudante e exige ano escolar de 1º a 9º. Para um teste técnico local sem dados de responsável, escolha um ano entre 6º e 9º. Isso cria um perfil de estudante de teste, não uma conta administrativa. Para 1º a 5º ano, o formulário exige nome/e-mail/senha do responsável e confirmação de consentimento. Não registre uma criança sem autorização real do responsável.

Com `REQUIRE_EMAIL_VERIFICATION=false`, o cadastro local conclui e entra automaticamente. Não ative a verificação obrigatória enquanto não configurar um serviço de e-mail (`MAIL_WEBHOOK_URL`, `MAIL_WEBHOOK_TOKEN` e `APP_URL`).

Para confirmar no banco que a conta foi persistida, em outro PowerShell execute (a consulta não revela hash de senha):

```powershell
& "C:\Program Files\PostgreSQL\19\bin\psql.exe" -h localhost -U postgres -d gieducation -c "SELECT id, display_name, email, grade, created_at FROM students WHERE email='SEU_EMAIL';"
```

Substitua `SEU_EMAIL` pelo e-mail cadastrado. A linha precisa aparecer. Não consulte nem compartilhe `password_hash`.

## 5. Configurar a Groq para o Navi

1. Entre em `https://console.groq.com/keys` e crie uma API key na sua conta Groq.
2. Cole a chave somente em `GROQ_API_KEY=` no `.env` da raiz. Nunca coloque essa chave em HTML, CSS, JavaScript do frontend, GitHub ou mensagens.
3. Mantenha `GROQ_MODEL=openai/gpt-oss-20b` se esse modelo estiver disponível na sua conta. O identificador pode ser conferido na lista oficial de modelos da Groq: `https://console.groq.com/docs/models`.
4. Instale o serviço Python num segundo PowerShell:

```powershell
Set-Location .\ia-python
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

Se o PowerShell bloquear a ativação do ambiente, execute `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` e tente ativar novamente. Depois inicie o serviço Python:

```powershell
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

Deixe esse terminal aberto. `main.py` lê o `.env` da raiz automaticamente. O `AI_SERVICE_TOKEN` é o mesmo token que o Node usa para proteger a comunicação interna.

Confira em outro PowerShell:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health | ConvertTo-Json -Depth 5
Invoke-RestMethod http://localhost:3000/api/saude | ConvertTo-Json -Depth 5
```

No primeiro resultado, `provedor` informa o provedor configurado, `groq_ativo` deve ser `true` e `autenticacao_interna` deve ser `true`. Isso valida a configuração/saúde do processo, não faz uma chamada de geração ao modelo. No segundo, `iaServiceAtivo` deve ser `true`.

Para testar a chave numa chamada real ao modelo (o comando lê o token do `.env` sem imprimi-lo):

```powershell
$line = Get-Content .\.env | Where-Object { $_ -match '^AI_SERVICE_TOKEN=' } | Select-Object -First 1
$serviceToken = $line.Substring('AI_SERVICE_TOKEN='.Length).Trim()
$headers = @{ 'X-Service-Token' = $serviceToken }
$body = @{ mensagem = 'Explique frações com uma dica curta, sem dar uma resposta de exercício.'; contexto = @{ ano = '9º Ano'; disciplina = 'Matemática'; atividade = 'Frações'; pistas = '' } } | ConvertTo-Json -Depth 5
Invoke-RestMethod -Uri 'http://127.0.0.1:8000/ia/navi' -Method Post -Headers $headers -ContentType 'application/json' -Body $body | ConvertTo-Json -Depth 5
Remove-Variable line,serviceToken,headers,body
```

Para preparar a busca curricular offline, na raiz do repositório execute:

```powershell
npm run bncc:sync
```

O comando cria `data/bncc-ensino-fundamental.json` com o catálogo de habilidades do Ensino Fundamental, incluindo campos de proveniência. A sincronização exige acesso à internet à API aberta `https://api.bncc.dev/v1`. Sem cache ou acesso à API, o Navi usa somente o contexto interno da atividade e o identifica como não verificado; não inventa códigos BNCC. Consulte `docs/CHAT-NAVI-BNCC.md` para a origem dos dados, licença e comportamento de contingência.

O retorno esperado para uma chamada Groq bem-sucedida contém `ia_usada: true` e `provedor: groq`. A chamada do GPT-OSS usa `include_reasoning=false` e retorna apenas `message.content`; raciocínio interno não é enviado ao estudante. Se vier `ia_usada: false`, o serviço caiu no fallback: verifique a chave, o identificador do modelo e a saída segura do terminal Python. **O `/health` sozinho não valida a chave**, apenas informa que existe uma configuração não vazia.

## 6. Teste final de persistência

1. Cadastre a conta e confirme que ela aparece em `students`.
2. Saia e entre novamente em `http://localhost:3000/` usando o e-mail e a senha que você criou para o GIEducation.
3. Responda uma atividade.
4. Confira no PostgreSQL se foi registrada uma tentativa:

```sql
SELECT COUNT(*)
FROM activity_attempts
WHERE student_id = (SELECT id FROM students WHERE email = 'SEU_EMAIL');
```

5. Pare e reinicie o Node. Entre novamente e confira se o progresso continua salvo.

## 7. Testes automatizados (opcional, mas recomendado)

`npm run typecheck` não altera o banco. A suíte completa de integração PostgreSQL usa `TEST_DATABASE_URL` apontando para um banco separado cujo nome termine em `_test`; ela cria e remove um schema de teste próprio. **Nunca aponte `TEST_DATABASE_URL` para o banco de uso normal `gieducation`.** Consulte `docs/developer-guide.md` antes de executar os testes integrados.

## Critérios de conclusão

- [ ] Node inicia apenas depois de validar o PostgreSQL e o schema.
- [ ] `/api/saude` retorna `status: ok` e `bancoAtivo: true`.
- [ ] Cadastro cria uma linha em `students`.
- [ ] Login funciona depois de reiniciar o backend.
- [ ] Uma atividade cria registros em `activity_attempts` e o progresso permanece após reinício.
- [ ] FastAPI responde em `/health` e Node reporta `iaServiceAtivo: true`.
- [ ] O Navi responde usando Groq, sem fallback, e a chave não aparece no frontend.
