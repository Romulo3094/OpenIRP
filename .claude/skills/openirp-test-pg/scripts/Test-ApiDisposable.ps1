<#
.SYNOPSIS
  Ejecuta pruebas de integración de OpenIRP contra un PostgreSQL desechable (17 o 18).
.DESCRIPTION
  Crea un contenedor temporal ligado a 127.0.0.1 con contraseña aleatoria, compila Release,
  aplica migraciones, ejecuta las comprobaciones SQL existentes, corre dotnet test (opcionalmente
  filtrado), comprueba que el modelo EF no tenga cambios pendientes y retira el contenedor.
  Nunca usa los puertos habituales 5432/5433 ni la base openirp_dev.
.EXAMPLE
  ./Test-ApiDisposable.ps1 -Label workflow -Filter 'Feature=IncidentWorkflow'
.EXAMPLE
  ./Test-ApiDisposable.ps1 -Label regresion -PostgresVersion 18
.EXAMPLE
  # Probar otro checkout (p. ej. un worktree creado antes de versionar .claude/) sin copiar el script
  ./.claude/skills/openirp-test-pg/scripts/Test-ApiDisposable.ps1 -Label tema -RepoRoot ../OpenIRP-wt/tema -Port 55434
#>
param(
    [Parameter(Mandatory)][ValidatePattern('^[a-z0-9][a-z0-9-]{1,48}$')][string]$Label,
    [string]$Filter,
    [ValidateSet('17','18')][string]$PostgresVersion = '17',
    [ValidateRange(1024,65535)][int]$Port = 55433,
    [switch]$SkipBuild,
    [switch]$SkipSchemaChecks,
    # Raíz del código a probar; por defecto, el checkout que contiene este script.
    [string]$RepoRoot
)
$ErrorActionPreference = 'Stop'
$repoRoot = if ($RepoRoot) { (Resolve-Path $RepoRoot).Path } else { (Resolve-Path (Join-Path $PSScriptRoot '..\..\..\..')).Path }
if (!(Test-Path (Join-Path $repoRoot 'apps/api/OpenIRP.slnx'))) { throw "No se encontró la solución desde $repoRoot" }
if ($Port -in 5432,5433) { throw 'Puerto reservado para bases habituales.' }
if (Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue) { throw "Puerto $Port ocupado; no se toca el servicio existente." }

$runId = [Guid]::NewGuid().ToString('N')
$runRoot = Join-Path $repoRoot "artifacts\$Label-pg$PostgresVersion-$runId"
$containerName = "openirp-test-$Label-$runId"
$saved = @{ POSTGRES_PASSWORD = $env:POSTGRES_PASSWORD; ConnectionStrings__OpenIRP = $env:ConnectionStrings__OpenIRP; OPENIRP_TEST_POSTGRES = $env:OPENIRP_TEST_POSTGRES }
$containerId = $null
function CheckExit([string]$step) { if ($LASTEXITCODE -ne 0) { throw "$step falló (exit $LASTEXITCODE)" } }

New-Item -ItemType Directory -Path $runRoot | Out-Null
$status = 'FAILED'
try {
    $env:POSTGRES_PASSWORD = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
    $containerId = docker run --rm -d --name $containerName --label openirp.disposable.test=true -p "127.0.0.1:${Port}:5432" -e POSTGRES_USER=openirp_test_owner -e POSTGRES_DB=openirp_test_schema -e POSTGRES_PASSWORD "postgres:$PostgresVersion"
    CheckExit "contenedor PostgreSQL $PostgresVersion"
    $ready = $false
    for ($i = 0; $i -lt 60; $i++) {
        docker exec $containerId pg_isready -h 127.0.0.1 -U openirp_test_owner -d openirp_test_schema 2>$null | Out-Null
        if ($LASTEXITCODE -eq 0) { $ready = $true; break }
        Start-Sleep -Milliseconds 500
    }
    if (!$ready) { throw 'PostgreSQL desechable no quedó disponible.' }
    $env:ConnectionStrings__OpenIRP = "Host=127.0.0.1;Port=$Port;Database=openirp_test_schema;Username=openirp_test_owner;Password=$env:POSTGRES_PASSWORD"
    $env:OPENIRP_TEST_POSTGRES = "Host=127.0.0.1;Port=$Port;Database=postgres;Username=openirp_test_owner;Password=$env:POSTGRES_PASSWORD"
    Push-Location $repoRoot
    try {
        if (!$SkipBuild) { dotnet build apps/api/OpenIRP.slnx --configuration Release; CheckExit 'build Release' }
        dotnet ef database update --project apps/api/OpenIRP.Infrastructure --startup-project apps/api/OpenIRP.Api --configuration Release --no-build
        CheckExit 'migraciones'
        if (!$SkipSchemaChecks) {
            docker cp ci/verify-identity-schema.sql "${containerId}:/tmp/verify-identity-schema.sql"; CheckExit 'copia SQL'
            docker exec $containerId psql -U openirp_test_owner -d openirp_test_schema -v ON_ERROR_STOP=1 -f /tmp/verify-identity-schema.sql
            CheckExit 'comprobaciones SQL de esquema'
        }
        $testArgs = @('test','apps/api/OpenIRP.IntegrationTests','--configuration','Release','--no-build','--logger',"trx;LogFileName=$Label-pg$PostgresVersion.trx",'--results-directory',$runRoot)
        if ($Filter) { $testArgs += @('--filter', $Filter) }
        & dotnet @testArgs
        CheckExit "pruebas de integración PG$PostgresVersion"
        dotnet ef migrations has-pending-model-changes --project apps/api/OpenIRP.Infrastructure --startup-project apps/api/OpenIRP.Api --configuration Release --no-build
        CheckExit 'consistencia del modelo EF'
        $status = 'PASSED'
    } finally { Pop-Location }
} finally {
    if ($containerId) {
        $ownLabel = docker inspect --format '{{index .Config.Labels "openirp.disposable.test"}}' $containerId 2>$null
        if ($ownLabel -eq 'true') { docker stop --timeout 5 $containerId | Out-Null }
    }
    foreach ($k in $saved.Keys) { Set-Item -Path "Env:$k" -Value $saved[$k] -ErrorAction SilentlyContinue; if ($null -eq $saved[$k]) { Remove-Item "Env:$k" -ErrorAction SilentlyContinue } }
    [ordered]@{ label = $Label; postgres = $PostgresVersion; filter = $Filter; status = $status; finishedAt = (Get-Date).ToString('o') } |
        ConvertTo-Json | Set-Content (Join-Path $runRoot 'run.json')
    Write-Host "Resultado: $status · evidencia: $runRoot"
}
