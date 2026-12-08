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
    $serverChanged=(Get-Item -LiteralPath $expected).LastWriteTimeUtc -gt $process.CreationDate.ToUniversalTime()
    $resourcesReady=$true
    foreach($resource in @('boot.js','session-activity.js','maintenance.js','workbench.js')) {
        try {
            $response=Invoke-WebRequest ('https://127.0.0.1:7744/'+$resource) -Headers @{Host='localhost:7744'} -SkipCertificateCheck -NoProxy -TimeoutSec 3
            if($response.StatusCode -ne 200 -or $response.Headers['Content-Type'] -notmatch 'javascript'){$resourcesReady=$false;break}
        } catch {$resourcesReady=$false;break}
    }
    if(!$serverChanged -and $resourcesReady) {
        Write-Output 'OpenIRP Acceso: https://localhost:7744'
        return
    }
    Write-Output 'OpenIRP: reiniciando el frontend de este workspace para cargar recursos nuevos.'
    Stop-Process -Id $process.ProcessId
    $processExited=$false
    for($i=0;$i -lt 30;$i++){
        if(!(Get-NetTCPConnection -State Listen -LocalPort 7744 -ErrorAction SilentlyContinue)){$processExited=$true;break}
        Start-Sleep -Milliseconds 100
    }
    if(!$processExited){throw 'El frontend anterior no liberó su puerto. La API se conserva.'}
}
& (Join-Path $PSScriptRoot 'Start-LocalWeb.ps1') -NoBrowser
