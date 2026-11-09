// Called by VS Code only after the Development API reports its HTTPS listener.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const result = spawnSync('pwsh', ['-NoProfile', '-File', fileURLToPath(new URL('./Open-DebugBrowser.ps1', import.meta.url)), ...process.argv.slice(2)], { stdio: 'inherit', windowsHide: true });
if (result.error) console.error('No se pudo abrir el navegador predeterminado.');
process.exitCode = result.status ?? 1;
