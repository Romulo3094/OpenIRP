[CmdletBinding()]
param([string]$ProjectName='openirp-app',[Parameter(Mandatory)][string]$OutputDirectory)
$ErrorActionPreference='Stop'
if($ProjectName -notmatch '^openirp-(app|qa-[a-f0-9]{32})$'){throw 'Solo se permite el stack de aplicación explícito.'}
$target=[IO.Path]::GetFullPath($OutputDirectory)
if(Test-Path -LiteralPath $target){throw 'El destino ya existe; se conserva.'}
function Check([string]$step){if($LASTEXITCODE -ne 0){throw "$step falló"}}
$running=@(docker ps --filter "label=com.docker.compose.project=$ProjectName" --format '{{.Label "com.docker.compose.service"}}');Check 'Estado del stack'
if(@($running|Where-Object {$_ -ne 'postgres'}).Count){throw 'Detén API, web e IA antes del respaldo coordinado. No se detienen automáticamente.'}
$database=@(docker ps --filter "label=com.docker.compose.project=$ProjectName" --filter label=com.docker.compose.service=postgres --format '{{.ID}}');Check 'PostgreSQL'
if($database.Count -ne 1){throw 'Debe estar activo únicamente PostgreSQL del stack indicado.'}
$volume=$ProjectName+'_app_private'
$label=docker volume inspect --format '{{index .Labels "com.docker.compose.project"}}' $volume;Check 'Volumen privado'
if($label -ne $ProjectName){throw 'El volumen no pertenece al stack.'}
New-Item -ItemType Directory -Path $target|Out-Null
if($IsWindows){$acl=[Security.AccessControl.DirectorySecurity]::new();$acl.SetAccessRuleProtection($true,$false);foreach($sid in @([Security.Principal.WindowsIdentity]::GetCurrent().User,[Security.Principal.SecurityIdentifier]::new('S-1-5-18'))){$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($sid,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))};Set-Acl -LiteralPath $target -AclObject $acl}
$dump='/tmp/openirp-backup-'+[guid]::NewGuid().ToString('N')+'.dump'
docker exec $database[0] pg_dump -Fc -U openirp_owner -d openirp_app -f $dump;Check 'Dump'
docker cp ($database[0]+':'+$dump) (Join-Path $target 'database.dump');Check 'Copia del dump'
docker run --rm --network none -v "${volume}:/source:ro" -v "${target}:/backup" alpine:3.22 tar -czf /backup/private.tar.gz -C /source .;Check 'Archivos privados'
$hashes=@(docker run --rm --network none -v "${volume}:/source:ro" alpine:3.22 sh -c 'cd /source && find . -type f -exec sha256sum {} \;');Check 'Hashes de archivos'
$counts=docker exec $database[0] psql -X -U openirp_owner -d openirp_app -At -c 'SELECT json_build_object(''organizations'',(SELECT count(*) FROM app.organizations),''incidents'',(SELECT count(*) FROM app.incidents),''evidence'',(SELECT count(*) FROM app.incident_evidence),''migrations'',(SELECT count(*) FROM public."__EFMigrationsHistory"))';Check 'Metadatos'
$files=@();foreach($name in @('database.dump','private.tar.gz')){$file=Join-Path $target $name;$files+=@{name=$name;sha256=(Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash;bytes=(Get-Item -LiteralPath $file).Length}}
@{schemaVersion='openirp-app-backup-v1';project=$ProjectName;apiStopped=$true;createdAt=[DateTimeOffset]::UtcNow.ToString('o');counts=($counts|ConvertFrom-Json);privateHashes=$hashes;files=$files}|ConvertTo-Json -Depth 8|Set-Content -LiteralPath (Join-Path $target 'manifest.json') -Encoding utf8
Write-Output 'Respaldo coordinado creado. Conserva toda la carpeta en almacenamiento privado; la restauración debe ensayarse por separado.'
