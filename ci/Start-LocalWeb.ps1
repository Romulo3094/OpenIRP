param([ValidateRange(1024,65535)][int]$Port = 7744, [string]$ApiBaseUrl = 'https://localhost:7743', [switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Open-LocalBrowser.ps1')
$apiAddress=$null
if (![Uri]::TryCreate($ApiBaseUrl,[UriKind]::Absolute,[ref]$apiAddress) -or $apiAddress.Scheme -ne 'https' -or $apiAddress.Host -ne 'localhost' -or $apiAddress.UserInfo -or $apiAddress.AbsolutePath -ne '/' -or $apiAddress.Query -or $apiAddress.Fragment) { throw 'La API debe usar una URL raíz HTTPS de localhost.' }
if ($Port -eq $apiAddress.Port) { throw 'Los puertos web y API deben ser diferentes.' }
$cert = Get-ChildItem Cert:\CurrentUser\My | Where-Object {
    $_.HasPrivateKey -and $_.NotAfter -gt (Get-Date) -and $_.NotBefore -lt (Get-Date) -and
    ($_.Extensions | Where-Object { $_.Oid.Value -eq '1.3.6.1.4.1.311.84.1.1' })
} | Sort-Object NotAfter -Descending | Select-Object -First 1
if (-not $cert) { throw 'Falta el certificado de desarrollo .NET. Ejecuta dotnet dev-certs https --trust y vuelve a intentar.' }
$taskTemp = Join-Path ([IO.Path]::GetTempPath()) ('openirp-web-' + [guid]::NewGuid().ToString('N'))
$names = @('OPENIRP_WEB_TLS_PFX','OPENIRP_WEB_TLS_PASSWORD','OPENIRP_WEB_TLS_CA','OPENIRP_WEB_PORT','OPENIRP_WEB_API_URL')
$saved = @{}
foreach ($name in $names) { $saved[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }
try {
    New-Item -ItemType Directory -Path $taskTemp | Out-Null
    # Restrict the temporary private key to this user before writing it.
    $acl = [Security.AccessControl.DirectorySecurity]::new()
    $acl.SetAccessRuleProtection($true, $false)
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent().User
    $rule = [Security.AccessControl.FileSystemAccessRule]::new($identity, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow')
    $acl.SetAccessRule($rule)
    [IO.FileSystemAclExtensions]::SetAccessControl([IO.DirectoryInfo]::new($taskTemp), $acl)
    $env:OPENIRP_WEB_TLS_PASSWORD = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
    $env:OPENIRP_WEB_TLS_PFX = Join-Path $taskTemp 'localhost.pfx'
    $env:OPENIRP_WEB_TLS_CA = Join-Path $taskTemp 'localhost.pem'
    $env:OPENIRP_WEB_PORT = [string]$Port
    $env:OPENIRP_WEB_API_URL = $apiAddress.AbsoluteUri
    [IO.File]::WriteAllBytes($env:OPENIRP_WEB_TLS_PFX, $cert.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx, $env:OPENIRP_WEB_TLS_PASSWORD))
    [IO.File]::WriteAllText($env:OPENIRP_WEB_TLS_CA, $cert.ExportCertificatePem())
    $repoRoot = Split-Path $PSScriptRoot -Parent
    Write-Output 'OpenIRP Web: iniciando'
    $browserOpened = $false
    & node (Join-Path $repoRoot 'apps/web/server.mjs') | ForEach-Object {
        $line = [string]$_
        Write-Output $line
        if (!$browserOpened -and $line -eq "OpenIRP Acceso: https://localhost:$Port") {
            $browserOpened = $true
            Open-LocalBrowser -Url "https://localhost:$Port/" -NoBrowser:$NoBrowser
        }
    }
    if ($LASTEXITCODE -ne 0) { throw 'El servidor web finalizó con error.' }
} finally {
    foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name, $saved[$name], 'Process') }
    # Delete only the explicitly created files and then the empty temporary directory.
    foreach ($file in @('localhost.pfx','localhost.pem')) {
        $path = Join-Path $taskTemp $file
        if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Force }
    }
    if (Test-Path -LiteralPath $taskTemp) { Remove-Item -LiteralPath $taskTemp -Force }
}
