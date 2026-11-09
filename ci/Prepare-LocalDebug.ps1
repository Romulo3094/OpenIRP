param([switch]$Cleanup)
$ErrorActionPreference = 'Stop'
trap {
    $failure = $_
    try {
        $logRoot = Join-Path (Split-Path $PSScriptRoot -Parent) 'artifacts/vscode-direct-launch'
        New-Item -ItemType Directory -Path $logRoot -Force | Out-Null
        [IO.File]::WriteAllText((Join-Path $logRoot 'prepare-error.txt'), $failure.Exception.Message)
    } catch { }
    throw $failure
}
$repo = Split-Path $PSScriptRoot -Parent
$directory = Join-Path $repo '.openirp-data/debug'
$file = Join-Path $directory 'api.env'
if ($Cleanup) {
    if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file -Force }
    return
}
if (Get-NetTCPConnection -State Listen -LocalPort 7743 -ErrorAction SilentlyContinue) {
    throw 'El puerto 7743 ya está ocupado. Detén tu API desde su terminal antes de iniciar este perfil.'
}
$endpoint = docker context inspect --format '{{.Endpoints.docker.Host}}'
if ($LASTEXITCODE -ne 0 -or $endpoint -notlike 'npipe:*') { throw 'Se requiere Docker local de Windows.' }
$config = docker inspect openirp-postgres | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or !$config[0].State.Running) { throw 'Inicia openirp-postgres antes de F5.' }
$binding = $config[0].NetworkSettings.Ports.'5432/tcp'
if ($binding.Count -ne 1 -or $binding[0].HostIp -ne '127.0.0.1' -or $binding[0].HostPort -ne '5433') { throw 'PostgreSQL debe escuchar solo en 127.0.0.1:5433.' }
$settings = @{}
foreach ($entry in $config[0].Config.Env) { $parts = $entry.Split('=',2); $settings[$parts[0]] = $parts[1] }
if ($settings.POSTGRES_DB -ne 'openirp_dev' -or $settings.POSTGRES_USER -ne 'openirp') { throw 'Identidad de base inesperada.' }
$connection = [System.Data.Common.DbConnectionStringBuilder]::new()
$connection['Host']='127.0.0.1'; $connection['Port']='5433'; $connection['Database']='openirp_dev'; $connection['Username']='openirp'; $connection['Password']=$settings.POSTGRES_PASSWORD
# The debugger dotenv parser accepts single-quoted literal values. Refuse ambiguous input.
$value = $connection.ConnectionString
if ($value -match "['\r\n]") { throw 'La conexión contiene caracteres no admitidos por el archivo de entorno del depurador; usar el lanzador manual.' }
New-Item -ItemType Directory -Path $directory -Force | Out-Null
# Set only the DACL; Set-Acl on an inherited descriptor can require SeSecurityPrivilege.
$acl = [Security.AccessControl.DirectorySecurity]::new()
$acl.SetAccessRuleProtection($true,$false)
$sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($sid,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))
[IO.FileSystemAclExtensions]::SetAccessControl([IO.DirectoryInfo]::new($directory),$acl)
if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file -Force }
[IO.File]::WriteAllText($file, "ConnectionStrings__OpenIRP='$value'" + [Environment]::NewLine, [Text.UTF8Encoding]::new($false))
Write-Output 'Entorno privado de depuración preparado; no se aplicaron migraciones ni se crearon cuentas.'
