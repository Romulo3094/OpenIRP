param([switch]$NoBrowser)
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'Open-LocalBrowser.ps1')
Open-LocalBrowser -Url 'https://localhost:7743/swagger' -NoBrowser:$NoBrowser
Open-LocalBrowser -Url 'https://localhost:7744/' -NoBrowser:$NoBrowser
