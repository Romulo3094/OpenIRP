$ErrorActionPreference='Stop'
$repo=Split-Path $PSScriptRoot -Parent
$listener=Get-NetTCPConnection -State Listen -LocalPort 7744 -ErrorAction SilentlyContinue
if ($listener) {
    $owners=@($listener.OwningProcess | Select-Object -Unique)
    $expected=Join-Path $repo 'apps/web/server.mjs'
    $process=Get-CimInstance Win32_Process -Filter "ProcessId=$($owners[0])"
    if ($owners.Count -ne 1 -or $process.Name -ne 'node.exe' -or !$process.CommandLine.Contains($expected)) {
        throw 'El puerto 7744 está ocupado por otro servicio; se conserva su proceso.'
    }
    Write-Output 'OpenIRP Acceso: https://localhost:7744'
    return
}
& (Join-Path $PSScriptRoot 'Start-LocalWeb.ps1') -NoBrowser
