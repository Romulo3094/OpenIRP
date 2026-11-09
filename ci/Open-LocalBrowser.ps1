# Shared local launcher. Windows resolves the user's default HTTPS browser.
function Open-LocalBrowser {
    param([Parameter(Mandatory)][Uri]$Url, [switch]$NoBrowser)
    if ($NoBrowser) { return }
    if (!$Url.IsAbsoluteUri -or $Url.Scheme -ne 'https' -or !$Url.IsLoopback -or $Url.UserInfo -or $Url.Query -or $Url.Fragment) {
        throw 'Only a local HTTPS URL without credentials, query or fragment can be opened.'
    }
    try { Start-Process -FilePath $Url.AbsoluteUri -ErrorAction Stop | Out-Null }
    catch { Write-Warning "No se pudo abrir el navegador predeterminado. Abre $($Url.AbsoluteUri) manualmente." }
}
