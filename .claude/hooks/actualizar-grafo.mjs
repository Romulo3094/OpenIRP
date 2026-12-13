// Actualiza el grafo de Graphify (solo AST, sin LLM) en segundo plano. Lo lanza registro-cambios.mjs (Stop)
// de forma desacoplada cuando en la respuesta se editaron archivos de código.
//   node actualizar-grafo.mjs <raiz>
// - Bloqueo .claude/.grafo-bloqueo: evita dos actualizaciones simultáneas (se considera vencido a los 15 min).
// - La marca .claude/.grafo-pendiente solo se borra si la actualización terminó bien y no hubo ediciones
//   nuevas mientras corría; si falla o se interrumpe, el siguiente Stop la reintenta.
// - Salida en .claude/.grafo.log (se sobrescribe en cada ejecución).
import { existsSync, openSync, closeSync, writeSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(process.argv[2] || process.cwd());
const dir = path.join(root, '.claude');
const pendiente = path.join(dir, '.grafo-pendiente');
const bloqueo = path.join(dir, '.grafo-bloqueo');
const log = path.join(dir, '.grafo.log');
const VENCIMIENTO_MS = 15 * 60 * 1000;
const MAX_VUELTAS = 3;

if (!existsSync(path.join(root, 'graphify-out'))) process.exit(0); // sin grafo previo no se crea uno

function tomarBloqueo() {
  try {
    const fd = openSync(bloqueo, 'wx');
    writeSync(fd, `${process.pid} ${new Date().toISOString()}\n`);
    closeSync(fd);
    return true;
  } catch {
    try {
      if (Date.now() - statSync(bloqueo).mtimeMs > VENCIMIENTO_MS) { rmSync(bloqueo, { force: true }); return tomarBloqueo(); }
    } catch { /* desapareció entre medio */ }
    return false;
  }
}

if (!tomarBloqueo()) process.exit(0); // otra actualización en curso; la marca queda para después

try {
  for (let vuelta = 0; vuelta < MAX_VUELTAS && existsSync(pendiente); vuelta++) {
    const marcaInicio = statSync(pendiente).mtimeMs;
    const r = spawnSync('graphify', ['update', '.'], {
      cwd: root, encoding: 'utf8', windowsHide: true, shell: process.platform === 'win32', timeout: 10 * 60 * 1000,
      env: { ...process.env, PYTHONHASHSEED: '0' }
    });
    writeFileSync(log, `${new Date().toISOString()} vuelta ${vuelta + 1} código ${r.status}\n${r.stdout ?? ''}${r.stderr ?? ''}${r.error ? String(r.error) : ''}\n`);
    if (r.status !== 0) break; // la marca queda: se reintenta en el próximo Stop
    if (existsSync(pendiente) && statSync(pendiente).mtimeMs === marcaInicio) rmSync(pendiente, { force: true });
  }
} finally {
  rmSync(bloqueo, { force: true });
}
