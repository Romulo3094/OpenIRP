[CmdletBinding()]
param([switch]$SkipBuild,[switch]$KeepRunning,[int]$Port=55437)
$ErrorActionPreference='Stop'
$repo=Split-Path $PSScriptRoot -Parent
$run=Join-Path $repo ('artifacts/browser-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $run | Out-Null
function Check([string]$step){if($LASTEXITCODE -ne 0){throw "$step falló ($LASTEXITCODE)."}}
foreach($busy in @($Port,8644,8645)){
 $probe=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,$busy)
 try{$probe.Start()}catch{throw "Puerto de pruebas $busy ocupado; se conserva el proceso."}finally{$probe.Stop()}
}
$endpoint=docker context inspect --format '{{.Endpoints.docker.Host}}';Check 'Docker local'
if($endpoint -notmatch '^(npipe:|unix:)'){throw 'Solo se permite Docker local.'}
$names=@('POSTGRES_PASSWORD','ConnectionStrings__OpenIRP','ASPNETCORE_ENVIRONMENT','ASPNETCORE_URLS','LocalAI__Enabled','EvidenceFiles__RootPath','DataProtection__KeysPath','OPENIRP_BOOTSTRAP_ENABLED','OPENIRP_BOOTSTRAP_EMAIL','OPENIRP_BOOTSTRAP_PASSWORD','OPENIRP_WEB_TLS_PFX','OPENIRP_WEB_TLS_CA','OPENIRP_WEB_TLS_PASSWORD','OPENIRP_WEB_PORT','OPENIRP_WEB_API_URL','OPENIRP_E2E_FIXTURE','Kestrel__Certificates__Default__Path','Kestrel__Certificates__Default__Password','Logging__LogLevel__Default')
$saved=@{};foreach($name in $names){$saved[$name]=[Environment]::GetEnvironmentVariable($name)}
$container=$null;$api=$null;$web=$null
function StartOwned($file,$arguments,$label){
 $options=@{FilePath=$file;ArgumentList=$arguments;WorkingDirectory=$repo;PassThru=$true;RedirectStandardOutput=(Join-Path $run "$label.log");RedirectStandardError=(Join-Path $run "$label.err.log")}
 if($IsWindows){$options.WindowStyle='Hidden'}
 Start-Process @options
}
try{
 Push-Location $repo
 if(!$SkipBuild){dotnet build apps/api/OpenIRP.slnx -c Release *> (Join-Path $run 'build.log');Check 'Build'}
 $env:POSTGRES_PASSWORD=[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
 $database='openirp_test_browser_'+[guid]::NewGuid().ToString('N')
 $container=docker run --rm -d --name $database --label openirp.browser.fixture=true -p "127.0.0.1:${Port}:5432" -e POSTGRES_USER=openirp_test_owner -e "POSTGRES_DB=$database" -e POSTGRES_PASSWORD postgres:17;Check 'PostgreSQL temporal'
 $ready=$false;for($i=0;$i -lt 60;$i++){docker exec $container pg_isready -h 127.0.0.1 -U openirp_test_owner -d $database 2>$null|Out-Null;if($LASTEXITCODE -eq 0){$ready=$true;break};Start-Sleep -Milliseconds 250};if(!$ready){throw 'PostgreSQL no disponible.'}
 $env:ConnectionStrings__OpenIRP="Host=127.0.0.1;Port=$Port;Database=$database;Username=openirp_test_owner;Password=$env:POSTGRES_PASSWORD"
 $env:ASPNETCORE_ENVIRONMENT='Testing';$env:ASPNETCORE_URLS='https://localhost:8645';$env:LocalAI__Enabled='false';$env:Logging__LogLevel__Default='Warning'
 $env:EvidenceFiles__RootPath=Join-Path $run 'private-evidence';$env:DataProtection__KeysPath=Join-Path $run 'private-keys'
 foreach($path in @($env:DataProtection__KeysPath,(Join-Path $env:EvidenceFiles__RootPath 'objects'),(Join-Path $env:EvidenceFiles__RootPath 'staging'))){New-Item -ItemType Directory -Path $path -Force|Out-Null}
 dotnet ef database update --project apps/api/OpenIRP.Infrastructure --startup-project apps/api/OpenIRP.Api --configuration Release --no-build *> (Join-Path $run 'migrations.log');Check 'Migración temporal'
 $env:OPENIRP_BOOTSTRAP_ENABLED='true';$env:OPENIRP_BOOTSTRAP_EMAIL='qa-platform@openirp.example.test';$env:OPENIRP_BOOTSTRAP_PASSWORD='QAOnly!Frontend2026'
 dotnet apps/api/OpenIRP.Api/bin/Release/net10.0/OpenIRP.Api.dll --bootstrap-platform-admin *> (Join-Path $run 'bootstrap.log');Check 'Bootstrap sintético'
 $env:OPENIRP_BOOTSTRAP_ENABLED=$null;$env:OPENIRP_BOOTSTRAP_EMAIL=$null;$env:OPENIRP_BOOTSTRAP_PASSWORD=$null
 $rsa=[Security.Cryptography.RSA]::Create(2048)
 try{$request=[Security.Cryptography.X509Certificates.CertificateRequest]::new('CN=localhost',$rsa,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1);$san=[Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new();$san.AddDnsName('localhost');$san.AddIpAddress([Net.IPAddress]::Loopback);$request.CertificateExtensions.Add($san.Build());$cert=$request.CreateSelfSigned([DateTimeOffset]::UtcNow.AddMinutes(-1),[DateTimeOffset]::UtcNow.AddHours(2));$tls=[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32));$pfx=Join-Path $run 'temporary.pfx';$pem=Join-Path $run 'temporary.pem';[IO.File]::WriteAllBytes($pfx,$cert.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx,$tls));[IO.File]::WriteAllText($pem,$cert.ExportCertificatePem());$cert.Dispose()}finally{$rsa.Dispose()}
 $env:Kestrel__Certificates__Default__Path=$pfx;$env:Kestrel__Certificates__Default__Password=$tls
 $api=StartOwned 'dotnet' @((Join-Path $repo 'apps/api/OpenIRP.Api/bin/Release/net10.0/OpenIRP.Api.dll')) 'api'
 $ready=$false;for($i=0;$i -lt 80;$i++){if($api.HasExited){throw 'API temporal finalizó.'};try{$r=Invoke-WebRequest 'https://127.0.0.1:8645/api/health/ready' -SkipCertificateCheck -NoProxy -TimeoutSec 2;if($r.StatusCode -eq 200){$ready=$true;break}}catch{};Start-Sleep -Milliseconds 250};if(!$ready){throw 'API temporal no disponible.'}
 $base='https://127.0.0.1:8645'
 function Post($session,$path,$body){$csrf=Invoke-RestMethod ($base+'/api/auth/csrf') -WebSession $session -SkipCertificateCheck -NoProxy;Invoke-RestMethod ($base+$path) -Method Post -ContentType 'application/json; charset=utf-8' -Headers @{'X-CSRF-TOKEN'=$csrf.token} -Body ($body|ConvertTo-Json -Depth 10) -WebSession $session -SkipCertificateCheck -NoProxy}
 $platform=[Microsoft.PowerShell.Commands.WebRequestSession]::new();$null=Post $platform '/api/auth/login' @{email='qa-platform@openirp.example.test';password='QAOnly!Frontend2026'}
 $org=Post $platform '/api/organizations' @{name='QA · Equipo de navegador';slug='qa-browser';countryCode='CL';firstAdministrator=@{email='qa-admin@openirp.example.test';password='QAOnly!Frontend2026'}}
 $other=Post $platform '/api/organizations' @{name='QA · Organización ajena';slug='qa-other';countryCode='CL';firstAdministrator=@{email='qa-other@openirp.example.test';password='QAOnly!Frontend2026'}}
 $admin=[Microsoft.PowerShell.Commands.WebRequestSession]::new();$null=Post $admin '/api/auth/login' @{email='qa-admin@openirp.example.test';password='QAOnly!Frontend2026'}
 $categories=Invoke-RestMethod ($base+'/api/catalogs/incident-categories?skip=0&limit=100') -WebSession $admin -SkipCertificateCheck -NoProxy
 function Put($session,$path,$body){$csrf=Invoke-RestMethod ($base+'/api/auth/csrf') -WebSession $session -SkipCertificateCheck -NoProxy;Invoke-RestMethod ($base+$path) -Method Put -ContentType 'application/json; charset=utf-8' -Headers @{'X-CSRF-TOKEN'=$csrf.token} -Body ($body|ConvertTo-Json -Depth 12) -WebSession $session -SkipCertificateCheck -NoProxy}
 function Publish($session,$root,$draft){$review=Post $session "$root/$($draft.playbook.id)/versions/$($draft.versionId)/review-requests" @{reason='Revisión sintética';expectedRevision=$draft.playbook.revision};Put $session "$root/$($draft.playbook.id)/versions/$($draft.versionId)/review-requests/$($review.reviewRequestId)" @{publish=$true;selfApproval=$true;selfApprovalJustification='Revisión propia explícita de laboratorio';reason='Publicación de prueba';expectedRevision=$review.playbook.revision}}
 $draftRoot="/api/organizations/$($org.id)/playbooks"
 $content=@{title='Comparación versionada de laboratorio';categoryId=$categories.items[0].id;objective='Verificar diferencias';instructions='No ejecutar acciones reales.';steps=@(@{code='VERIFY';position=1;phase='Identificación';instructions='Instrucción original';isRequired=$true;requiresApproval=$false;requiresEvidence=$false});dependencies=@();requirements=@()}
 $v1=Publish $admin $draftRoot (Post $admin $draftRoot @{content=$content})
 $v2=Post $admin "$draftRoot/$($v1.playbook.id)/versions" @{sourceVersionId=$v1.versionId;expectedRevision=$v1.playbook.revision;reason='Versión sintética para comparar'}
 $content.steps[0].instructions='Instrucción revisada';$content.steps[0].requiresApproval=$true;$content.steps[0].controls=@(@{text='Comprobar la identidad del titular';beforeAction='restituir el acceso';source='Fuente sintética';terms=@('identidad')})
 for($n=2;$n -le 14;$n++){$content.steps+=@{code=('QA'+$n.ToString('D2'));position=$n;phase='Identificación';instructions='Paso adicional sintético para revisar paginación y cabeceras. No ejecutar acciones reales.';isRequired=$false;requiresApproval=$false;requiresEvidence=$false}}
 $v2=Put $admin "$draftRoot/$($v2.playbook.id)/draft" @{content=$content;expectedRevision=$v2.playbook.revision;reason='Actualizar instrucciones y aprobación en la fixture'}
 $v2=Publish $admin $draftRoot $v2
 $incident=Post $admin "/api/organizations/$($org.id)/incidents" @{categoryId=$categories.items[0].id;title='Objetivo fuera de página';description='Caso sintético para comprobar filtros y desconocidos.'}
 for($n=1;$n -le 50;$n++){$null=Post $admin "/api/organizations/$($org.id)/incidents" @{categoryId=$categories.items[0].id;title="QA · Consulta $n";description='Caso sintético de paginación.'}}
 for($n=1;$n -le 12;$n++){$null=Post $admin "/api/organizations/$($org.id)/assets" @{name=('QA · Activo '+$n.ToString('D2'));kind='Workstation';criticality='Low';description='Activo exclusivamente sintético para revisión de tablas.'}}
 for($n=1;$n -le 6;$n++){$null=Post $platform '/api/catalogs/incident-categories' @{code=('QA_TABLE_'+$n.ToString('D2'));name=('QA · Categoría '+$n.ToString('D2'));category='QA';description='Categoría exclusivamente sintética para revisión de tablas.'}}
 $invitationId=[guid]::NewGuid().ToString()
 $invitationSql="INSERT INTO app.organization_invitations(id,organization_id,invited_by_user_id,email,normalized_email,role,token_hash,status,revision,expires_at) SELECT '$invitationId','$($org.id)',id,'invited@openirp.example.test','INVITED@OPENIRP.EXAMPLE.TEST',0,repeat('0',64),'PENDING',1,now()+interval '24 hours' FROM auth.asp_net_users WHERE email='qa-admin@openirp.example.test'"
 docker exec $container psql -X -U openirp_test_owner -d $database -v ON_ERROR_STOP=1 -c $invitationSql *> (Join-Path $run 'invitation-fixture.log');Check 'Invitación exclusivamente sintética sin envío'
 $acceptId=[guid]::NewGuid().ToString();$acceptToken=[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)).TrimEnd('=').Replace('+','-').Replace('/','_')
 $acceptHash=[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($acceptToken)))
 $acceptSql="INSERT INTO app.organization_invitations(id,organization_id,invited_by_user_id,email,normalized_email,role,token_hash,status,revision,expires_at) SELECT '$acceptId','$($org.id)',id,'accept@openirp.example.test','ACCEPT@OPENIRP.EXAMPLE.TEST',2,'$acceptHash','PENDING',1,now()+interval '24 hours' FROM auth.asp_net_users WHERE email='qa-admin@openirp.example.test'"
 docker exec $container psql -X -U openirp_test_owner -d $database -v ON_ERROR_STOP=1 -c $acceptSql *> (Join-Path $run 'accept-fixture.log');Check 'Enlace de invitación solo para fixture'
 $env:OPENIRP_WEB_TLS_PFX=$pfx;$env:OPENIRP_WEB_TLS_CA=$pem;$env:OPENIRP_WEB_TLS_PASSWORD=$tls;$env:OPENIRP_WEB_PORT='8644';$env:OPENIRP_WEB_API_URL='https://localhost:8645'
 $web=StartOwned 'node' @((Join-Path $repo 'apps/web/server.mjs')) 'web'
 $ready=$false;for($i=0;$i -lt 60;$i++){if($web.HasExited){throw 'Gateway temporal finalizó.'};try{$r=Invoke-WebRequest 'https://127.0.0.1:8644/boot.js' -Headers @{Host='localhost:8644'} -SkipCertificateCheck -NoProxy -TimeoutSec 2;if($r.StatusCode -eq 200){$ready=$true;break}}catch{};Start-Sleep -Milliseconds 200};if(!$ready){throw 'Gateway temporal no disponible.'}
 $env:OPENIRP_E2E_FIXTURE=Join-Path $run 'fixture.json'
 @{url='https://localhost:8644';database=$database;artifacts=$run;organization=$org.id;otherOrganization=$other.id;incident=$incident.id;playbook=$v2.playbook.id;playbookTitle=$content.title;acceptInvitation=$acceptId;acceptToken=$acceptToken}|ConvertTo-Json|Set-Content -LiteralPath $env:OPENIRP_E2E_FIXTURE -Encoding utf8
 if($KeepRunning){Write-Output "Fixture preparada: $run. Crear stop.txt en esa carpeta para terminar.";while(!(Test-Path (Join-Path $run 'stop.txt'))){Start-Sleep -Milliseconds 300}}
 else{npm --prefix apps/web/e2e test;Check 'Recorridos de navegador'}
}finally{
 foreach($process in @($web,$api)){if($process -and !$process.HasExited){Stop-Process -Id $process.Id;$process.WaitForExit()}}
 if($container){$owned=docker inspect --format '{{index .Config.Labels "openirp.browser.fixture"}}' $container 2>$null;if($owned -eq 'true'){docker stop --timeout 5 $container|Out-Null}}
 foreach($name in $names){[Environment]::SetEnvironmentVariable($name,$saved[$name])}
 if($pfx -and (Test-Path -LiteralPath $pfx)){Remove-Item -LiteralPath $pfx -Force};if($pem -and (Test-Path -LiteralPath $pem)){Remove-Item -LiteralPath $pem -Force}
 Pop-Location
 Write-Output "Fixture retirada; evidencia: $run"
}
