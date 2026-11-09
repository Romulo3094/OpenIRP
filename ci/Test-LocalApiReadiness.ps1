[CmdletBinding()]
param([string]$ApiBaseUrl='https://localhost:7743',[switch]$RequireApi,[switch]$CheckLocalAi,[switch]$AsJson)
$ErrorActionPreference='Stop'
# Read-only local diagnostic: no services, provisioning, inference, migrations, repair or purge.
$address=$null
if(![Uri]::TryCreate($ApiBaseUrl,[UriKind]::Absolute,[ref]$address) -or $address.Scheme -ne 'https' -or $address.UserInfo -or $address.Query -or $address.Fragment -or $address.AbsolutePath -ne '/' -or $address.Host -notin @('localhost','127.0.0.1','[::1]','::1')){throw 'Use an HTTPS loopback root URL without credentials/query/fragment.'}
function ExitCheck([string]$step){if($LASTEXITCODE -ne 0){throw "$step failed"}}
$repo=Split-Path $PSScriptRoot -Parent
$sdk=(& dotnet --version);ExitCheck 'SDK inspection'
if($sdk -notmatch '^10\.'){throw 'The API requires an installed .NET10 SDK.'}
$endpoint=& docker context inspect --format '{{.Endpoints.docker.Host}}';ExitCheck 'Docker context'
if($endpoint -notmatch '^(npipe:|unix:)'){throw 'Only a local Docker endpoint is accepted.'}
$info=(& docker inspect openirp-postgres | ConvertFrom-Json)[0];ExitCheck 'Local PostgreSQL inspection'
$binding=$info.NetworkSettings.Ports.'5432/tcp'
if(!$info.State.Running -or $binding.Count -ne 1 -or $binding[0].HostIp -ne '127.0.0.1' -or $binding[0].HostPort -ne '5433'){throw 'Expected PostgreSQL bound only to127.0.0.1:5433.'}
$settings=@{};foreach($entry in $info.Config.Env){$parts=$entry.Split('=',2);$settings[$parts[0]]=$parts[1]}
if($settings.POSTGRES_DB -ne 'openirp_dev' -or $settings.POSTGRES_USER -ne 'openirp'){throw 'Unexpected development database identity.'}
# Credentials are never printed or passed on a command line.
$sql='SELECT jsonb_build_object(''version'',current_setting(''server_version''),''database'',current_database(),''role'',current_user,''migrationCount'',(SELECT count(*) FROM public."__EFMigrationsHistory"),''latestMigration'',(SELECT max(migration_id) FROM public."__EFMigrationsHistory"),''fileRecords'',(SELECT count(*) FROM app.evidence_files),''superuser'',(SELECT rolsuper FROM pg_roles WHERE rolname=current_user),''bypassRls'',(SELECT rolbypassrls FROM pg_roles WHERE rolname=current_user));'
$data=$sql | & docker exec -i openirp-postgres psql -U openirp -d openirp_dev -X -At -v ON_ERROR_STOP=1;ExitCheck 'Database metadata'
$db=($data -join "`n")|ConvertFrom-Json
$migrations=@(Get-ChildItem -LiteralPath (Join-Path $repo 'apps/api/OpenIRP.Infrastructure/Persistence/Migrations') -File | Where-Object Name -match '^\d{14}_[^.]+\.cs$' | Sort-Object Name)
$expected=[IO.Path]::GetFileNameWithoutExtension($migrations[-1].Name)
if($db.latestMigration -ne $expected -or $db.migrationCount -ne $migrations.Count){throw 'Local migration history differs from source; apply only a backed-up verified migration.'}
$api=[ordered]@{baseUrl=$address.AbsoluteUri;running=$false;openApi=$false;developmentCertificateCheckSkipped=$true}
try{
 $health=Invoke-WebRequest ($address.AbsoluteUri.TrimEnd('/')+'/api/health') -NoProxy -SkipCertificateCheck -SkipHttpErrorCheck -MaximumRedirection 0 -TimeoutSec 5;$api.running=$health.StatusCode -eq 200
 if($api.running){$spec=Invoke-WebRequest ($address.AbsoluteUri.TrimEnd('/')+'/openapi/v1.json') -NoProxy -SkipCertificateCheck -SkipHttpErrorCheck -MaximumRedirection 0 -TimeoutSec 5;$api.openApi=$spec.StatusCode -eq 200}
}catch{if($RequireApi){throw 'Local HTTPS API could not be reached.'}}
if($RequireApi -and (!$api.running -or !$api.openApi)){throw 'Local health/OpenAPI verification failed.'}
$model=[ordered]@{checked=[bool]$CheckLocalAi;approvedTag='qwen3:4b-instruct';available=$null;digestObserved=$null;inferencePerformed=$false}
if($CheckLocalAi){
 $ollama=(& docker inspect openirp-ollama | ConvertFrom-Json)[0];ExitCheck 'Local model inspection';$ports=$ollama.NetworkSettings.Ports.'11434/tcp'
 if(!$ollama.State.Running -or $ports.Count -ne 1 -or $ports[0].HostIp -ne '127.0.0.1' -or $ports[0].HostPort -ne '11435'){throw 'Unexpected model binding.'}
 $tags=Invoke-RestMethod 'http://127.0.0.1:11435/api/tags' -NoProxy -MaximumRedirection 0 -TimeoutSec 5
 $approved=@($tags.models|Where-Object {$_.name -eq 'qwen3:4b-instruct' -and $_.size -gt 1048576 -and $_.digest -match '^[0-9a-fA-F]{64}$'})
 if($approved.Count -ne 1){throw 'Approved local instruction model unavailable; no download or fallback attempted.'}
 $model.available=$true;$model.digestObserved=$approved[0].digest
}
$result=[ordered]@{checkedAtUtc=[DateTimeOffset]::UtcNow.ToString('O');diagnosisOnly=$true;dotnetSdk=$sdk;database=$db;api=$api;localAi=$model;evidenceRootDefault=(Join-Path $repo '.openirp-data/evidence');automaticPurge=$false;productionCertified=$false;productionRoleSeparationPending=[bool]($db.superuser -or $db.bypassRls)}
if($AsJson){$result|ConvertTo-Json -Depth 6}else{[PSCustomObject]$result}
