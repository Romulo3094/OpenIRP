# Verificación de hooks de OpenIRP

Fecha: 2026-12-09. Herramienta: Codex. Revisión completada con hallazgos; activación real del cliente pendiente de acreditar. No se corrigió ni modificó la configuración de hooks ni sus aprobaciones.

## Alcance

Se revisaron .claude/settings.json, .codex/hooks.json y los scripts compartidos estado-proyecto.mjs y registro-cambios.mjs. El grafo MCP no incluía estos archivos de configuración, por lo que se leyeron sus rutas conocidas. Git: master, base 744d12c; se preservó el cambio local previo del archivo de estado. Sin ramas agente/* ni worktrees adicionales.

Node v24.22.1, Codex CLI 0.176.0-alpha.10, Git y Graphify disponibles. La versión del CLI no se presenta como prueba de la versión o activación del cliente de escritorio. Los cuatro archivos revisados coinciden con Git; no se cambió código de aplicación ni se inició o detuvo ningún servicio.

## Pruebas ejecutadas

**20 de 23 comprobaciones correctas; tres fallos reproducidos**, todos por la misma causa de lanzamiento relativo en Codex. Se usó un repositorio Git nuevo dentro de artifacts/, con una copia de los scripts, estado sintético y marcador propio. El marcador del proyecto real no se tocó.

Funcionan en esas pruebas: JSON/sintaxis, registro de Edit de Claude, deduplicación, exclusión de rutas externas, bloqueo de Stop con pendientes, prevención de bucle con stop_hook_active, limpieza al editar Estado_Proyecto, Stop limpio, extracción de Add/Update/Delete/Move de apply_patch, payload string/array/input, resolución Git desde una subcarpeta en el cuerpo del script, rutas MSYS y resumen SessionStart limitado al Estado rápido. El comando Claude con Git Bash resuelve desde una subcarpeta mediante CLAUDE_PROJECT_DIR. Graphify hook-check devuelve 0 ante una consulta Git inocua.

No se provocó un Stop real del cliente ni se ejecutó un modelo o una sesión adicional para probar activación. Las pruebas verifican scripts y comandos configurados, no que el motor de este chat los haya cargado o aprobado.

## Hallazgos

| ID | Componente y evidencia | Impacto y severidad estimada | Mitigación propuesta | Estado |
|---|---|---|---|---|
| HOOK-01 | .codex/hooks.json ejecuta node .claude/hooks/... en SessionStart, PostToolUse y Stop. Los tres fallan con Cannot find module al ejecutarse desde apps/api en el repositorio temporal. | Moderada para fiabilidad: se pierde la carga del estado y el control de registro cuando el cwd es una subcarpeta. No se demostró una vulnerabilidad de la API. | Resolver el script desde la raíz Git en el comando antes de invocar Node, de forma compatible con Windows y el shell elegido. Probar raíz, subcarpeta y worktree; luego revisar/aprobar la definición nueva. | Confirmado, sin corregir. |
| HOOK-02 | PostToolUse solo coincide con apply_patch/Edit/Write en Codex y Write/Edit/NotebookEdit en Claude. Una llamada Bash/exec_command no coincide; el parser tampoco extrae rutas de comandos shell generales. | Límite del guard: escribir mediante PowerShell/Python/Bash puede eludir el marcador y exige disciplina manual. No es una frontera de seguridad completa. | Usar herramientas de edición cubiertas o mantener registro manual de escrituras shell. Un detector automático adicional necesitaría una línea base para no atribuir cambios previos o ajenos. Añadir Bash al matcher por sí solo no basta. | Cobertura limitada confirmada; no se amplió el hook. |

## Aprobación y activación

La configuración local declara D:\Desarrollos\OpenIRP como proyecto trusted. En hooks.state se encontró un registro trusted_hash para PreToolUse de Graphify; no se encontraron registros equivalentes para SessionStart, PostToolUse y Stop del archivo de proyecto. No se imprimieron ni alteraron credenciales, conversaciones, hashes de aprobación ni valores desconocidos de configuración.

Esto no acredita que los tres hooks estén habilitados en el cliente actual. El directorio inicialmente asociado a este chat es el espejo de un proyecto ChatGPT y no contiene el archivo .codex/hooks.json de OpenIRP. Cambiar el workdir de un comando no prueba que se haya cargado la capa del repositorio para la sesión.

Para cerrar la validación, revisar los hooks desde un chat abierto en el repositorio D:\Desarrollos\OpenIRP, mediante /hooks en el CLI o Configuración → Hooks / Review hooks en el escritorio. La confianza del proyecto y la aprobación de cada hook son comprobaciones distintas. No se aprobó nada automáticamente.

## Evidencias y límites

Resultado detallado, payloads sintéticos y hashes de los cuatro archivos: artifacts/hooks-verificacion-20261209-38111357-0b13-47f7-ac12-49bafac3c7e3/verification.json. La fixture se conserva como evidencia, sin procesos ejecutándose. También se conserva el primer ensayo de 20 casos; el resultado vigente es el de 23 casos.

No se ejecutaron compilaciones o regresiones de API/web, porque la tarea verifica configuración de agentes. No se accedió a la base de aplicación, no se arrancó OpenIRP y no se hizo commit/push/merge. Las correcciones y la comprobación dentro del motor real siguen pendientes.

## Seguimiento 2026-12-09 (Claude Code)

- **HOOK-01 corregido.** Los tres comandos de `.codex/hooks.json` ahora son `node -e "…"`: resuelven la raíz con `git rev-parse --show-toplevel` antes de cargar el script y no usan `$`, `%`, `!` ni comillas invertidas, así que cmd, PowerShell y bash los interpretan igual. Pruebas de extremo a extremo en un repositorio desechable, desde `apps/api` y desde un worktree: **18/18** en cmd, PowerShell y Git Bash (SessionStart, PostToolUse, Stop y actualización del grafo). El bash de WSL no sirve como referencia porque no tiene Node.
- **HOOK-02 sin cambios:** las escrituras por shell siguen sin detectarse; se documentó en `AGENTS.md` que en ese caso se registra a mano y se ejecuta `graphify update .`.
- **Pendiente:** como cambió la definición de los hooks, el usuario debe volver a revisarlos y aprobarlos en `/hooks` (o en Configuración → Hooks del escritorio), desde una sesión abierta en `D:\Desarrollos\OpenIRP`. La activación real dentro del cliente sigue sin acreditar.

Referencias oficiales consultadas el 2026-12-09: [hooks de Codex](https://learn.chatgpt.com/docs/hooks) y [hooks de Claude Code](https://code.claude.com/docs/en/hooks). Codex documenta el cwd de la sesión para los comandos, recomienda resolver rutas desde Git, exige confianza por definición y señala que los hooks son una ayuda de control, no una frontera completa de ejecución.
