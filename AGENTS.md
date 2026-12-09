# OpenIRP · Instrucciones para agentes

Plataforma web open source de respuesta a incidentes para PYMES (proyecto académico de Ingeniería en Ciberseguridad). Multi-tenant, playbooks versionados, ejecución guiada con dependencias, evidencias, auditoría append-only e IA local supervisada.

**Idioma:** responder, documentar y redactar commits en español.

## Protocolo de sesión (obligatorio para todo agente)

1. **Al iniciar una sesión nueva, al retomar una anterior o tras una pausa larga o una compactación del contexto**, leer completo [`OpenIRP_Documentacion/Estado_Proyecto.md`](OpenIRP_Documentacion/Estado_Proyecto.md) **antes** de cualquier análisis o cambio. Contiene el estado vigente, la línea temporal, los pendientes, los errores conocidos con su solución y el registro de sesiones.
2. Contrastarlo con la realidad usando `git status -sb` y `git log --oneline -5`. Si algo no coincide, el repositorio manda: corregir el archivo de estado.
3. Para el detalle de un tema, ir a la guía o a la sección de la bitácora enlazada, **no** releer la bitácora completa ni reconstruir el contexto desde el historial del chat.
4. **Después de cada cambio realizado** (código, configuración, documentación, base de datos o entorno), registrarlo en `Estado_Proyecto.md` → *Registro de sesiones* antes de dar por terminada la respuesta: fecha, agente, qué cambió y por qué, archivos principales y verificación. Actualizar además *Estado rápido*, *Pendientes* y *Errores conocidos* cuando corresponda. Todo bug o error nuevo se registra con su síntoma, causa y solución. Varios cambios de una misma tarea pueden ir en una sola entrada; un cambio revertido también se registra.
5. En Claude Code esto se controla de forma automática: un hook anota los archivos editados y no permite cerrar la respuesta hasta que se actualice `Estado_Proyecto.md`. Los demás agentes deben cumplirlo manualmente.

## Reglas no negociables

1. **El backend es la autoridad.** Permisos, transiciones y cálculos se deciden en la API; el frontend nunca autoriza nada.
2. **Aislamiento por organización.** Cada operación verifica membresía activa y rol en esa organización. `PLATFORM_ADMIN` no obtiene acceso implícito a incidentes ni evidencias de los tenants.
3. **La IA sugiere y no actúa.** Ollama `qwen3:4b-instruct` con `think=false`; sus salidas no son confiables hasta la revisión humana y nunca cambian estados, publican ni cierran.
4. **Desconocido no es bajo.** Un valor sin evaluar es `null`/`UNKNOWN`/`Pending`; no se asigna severidad, criticidad ni impacto por defecto.
5. **Inmutabilidad e historial.** Las versiones publicadas no cambian de contenido, la auditoría es append-only, las escrituras usan revisión esperada (409 si es obsoleta) y la retirada es lógica, sin borrado físico.
6. **Nada se declara probado sin evidencia verificable.** Reportar cifras exactas, qué no se probó y los límites.

## Seguridad del entorno local

- `openirp_dev` (contenedor `openirp-postgres`, `127.0.0.1:5433`) contiene datos reales del usuario. **Nunca** ejecutar pruebas contra ella. Cualquier escritura o migración requiere un respaldo verificado y la confirmación explícita del usuario.
- Las pruebas de integración usan PostgreSQL 17/18 **desechable** en otro puerto.
- No crear cuentas, no usar credenciales reales y no imprimir ni guardar secretos (`user-secrets`, `.openirp-data/`, `infra/.env`). Usar solo datos sintéticos.
- No recrear volúmenes Docker ni cambiar credenciales como solución a un error.
- No terminar procesos ajenos: si un puerto está ocupado, identificar al dueño y reutilizarlo o informar.
- **No hacer commit, push ni merge sin solicitud explícita.** No versionar `artifacts/`, dumps, `.openirp-data/` ni `OpenIRP_Documentacion/Registro_Administrador_OpenIRP.md`.

## Estructura y stack

| Ruta | Contenido |
| --- | --- |
| `apps/api/` | .NET 10, `OpenIRP.slnx`: Domain · Application (contratos) · Infrastructure (EF Core + Npgsql, servicios, Ollama) · Api (controladores, Identity con cookies + CSRF) · IntegrationTests (`[Trait("Feature", …)]`) |
| `apps/web/` | HTML/CSS/JS ES modules sin dependencias (Node 24+). `server.mjs` es un gateway HTTPS de desarrollo con **lista cerrada** de archivos y rutas. Pruebas en `test/*.test.mjs` |
| `infra/compose.yaml` | PostgreSQL 17 (`127.0.0.1:5433`) y Ollama con GPU (`127.0.0.1:11435`) |
| `ci/` | Lanzadores (`Start-LocalApi.ps1`, `Start-LocalWeb.ps1`, `Start-LocalWebDebug.ps1`), diagnóstico (`Test-LocalApiReadiness.ps1`) y runners de identidad |
| `OpenIRP_Documentacion/` | En la raíz: estado, bitácora y planificación maestra. Subcarpetas: `iteraciones/`, `entregas/`, `frontend/`, `operacion/`, `referencia/`, `evaluacion/` y `manual/` ([índice](OpenIRP_Documentacion/README.md)) |
| `artifacts/` | Evidencias locales de verificación (ignoradas por Git) |

