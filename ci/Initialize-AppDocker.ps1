[CmdletBinding()]
param([string]$SecretsDirectory)
$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Split-Path $PSScriptRoot -Parent))
if(!$SecretsDirectory){$SecretsDirectory=Join-Path $repo 'infra/secrets/app'}
$target=[IO.Path]::GetFullPath($SecretsDirectory)
if(!$target.StartsWith($repo+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){throw 'La carpeta de secretos debe estar dentro del workspace.'}
if((Test-Path -LiteralPath $target) -and @(Get-ChildItem -LiteralPath $target -Force).Count){throw 'La carpeta ya tiene contenido; no se sobrescriben secretos ni certificados.'}
& git -C $repo check-ignore --quiet -- ($target+[IO.Path]::DirectorySeparatorChar+'probe-secret')
if($LASTEXITCODE -ne 0){throw 'La carpeta de secretos debe estar excluida por Git antes de crear archivos.'}
New-Item -ItemType Directory -Path $target -Force | Out-Null
if($IsWindows){
 $acl=[Security.AccessControl.DirectorySecurity]::new();$acl.SetAccessRuleProtection($true,$false)
 $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User
 $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($sid,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))
 $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.SecurityIdentifier]::new('S-1-5-18'),'FullControl','ContainerInherit,ObjectInherit','None','Allow'))
 Set-Acl -LiteralPath $target -AclObject $acl
}
function Secret([string]$name,[string]$value){[IO.File]::WriteAllText((Join-Path $target $name),$value,[Text.UTF8Encoding]::new($false))}
$owner=[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
$runtime=[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
$tlsPassword=[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
Secret 'db_owner_password' $owner;Secret 'db_runtime_password' $runtime;Secret 'tls_password' $tlsPassword
Secret 'owner_connection' "Host=postgres;Port=5432;Database=openirp_app;Username=openirp_owner;Password=$owner"
Secret 'runtime_connection' "Host=postgres;Port=5432;Database=openirp_app;Username=openirp_runtime;Password=$runtime"
$rsa=[Security.Cryptography.RSA]::Create(2048)
try{
 $request=[Security.Cryptography.X509Certificates.CertificateRequest]::new('CN=localhost',$rsa,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)
 $san=[Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new();$san.AddDnsName('localhost');$san.AddIpAddress([Net.IPAddress]::Loopback);$request.CertificateExtensions.Add($san.Build())
 $cert=$request.CreateSelfSigned([DateTimeOffset]::UtcNow.AddMinutes(-5),[DateTimeOffset]::UtcNow.AddYears(1))
 try{[IO.File]::WriteAllBytes((Join-Path $target 'server.pfx'),$cert.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx,$tlsPassword));Secret 'server.pem' $cert.ExportCertificatePem()}finally{$cert.Dispose()}
}finally{$rsa.Dispose();$owner=$runtime=$tlsPassword=$null}
Write-Output 'Secretos nuevos y certificado local creados. No se modificaron almacenes de confianza, cuentas de aplicación ni bases de datos.'
