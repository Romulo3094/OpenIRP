[CmdletBinding()]
param([switch]$SkipBuild)
$ErrorActionPreference='Stop'
$repo=Split-Path $PSScriptRoot -Parent
$run=Join-Path $repo ('artifacts/docker-app-'+[guid]::NewGuid().ToString('N'))
$project='openirp-qa-'+[guid]::NewGuid().ToString('N')
New-Item -ItemType Directory -Path $run|Out-Null
$probe=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,8443)
try{$probe.Start()}catch{throw 'Puerto 8443 ocupado; el proceso existente se conserva.'}finally{$probe.Stop()}
$saved=[Environment]::GetEnvironmentVariable('OPENIRP_APP_SECRETS_DIR')
$compose=@('-p',$project,'-f',(Join-Path $repo 'infra/compose.app.yaml'))
function Check([string]$name){if($LASTEXITCODE -ne 0){throw "$name falló ($LASTEXITCODE)"}}
try{
 Push-Location $repo
 $env:OPENIRP_APP_SECRETS_DIR=Join-Path $run 'secrets'
 & (Join-Path $repo 'ci/Initialize-AppDocker.ps1') -SecretsDirectory $env:OPENIRP_APP_SECRETS_DIR
 docker compose @compose --profile tools config --quiet;Check 'Configuración'
 if(!$SkipBuild){docker compose @compose --profile tools build api web migrator *> (Join-Path $run 'build.log');Check 'Imágenes'}
 docker compose @compose up -d postgres *> (Join-Path $run 'postgres.log');Check 'PostgreSQL de prueba'
 docker compose @compose --profile tools run --rm migrator *> (Join-Path $run 'migrations.log');Check 'Migraciones solo del nuevo stack'
 docker compose @compose exec -T postgres psql -X -U openirp_owner -d openirp_app -v ON_ERROR_STOP=1 -c "SET openirp.runtime_role='openirp_runtime'" -f /ops/grant-runtime.sql *> (Join-Path $run 'grants.log');Check 'Permisos runtime'
 docker compose @compose up -d api web *> (Join-Path $run 'app.log');Check 'API y web'
 $ready=$false;for($i=0;$i -lt 80;$i++){try{$response=Invoke-WebRequest 'https://127.0.0.1:8443/api/health/ready' -Headers @{Host='localhost:8443'} -SkipCertificateCheck -NoProxy -TimeoutSec 3;if($response.StatusCode -eq 200){$ready=$true;break}}catch{};Start-Sleep -Milliseconds 300}
 if(!$ready){docker compose @compose logs --tail 40 api web *> (Join-Path $run 'failure.log');throw 'La aplicación Docker no quedó disponible.'}
 $page=Invoke-WebRequest 'https://127.0.0.1:8443/' -Headers @{Host='localhost:8443'} -SkipCertificateCheck -NoProxy
 if($page.Content -notmatch 'login-form'){throw 'No se encontró la pantalla de acceso.'}
 foreach($resource in @('boot.js','incident-search.js','incident-navigation.js','account-access.js','change-comparison.js','incident-report.js','diagnostic-messages.js','workbench.js')){
  $response=Invoke-WebRequest ('https://127.0.0.1:8443/'+$resource) -Headers @{Host='localhost:8443'} -SkipCertificateCheck -NoProxy
  if($response.StatusCode -ne 200){throw "Módulo no disponible: $resource"}
 }
 # Verify real Identity writes with the limited runtime role in this synthetic stack.
 docker compose @compose exec -T -e OPENIRP_BOOTSTRAP_ENABLED=true -e OPENIRP_BOOTSTRAP_EMAIL=qa-container@openirp.example.test -e OPENIRP_BOOTSTRAP_PASSWORD=QAOnly!Container2026 api dotnet OpenIRP.Api.dll --bootstrap-platform-admin *> (Join-Path $run 'bootstrap-synthetic.log');Check 'Bootstrap exclusivamente sintético'
 $session=[Microsoft.PowerShell.Commands.WebRequestSession]::new()
 function PostApp($path,$body){
  $csrf=Invoke-RestMethod ('https://127.0.0.1:8443/api/auth/csrf') -Headers @{Host='localhost:8443'} -WebSession $session -SkipCertificateCheck -NoProxy
  Invoke-RestMethod ('https://127.0.0.1:8443'+$path) -Method Post -ContentType 'application/json' -Headers @{Host='localhost:8443';Origin='https://localhost:8443';'X-CSRF-TOKEN'=$csrf.token} -WebSession $session -SkipCertificateCheck -NoProxy -Body ($body|ConvertTo-Json -Depth 6)
 }
 $null=PostApp '/api/auth/login' @{email='qa-container@openirp.example.test';password='QAOnly!Container2026'}
 $org=PostApp '/api/organizations' @{name='QA runtime';slug='qa-runtime';countryCode='CL';firstAdministrator=@{email='qa-org@openirp.example.test';password='QAOnly!Container2026'}}
 if(!$org.id){throw 'El rol runtime no confirmó la organización sintética.'}
 $privileges=docker compose @compose exec -T postgres psql -X -U openirp_owner -d openirp_app -At -c "SELECT NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolinherit FROM pg_roles WHERE rolname='openirp_runtime'";Check 'Privilegios'
 if(($privileges -join '').Trim() -ne 't'){throw 'Runtime privilegiado.'}
 @{status='PASSED';project=$project;database='openirp_app';runtime='openirp_runtime';mainDatabaseTouched=$false;readiness='Ready';frontend=200;syntheticBootstrapLoginOrganization=$true}|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $run 'result.json')
 Write-Output "Docker validado: $run"
}finally{
 docker compose @compose down --remove-orphans *> (Join-Path $run 'cleanup.log')
 [Environment]::SetEnvironmentVariable('OPENIRP_APP_SECRETS_DIR',$saved)
 Pop-Location
 Write-Output 'Retirados únicamente los contenedores de prueba; volúmenes conservados. No se modificó openirp_dev.'
}
