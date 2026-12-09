param(
    [switch]$Bootstrap,
    [switch]$NoBrowser,
    [ValidateSet('Development','Staging','Testing','Production')]
    [string]$EnvironmentName = $(if ($env:DOTNET_ENVIRONMENT) { $env:DOTNET_ENVIRONMENT } elseif ($env:ASPNETCORE_ENVIRONMENT) { $env:ASPNETCORE_ENVIRONMENT } else { 'Development' }),
    [string]$EvidenceRoot,
    [ValidateScript({
        $address = [Uri]$_
        $address.IsAbsoluteUri -and $address.Scheme -eq 'https' -and
        $address.Host -in @('localhost','127.0.0.1','[::1]','::1') -and
        $address.UserInfo -eq '' -and $address.AbsolutePath -eq '/' -and
        $address.Query -eq '' -and $address.Fragment -eq ''
    })]
    [string]$HttpsUrl = 'https://localhost:7743'
)
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path $PSScriptRoot -Parent
. (Join-Path $PSScriptRoot 'Open-LocalBrowser.ps1')
$previousAspNetEnvironment = $env:ASPNETCORE_ENVIRONMENT
$previousDotNetEnvironment = $env:DOTNET_ENVIRONMENT
$config = docker inspect openirp-postgres | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or !$config[0].State.Running) { throw 'Start the local openirp-postgres container first.' }
$binding = $config[0].NetworkSettings.Ports.'5432/tcp'
if ($binding.Count -ne 1 -or $binding[0].HostIp -ne '127.0.0.1' -or $binding[0].HostPort -ne '5433') {
    throw 'Expected development PostgreSQL bound only to 127.0.0.1:5433.'
}
$settings = @{}
foreach ($entry in $config[0].Config.Env) { $parts = $entry.Split('=', 2); $settings[$parts[0]] = $parts[1] }
if ($settings.POSTGRES_DB -ne 'openirp_dev' -or $settings.POSTGRES_USER -ne 'openirp') { throw 'Unexpected database identity.' }
$previousConnection = $env:ConnectionStrings__OpenIRP
$previousEnabled = $env:OPENIRP_BOOTSTRAP_ENABLED
$previousEmail = $env:OPENIRP_BOOTSTRAP_EMAIL
$previousPassword = $env:OPENIRP_BOOTSTRAP_PASSWORD
$previousEvidenceRoot = $env:EvidenceFiles__RootPath
$securePassword = $null
try {
    $env:ASPNETCORE_ENVIRONMENT = $EnvironmentName
    $env:DOTNET_ENVIRONMENT = $EnvironmentName
    $connection = [System.Data.Common.DbConnectionStringBuilder]::new()
    $connection['Host'] = '127.0.0.1'
    $connection['Port'] = '5433'
    $connection['Database'] = 'openirp_dev'
    $connection['Username'] = 'openirp'
    $connection['Password'] = $settings.POSTGRES_PASSWORD
    $env:ConnectionStrings__OpenIRP = $connection.ConnectionString
    if (!$EvidenceRoot) { $EvidenceRoot = $previousEvidenceRoot }
    if (!$EvidenceRoot) { $EvidenceRoot = Join-Path $repoRoot ".openirp-data/evidence" }
    $env:EvidenceFiles__RootPath = [IO.Path]::GetFullPath($EvidenceRoot)
    $env:OPENIRP_BOOTSTRAP_ENABLED = $null
    if ($Bootstrap) {
        $env:OPENIRP_BOOTSTRAP_EMAIL = Read-Host 'Correo del administrador verificado fuera de banda'
        $securePassword = Read-Host 'Contraseña inicial (mínimo 12 caracteres)' -AsSecureString
        $env:OPENIRP_BOOTSTRAP_PASSWORD = [System.Net.NetworkCredential]::new('', $securePassword).Password
        $env:OPENIRP_BOOTSTRAP_ENABLED = 'true'
        dotnet run --project (Join-Path $repoRoot 'apps/api/OpenIRP.Api') --no-launch-profile -- --bootstrap-platform-admin
    } else {
        # Prepare empty storage explicitly at launch; readiness itself remains read-only.
        $storageRoot=$env:EvidenceFiles__RootPath
        if($storageRoot.StartsWith('\\')){throw 'Use almacenamiento local, sin rutas UNC.'}
        $storageDirectories=@($storageRoot,(Join-Path $storageRoot 'objects'),(Join-Path $storageRoot 'staging'))
        foreach($directory in $storageDirectories){
            for($ancestor=[IO.DirectoryInfo]::new($directory);$null -ne $ancestor;$ancestor=$ancestor.Parent){
                if($ancestor.Exists -and ($ancestor.Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'El almacenamiento no admite enlaces ni puntos de reanálisis.'}
            }
        }
        foreach($directory in $storageDirectories){New-Item -ItemType Directory -Path $directory -Force|Out-Null}
        $runArguments = @('run','--project',(Join-Path $repoRoot 'apps/api/OpenIRP.Api'),'--no-launch-profile','--','--urls',$HttpsUrl)
        Write-Output 'OpenIRP API: iniciando'
        $browserOpened = $false
        & dotnet @runArguments | ForEach-Object {
            $line = [string]$_
            Write-Output $line
            if (!$browserOpened -and $line.Contains('Now listening on: ' + $HttpsUrl.TrimEnd('/'))) {
                $browserOpened = $true
                if ($EnvironmentName -ne 'Production') {
                    Open-LocalBrowser -Url ($HttpsUrl.TrimEnd('/') + '/swagger') -NoBrowser:$NoBrowser
                }
            }
        }
    }
    if ($LASTEXITCODE -ne 0) { throw "Local API command failed (exit $LASTEXITCODE)." }
} finally {
    $env:ASPNETCORE_ENVIRONMENT = $previousAspNetEnvironment
    $env:DOTNET_ENVIRONMENT = $previousDotNetEnvironment
    $env:EvidenceFiles__RootPath = $previousEvidenceRoot
    $env:ConnectionStrings__OpenIRP = $previousConnection
    $env:OPENIRP_BOOTSTRAP_ENABLED = $previousEnabled
    $env:OPENIRP_BOOTSTRAP_EMAIL = $previousEmail
    $env:OPENIRP_BOOTSTRAP_PASSWORD = $previousPassword
    if ($securePassword) { $securePassword.Dispose() }
}
