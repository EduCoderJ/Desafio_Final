param(
  [string]$PgHost = 'localhost',
  [int]$PgPort = 5432,
  [string]$PgUser = 'postgres',
  [string]$Database = 'gieducation'
)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$Schema = Join-Path $Root 'database/schema.sql'
if (-not (Test-Path $Schema)) { throw "Schema não encontrado: $Schema" }
if (-not (Get-Command psql -ErrorAction SilentlyContinue)) { throw 'psql não encontrado. Instale o cliente PostgreSQL e adicione sua pasta bin ao PATH.' }

Write-Host "Verificando o banco '$Database' em ${PgHost}:$PgPort..."
$exists = & psql -h $PgHost -p $PgPort -U $PgUser -d postgres -W -tAc "SELECT 1 FROM pg_database WHERE datname = '$Database'" 2>&1
if ($LASTEXITCODE -ne 0) { throw 'Não foi possível consultar o PostgreSQL. Confira serviço, host, porta, usuário e senha.' }
if (($exists | Out-String).Trim() -ne '1') {
  Write-Host "Criando o banco '$Database'..."
  & createdb -h $PgHost -p $PgPort -U $PgUser -W $Database
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao criar o banco. Confira as permissões do usuário PostgreSQL.' }
} else {
  Write-Host 'Banco já existe; nenhum dado será removido.'
}

Write-Host 'Aplicando database/schema.sql (modo sem interrupção em erro)...'
& psql -h $PgHost -p $PgPort -U $PgUser -d $Database -W -v ON_ERROR_STOP=1 -f $Schema
if ($LASTEXITCODE -ne 0) { throw 'Falha ao aplicar o schema. O PostgreSQL informou erro; confira a saída acima.' }
Write-Host 'Schema aplicado. Nenhuma tabela ou registro foi apagado por este script.'