Puertos locales: API `https://localhost:7743` (Swagger en `/swagger` fuera de Production) y web `https://localhost:7744`.

## Comandos

```powershell
dotnet build apps/api/OpenIRP.slnx -c Release          # debe terminar con 0 errores y 0 advertencias
npm --prefix apps/web run check; npm --prefix apps/web test
./ci/Start-LocalApi.ps1 -NoBrowser                     # nunca -Bootstrap si ya existe una cuenta
./ci/Start-LocalWeb.ps1 -NoBrowser
pwsh -NoProfile -File ci/Test-LocalApiReadiness.ps1    # diagnóstico de solo lectura
```

Los lanzadores no migran ni crean usuarios. Las migraciones EF se crean en `OpenIRP.Infrastructure/Persistence/Migrations` y se aplican a `openirp_dev` solo con el procedimiento de respaldo descrito arriba.

## Convenciones de código

- **Endpoint nuevo:** contrato en Application → servicio transaccional y auditado en Infrastructure → controlador → pruebas de integración (caso positivo, rol insuficiente, otro tenant, revisión obsoleta, anónimo 401).
- **Frontend:** todo archivo nuevo de `public/` se registra en `server.mjs` (`files`) y en el script `check` de `package.json`; si falta en `server.mjs`, el gateway responde 404 y la app queda en «Comprobando tu sesión». Cada ruta API nueva necesita su regex en `resolveRoute`.
- Los clientes `*-api.js` validan entradas y respuestas. Las vistas insertan datos con `textContent`. Una escritura con resultado incierto (timeout, 5xx) no se reenvía automáticamente.

## Documentación de cada entrega

Al cerrar un cambio funcional:

1. Escribir una guía específica en la subcarpeta que corresponda: `OpenIRP_Documentacion/iteraciones/IteracionNN_<Tema>.md` (número con dos dígitos) o `OpenIRP_Documentacion/entregas/<Tema>_<YYYY-MM-DD>.md`, y enlazarla en el [índice](OpenIRP_Documentacion/README.md).
2. Agregar una nueva sección numerada al final de `Bitacora_Desarrollo_OpenIRP.md` y de `OpenIRP_Planificacion_Integral.md`.
3. Actualizar `OpenIRP_Documentacion/frontend/Frontend_Local.md` si cambió la web y `README.md` si cambia el uso.

No reescribir secciones históricas; las correcciones van como entradas nuevas.

## Evidencias visuales

- Tomar capturas solo cuando sean necesarias para verificar un resultado.
- Guardarlas en `artifacts/<entrega>/evidencias/`, junto con el registro de verificación de esa entrega.

## Skills locales (Claude Code)

Si existen en `.claude/skills/`, preferirlas a reconstruir el procedimiento: `openirp-run`, `openirp-test-pg`, `openirp-migracion` (solo bajo invocación del usuario), `openirp-entrega` y `openirp-gateway-ruta`.

<!-- codebase-memory-mcp:start -->
# Codebase Knowledge Graph (codebase-memory-mcp)

ALWAYS prefer MCP graph tools over grep/glob/file-search for code discovery.

## Priority Order
1. `search_graph` — find functions, classes, routes, variables by pattern
2. `trace_path` — trace who calls a function or what it calls
3. `get_code_snippet` — read specific function/class source code
4. `query_graph` — run Cypher queries for complex patterns
5. `get_architecture` — high-level project summary

Run `index_repository` first if the project is not indexed.
Fall back to text/file search for string literals, error messages, configuration,
non-code files, or when MCP results are insufficient.
<!-- codebase-memory-mcp:end -->

## Graphify

Complementa codebase-memory-mcp con un grafo local, análisis de comunidades y visualización HTML en `graphify-out/`. Se mantiene la prioridad del MCP; Graphify se usa cuando el usuario lo pide, para comunidades o visualización, o cuando el MCP no alcanza.

- `/graphify` → leer y seguir la skill de Graphify instalada.
- Con `graphify-out/graph.json` presente: `graphify query "<pregunta>"`, `graphify path "<A>" "<B>"`, `graphify explain "<concepto>"`.
- Después de cambiar código: `graphify update .` (solo AST, sin llamadas a IA externa) y luego `graphify export html`. Con más de 5.000 nodos la visualización agrupa comunidades.
- `.graphifyignore` define el alcance del escaneo y debe excluir dependencias, salidas generadas, configuración local y secretos. Los artefactos del grafo son locales e ignorados por Git; si faltan, se crean con `graphify update .`.
