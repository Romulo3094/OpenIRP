// SessionStart (Claude Code y Codex): inyecta el "Estado rápido" de OpenIRP y recuerda leer el
// archivo completo antes de trabajar. Solo lectura. La salida estándar se agrega como contexto.
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { /* entrada vacía o inválida */ }
const fromMsys = p => (process.platform === 'win32' && /^\/[a-zA-Z]\//.test(p)) ? `${p[1]}:${p.slice(2)}` : p;

let root = process.env.CLAUDE_PROJECT_DIR ? fromMsys(process.env.CLAUDE_PROJECT_DIR) : '';
if (!root) {
  const cwd = input?.cwd ? fromMsys(input.cwd) : process.cwd();
  try { root = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8' }).trim(); } catch { root = cwd; }
}

const file = path.join(root, 'OpenIRP_Documentacion', 'Estado_Proyecto.md');
if (!existsSync(file)) process.exit(0);

const lines = readFileSync(file, 'utf8').split(/\r?\n/);
const start = lines.findIndex(l => l.startsWith('## Estado rápido'));
const rest = start < 0 ? [] : lines.slice(start + 1);
const end = rest.findIndex(l => l.startsWith('## '));
const resumen = (end < 0 ? rest : rest.slice(0, end)).join('\n').trim();

process.stdout.write('OpenIRP: ANTES de analizar o cambiar algo, lee completo OpenIRP_Documentacion/Estado_Proyecto.md ' +
  '(pendientes, errores conocidos, registro de sesiones). Al cerrar una sesión con cambios, actualízalo según su ' +
  'sección de mantenimiento. Estado rápido:\n\n' + resumen + '\n');
