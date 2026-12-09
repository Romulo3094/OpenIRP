<#
.SYNOPSIS
  Respalda openirp_dev y verifica su restauración completa en un PostgreSQL aislado (sin red ni volumen).
.DESCRIPTION
  1. Verifica que el destino sea openirp-postgres, 127.0.0.1:5433, base openirp_dev, dueño openirp.
  2. Captura conteos de todas las tablas (app/auth/audit) e historial de migraciones.
  3. pg_dump -Fc, copia local y SHA-256.
  4. Restaura en contenedor desechable sin puertos publicados y compara conteos.
  No modifica openirp_dev ni aplica migraciones. Salida: artifacts/<Label>-dev-<guid>/.
  El dump contiene datos privados: no compartirlo ni versionarlo.
#>
param([Parameter(Mandatory)][ValidatePattern('^[a-z0-9][a-z0-9-]{1,48}$')][string]$Label)
$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..\..')).Path
function CheckExit([string]$step) { if ($LASTEXITCODE -ne 0) { throw "$step falló (exit $LASTEXITCODE)" } }

$info = (docker inspect openirp-postgres | ConvertFrom-Json)[0]
CheckExit 'inspección de openirp-postgres'
$binding = $info.NetworkSettings.Ports.'5432/tcp'
if (!$info.State.Running -or $binding.Count -ne 1 -or $binding[0].HostIp -ne '127.0.0.1' -or $binding[0].HostPort -ne '5433') { throw 'Destino PostgreSQL local inesperado.' }
$cfg = @{}; foreach ($e in $info.Config.Env) { $p = $e.Split('=',2); $cfg[$p[0]] = $p[1] }
if ($cfg.POSTGRES_DB -ne 'openirp_dev' -or $cfg.POSTGRES_USER -ne 'openirp') { throw 'Base o propietario inesperados.' }
$image = $info.Config.Image

$countsSql = @"
SELECT jsonb_build_object(
 'tables', (SELECT jsonb_object_agg(table_schema||'.'||table_name,
   (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text::bigint)
   FROM information_schema.tables WHERE table_schema IN ('app','auth','audit') AND table_type='BASE TABLE'),
 'migrations', (SELECT jsonb_agg(migration_id ORDER BY migration_id) FROM public."__EFMigrationsHistory")
)::text;
"@
function Get-Counts([string]$container) {
    $r = docker exec $container psql -U openirp -d openirp_dev -v ON_ERROR_STOP=1 -At -c $countsSql
    CheckExit "conteos en $container"
    return ($r -join "`n").Trim()
}

$runRoot = Join-Path $repoRoot ("artifacts\$Label-dev-" + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $runRoot | Out-Null
$before = Get-Counts 'openirp-postgres'
$before | Set-Content (Join-Path $runRoot 'before-counts.json')

$tmpDump = '/tmp/openirp-backup-' + [Guid]::NewGuid().ToString('N') + '.dump'
$backup = Join-Path $runRoot "openirp_dev-before-$Label.dump"
docker exec openirp-postgres pg_dump -U openirp -d openirp_dev -Fc -f $tmpDump; CheckExit 'pg_dump'
docker cp "openirp-postgres:$tmpDump" $backup; CheckExit 'copia del respaldo'
docker exec openirp-postgres rm -f $tmpDump | Out-Null
Get-FileHash -LiteralPath $backup -Algorithm SHA256 | Select-Object Hash, Path | ConvertTo-Json | Set-Content (Join-Path $runRoot 'backup-sha256.json')

$oldPwd = $env:POSTGRES_PASSWORD
$restoreId = $null
try {
    $env:POSTGRES_PASSWORD = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
    $restoreId = docker run --rm -d --network none --name ("openirp-restore-" + [Guid]::NewGuid().ToString('N')) --label openirp.restore.check=true -e POSTGRES_USER=openirp -e POSTGRES_DB=openirp_dev -e POSTGRES_PASSWORD $image
    CheckExit 'servidor de restauración aislado'
    $ready = $false
    for ($i = 0; $i -lt 60; $i++) { docker exec $restoreId pg_isready -h 127.0.0.1 -U openirp -d openirp_dev 2>$null | Out-Null; if ($LASTEXITCODE -eq 0) { $ready = $true; break }; Start-Sleep -Milliseconds 500 }
    if (!$ready) { throw 'Servidor de restauración no disponible.' }
    docker cp $backup "${restoreId}:/tmp/backup.dump"; CheckExit 'copia al servidor aislado'
    docker exec $restoreId pg_restore -U openirp -d openirp_dev --no-owner --no-privileges --exit-on-error /tmp/backup.dump 2>&1 | Set-Content (Join-Path $runRoot 'restore.log')
    CheckExit 'pg_restore'
    $after = Get-Counts $restoreId
    if ($after -ne $before) { $after | Set-Content (Join-Path $runRoot 'restored-counts.json'); throw 'Los conteos/historial restaurados difieren del original.' }
    "Respaldo restaurado en PostgreSQL aislado ($image, --network none); conteos e historial coinciden. $(Get-Date -Format o)" | Set-Content (Join-Path $runRoot 'restore-verified.txt')
    Write-Host "RESPALDO VERIFICADO: $runRoot"
} finally {
    if ($restoreId) { docker stop --timeout 5 $restoreId | Out-Null }
    if ($null -eq $oldPwd) { Remove-Item Env:POSTGRES_PASSWORD -ErrorAction SilentlyContinue } else { $env:POSTGRES_PASSWORD = $oldPwd }
}
