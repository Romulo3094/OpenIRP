[CmdletBinding()]
param([Parameter(Mandatory)][string]$BackupDirectory)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath($BackupDirectory)
$manifest=Get-Content -LiteralPath (Join-Path $root 'manifest.json') -Raw|ConvertFrom-Json
if($manifest.schemaVersion -ne 'openirp-app-backup-v1' -or !$manifest.apiStopped -or $manifest.files.Count -ne 2){throw 'Manifiesto no reconocido.'}
foreach($file in $manifest.files){if($file.name -notin 'database.dump','private.tar.gz' -or (Get-FileHash -LiteralPath (Join-Path $root $file.name) -Algorithm SHA256).Hash -ne $file.sha256){throw 'Respaldo alterado o archivo no permitido.'}}
function Check([string]$step){if($LASTEXITCODE -ne 0){throw "$step falló"}}
$id=[guid]::NewGuid().ToString('N');$name='openirp-restore-'+$id;$volume=$name+'-private';$container=$null
$saved=$env:POSTGRES_PASSWORD
try{
 $env:POSTGRES_PASSWORD=[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
 $container=docker run --rm -d --network none --name $name --label "openirp.restore.validation=$id" -e POSTGRES_USER=restore_owner -e POSTGRES_DB=restore_app -e POSTGRES_PASSWORD postgres:17;Check 'PG de restauración sin red'
 $ready=$false;for($n=0;$n -lt 60;$n++){docker exec $container pg_isready -h 127.0.0.1 -U restore_owner -d restore_app 2>$null|Out-Null;if($LASTEXITCODE -eq 0){$ready=$true;break};Start-Sleep -Milliseconds 250};if(!$ready){throw 'Restauración sin servidor disponible.'}
 docker cp (Join-Path $root 'database.dump') ($container+':/tmp/restore.dump');Check 'Copia del respaldo'
 docker exec $container pg_restore --no-owner --no-acl --exit-on-error -U restore_owner -d restore_app /tmp/restore.dump;Check 'Restauración SQL'
 $entries=@(docker run --rm --network none -v "${root}:/backup:ro" alpine:3.22 tar -tzf /backup/private.tar.gz);Check 'Índice del archivo'
 foreach($entry in $entries){if($entry.StartsWith('/') -or $entry.Contains('\') -or ($entry -split '/') -contains '..'){throw 'Ruta insegura en el archivo.'}}
 $types=@(docker run --rm --network none -v "${root}:/backup:ro" alpine:3.22 tar -tvzf /backup/private.tar.gz);Check 'Tipos del archivo'
 if(@($types|Where-Object {$_ -notmatch '^[-d]'}).Count){throw 'No se restauran vínculos ni archivos especiales.'}
 docker volume create --label "openirp.restore.validation=$id" $volume|Out-Null;Check 'Volumen nuevo de restauración'
 docker run --rm --network none -v "${root}:/backup:ro" -v "${volume}:/target" alpine:3.22 tar -xzf /backup/private.tar.gz -C /target;Check 'Restauración privada'
 $hashes=@(docker run --rm --network none -v "${volume}:/source:ro" alpine:3.22 sh -c 'cd /source && find . -type f -exec sha256sum {} \;');Check 'Integridad privada'
 if((@($hashes|Sort-Object)-join "`n") -cne (@($manifest.privateHashes|Sort-Object)-join "`n")){throw 'Los bytes restaurados no coinciden.'}
 $counts=docker exec $container psql -X -U restore_owner -d restore_app -At -c 'SELECT json_build_object(''organizations'',(SELECT count(*) FROM app.organizations),''incidents'',(SELECT count(*) FROM app.incidents),''evidence'',(SELECT count(*) FROM app.incident_evidence),''migrations'',(SELECT count(*) FROM public."__EFMigrationsHistory"))';Check 'Conteos restaurados'
 $actual=$counts|ConvertFrom-Json;foreach($key in @('organizations','incidents','evidence','migrations')){if($actual.$key -ne $manifest.counts.$key){throw "Conteo diferente: $key"}}
 @{status='PASSED';databaseIsolated=$true;privateBytesVerified=$true;privateVolume=$volume;counts=$actual}|ConvertTo-Json -Depth 5|Set-Content -LiteralPath (Join-Path $root ('restore-validation-'+$id+'.json')) -Encoding utf8
 Write-Output 'Restauración de base y archivos verificada sin red ni acceso a la base habitual. Volumen de ensayo conservado.'
}finally{
 if($container){$label=docker inspect --format '{{index .Config.Labels "openirp.restore.validation"}}' $container 2>$null;if($label -eq $id){docker stop --timeout 5 $container|Out-Null}}
 $env:POSTGRES_PASSWORD=$saved
}
