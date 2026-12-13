// Control de registro de cambios en OpenIRP_Documentacion/Estado_Proyecto.md (Claude Code y Codex).
//   node registro-cambios.mjs post  -> PostToolUse: anota los archivos editados
//        Claude Code: Write|Edit|NotebookEdit (tool_input.file_path / notebook_path)
//        Codex:       apply_patch (rutas dentro del parche en tool_input.command)
//   node registro-cambios.mjs stop  -> Stop: si hay cambios sin registrar, pide registrarlos antes de terminar
// Editar Estado_Proyecto.md limpia la lista. Solo considera archivos dentro del proyecto.
// Grafo: si se editó código, post deja .claude/.grafo-pendiente y stop lanza actualizar-grafo.mjs desacoplado
// (graphify update, solo AST), sin bloquear la respuesta.
import { readFileSync, writeFileSync, existsSync, rmSync, mkdirSync } from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Extensiones que alteran la estructura de código del grafo (la documentación la actualiza /graphify --update).
const CODIGO = new Set(['.cs', '.csproj', '.slnx', '.props', '.targets', '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx',
  '.css', '.html', '.ps1', '.psm1', '.sh', '.py', '.sql', '.yaml', '.yml', '.json', '.toml']);

const mode = process.argv[2];
let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { /* entrada vacía o inválida */ }

// Git Bash puede entregar rutas estilo /d/carpeta; convertirlas a D:/carpeta en Windows.
const fromMsys = p => (process.platform === 'win32' && /^\/[a-zA-Z]\//.test(p)) ? `${p[1]}:${p.slice(2)}` : p;

// Raíz: CLAUDE_PROJECT_DIR (Claude Code); si no, la raíz Git del cwd de la sesión (Codex, worktrees).
function projectRoot() {
  if (process.env.CLAUDE_PROJECT_DIR) return path.resolve(fromMsys(process.env.CLAUDE_PROJECT_DIR));
  const cwd = input?.cwd ? fromMsys(input.cwd) : process.cwd();
  try {
    return path.resolve(execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8' }).trim());
  } catch { return path.resolve(cwd); }
}

const root = projectRoot();
const marker = path.join(root, '.claude', '.cambios-sin-registrar');
const grafoPendiente = path.join(root, '.claude', '.grafo-pendiente');
const esCodigo = rel => CODIGO.has(path.extname(rel).toLowerCase()) && !/^(graphify-out|artifacts|node_modules)\//.test(rel);
const estado = path.join(root, 'OpenIRP_Documentacion', 'Estado_Proyecto.md');
const norm = p => path.resolve(p).toLowerCase();

const pending = () => existsSync(marker)
  ? readFileSync(marker, 'utf8').split('\n').map(s => s.trim()).filter(Boolean)
  : [];

// Rutas editadas según la herramienta.
function editedFiles() {
  const ti = input?.tool_input ?? {};
  const direct = ti.file_path || ti.notebook_path;
  if (direct) return [direct];
  // Codex apply_patch: "*** Add File: x", "*** Update File: x", "*** Delete File: x", "*** Move to: x"
  const patch = typeof ti.command === 'string' ? ti.command
    : Array.isArray(ti.command) ? ti.command.join('\n')
    : typeof ti.input === 'string' ? ti.input : '';
  return [...patch.matchAll(/^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/gm)].map(m => m[1].trim());
}

if (mode === 'post') {
  const cwd = input?.cwd ? fromMsys(input.cwd) : root;
  let list = pending();
  let changed = false;
  for (const file of editedFiles()) {
    const abs = path.resolve(cwd, fromMsys(file));
    if (norm(abs) === norm(estado)) { list = []; changed = true; continue; }
    const rel = path.relative(root, abs);
    if (rel.startsWith('..') || path.isAbsolute(rel)) continue; // fuera del proyecto (memoria, scratchpad)
    if (norm(abs) === norm(marker)) continue;
    const entry = rel.replaceAll('\\', '/');
    if (esCodigo(entry)) { mkdirSync(path.dirname(grafoPendiente), { recursive: true }); writeFileSync(grafoPendiente, `${new Date().toISOString()} ${entry}\n`); }
    if (!list.includes(entry)) { list.push(entry); changed = true; }
  }
  if (changed) {
    if (list.length === 0) rmSync(marker, { force: true });
    else { mkdirSync(path.dirname(marker), { recursive: true }); writeFileSync(marker, list.join('\n') + '\n'); }
  }
  process.exit(0);
}

if (mode === 'stop') {
  // Grafo: lanzar la actualización desacoplada antes de cualquier bloqueo (no espera a que termine).
  if (existsSync(grafoPendiente) && existsSync(path.join(root, 'graphify-out'))) {
    try {
      const actualizador = path.join(path.dirname(fileURLToPath(import.meta.url)), 'actualizar-grafo.mjs');
      spawn(process.execPath, [actualizador, root], { cwd: root, detached: true, stdio: 'ignore', windowsHide: true }).unref();
    } catch { /* sin grafo actualizado no se bloquea el cierre; la marca queda para reintentar */ }
  }
  if (input?.stop_hook_active) process.exit(0); // evita bucles: solo se pide una vez por respuesta
  const list = pending();
  if (list.length === 0) process.exit(0);
  const shown = list.slice(0, 15).join(', ') + (list.length > 15 ? ` y ${list.length - 15} más` : '');
  process.stdout.write(JSON.stringify({
    decision: 'block',
    reason: `Cambios sin registrar en la bitácora de estado: ${shown}. Antes de terminar, agrega una entrada en ` +
      `OpenIRP_Documentacion/Estado_Proyecto.md → "Registro de sesiones" (fecha, agente, qué cambió y por qué, verificación) ` +
      `y actualiza Estado rápido / Pendientes / Errores conocidos si corresponde. Si el cambio fue trivial o se revirtió, ` +
      `registralo igualmente en una línea.`
  }));
  process.exit(0);
}
