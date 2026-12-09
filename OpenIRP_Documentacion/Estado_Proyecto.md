# Estado del proyecto OpenIRP · punto de reanudación

> **Lectura obligatoria al iniciar o retomar una sesión.** Este archivo resume el estado vigente y reemplaza la necesidad de releer el historial del chat o la bitácora completa. Leer la [bitácora](Bitacora_Desarrollo_OpenIRP.md) o las guías solo para el detalle del tema que se va a tocar.
>
> **Mantenimiento:** después de **cada cambio** agregar una entrada en *Registro de sesiones* (fecha, agente, qué y por qué, archivos, verificación) y actualizar *Estado rápido*, *Pendientes* y *Errores conocidos* si corresponde. En Claude Code, el hook `.claude/hooks/registro-cambios.mjs` bloquea el cierre de una respuesta con cambios sin registrar. No duplicar el detalle de la bitácora: enlazarlo. Mantener el archivo por debajo de ~200 líneas y mover a la bitácora lo que deje de ser vigente.

**Última actualización:** 2026-12-09

## Estado rápido

- **Fase:** el MVP funcional local está completo (API iteraciones 1–40 y frontend entregas 1–9). Después vinieron la auditoría UX, sus correcciones y el flujo guiado con mantenedores y sesión activa (2026-12-07). La validación empírica y el endurecimiento productivo siguen pendientes.
- **Git:** rama `master` publicada en `origin/master` el 2026-12-09 con las entregas del 2026-12-08 y del 2026-12-09 (commits API, web, infra/CI, docs y `.gitattributes`). La reorganización de la documentación se publicó en un commit `docs:` posterior.
- **Documentación:** reorganizada el 2026-12-09. En la raíz quedan este archivo, la bitácora, la planificación y el [índice](README.md); las guías están en `iteraciones/` (`IteracionNN`, dos dígitos), `entregas/`, `frontend/`, `operacion/`, `referencia/`, `evaluacion/` y `manual/`. Las guías nuevas se enlazan en el índice.
- **Base habitual:** `openirp_dev`, 34 migraciones; última `20261208031251_OrganizationInvitations`. Aplicada con respaldo privado restaurado/ensayado y autorización expresa del usuario. Conserva 2 organizaciones, 3 incidentes y 4 playbooks; cero invitaciones. **No probar contra ella.**
- **Verificación vigente:** 2026-12-09: Release 0/0, API completa 1476/1476 en PG17 y casos afectados 11/11 en PG18 ([guía](entregas/Endurecimiento_Acceso_Calidad_2026-12-09.md)); frontend 248/248. Entrega anterior: 1471/1471 en PG17 y PG18, modelo EF consistente, frontend 245/245, ocho recorridos Chromium sintéticos, Docker API/web y restauración coordinada del stack nuevo aprobados. Alcance y artefactos en la guía de entrega.
- **Servicios habituales:** 2026-12-09: API (7743) y gateway (7744) reiniciados con autorización del usuario y con el código de la entrega de endurecimiento; ready 200. Corren en ventanas minimizadas independientes; para verlos, Ctrl+F5 en https://localhost:7744. PostgreSQL y Ollama conservados.
- **Próximo paso:** configurar SMTP cuando el usuario disponga de servidor; validar lector/zoom nativo y completar la evaluación empírica. La nueva entrega permanece local hasta solicitud de publicación.
- **Herramientas:** skills openirp-* locales; grafo Graphify y codebase-memory actualizados el 2026-12-09. Guías vigentes: [integral](entregas/Mejoras_Integrales_2026-12-08.md) y [endurecimiento](entregas/Endurecimiento_Acceso_Calidad_2026-12-09.md); bitácora §73–75.

## Línea temporal resumida

| Fecha | Hito | Referencia |
| --- | --- | --- |
| 2026-10-16 a 10-21 | Planificación (pasos 1–25), arquitectura y modelo de 32 entidades | [Planificación](OpenIRP_Planificacion_Integral.md) |
| 2026-10-22 | Paso 26: Identity, organizaciones, membresías y auditoría | [Paso26](iteraciones/Paso26_Administracion_Local.md) |
| 2026-10-22 a 10-23 | Iteraciones 2–10: inventario, incidentes, CIA, contexto, criticidad, severidad v1, ciclo de vida y cierre | Guías Iteracion2–10 |
| 2026-10-23 a 10-25 | Iteraciones 11–15: playbooks (borradores, publicación, clonación), ejecuciones y aprobaciones | Guías 11–15 |
| 2026-10-26 a 10-27 | Iteraciones 16–32: evidencias, archivos privados, omisiones, excepciones, bloqueo de seguridad, riesgo de cierre, RESTRICTED | Guías 16–32 |
| 2026-10-27 a 10-30 | Iteraciones 33–40: IA local (EXPLAIN, ADAPT, SUMMARIZE, PROPOSE y conversión PRIVATE) y cierre de API 1426/1426 | [Cierre API](entregas/Cierre_API_Iteraciones38_40.md) |
| 2026-10-30 a 11-08 | Frontend, entregas 1–9 | [Frontend_Local](frontend/Frontend_Local.md) |
| 2026-11-20 | Catálogo público inicial (3 playbooks CC BY 3.0), IA habilitada en Development, auditoría UX (18 hallazgos) y correcciones | [Auditoría](entregas/Auditoria_UX_UI_Plan_Correccion_2026-11-20.md), [Correcciones](entregas/Correcciones_UX_UI_2026-11-20.md) |
| 2026-11-21 | Padding de listados y guardar sin salir de la sección | Bitácora §63–64 |
| 2026-12-07 | Flujo guiado de 13 etapas, mantenedores, sesión de 30 min / 8 h, `boot.js`, commits y merge a master | [Mejoras 12-07](entregas/Mejoras_Usabilidad_Flujo_2026-12-07.md) |
| 2026-12-07 | Configuración de agentes: skills `openirp-*`, `AGENTS.md` reescrito y este archivo | Registro de sesiones |

## Pendientes

### Funcionales y UX

- Implementados historial Atrás/Adelante por etapa/tarea, comparación de versiones, autores legibles/diferencias contiguas, mensajes seguros y errores reconocidos por campo/fila, búsqueda/totales, health, informes e invitaciones/recuperación privadas.
- SMTP elegido por el usuario, todavía sin configurar/desactivado. No hay envíos reales ni garantía de entrega; recuperación usa cola efímera sin outbox durable.
- Falta validación manual completa con lector de pantalla, zoom nativo 200/400 % y matriz de teclado de todas las pantallas. Reflujo/teclado puntual comprobados; no certificación WCAG.
- Manual de usuario Word actualizado el 2026-12-09: 18 páginas, 10 imágenes/tablas y todas las páginas revisadas. [Contenido y verificación](manual/Actualizacion_Manual_Usuario_2026-12-09.md).

### Verificación

- Regresiones locales globales PG17/18 completadas; CI web/API/navegador configurado para master/feature/PR. Su ejecución remota depende de publicar esta entrega, aún no solicitado.
- Docker CPU/GPU y dev configurados; stack empaquetado sin IA ensayado. No se ensayó hardware GPU ni inferencia en el stack nuevo.

### Productivos (antes de uso real multiempresa)

- RLS y migración de la instalación habitual a credenciales runtime separadas. El stack Docker nuevo ya separa propietario/migrador/runtime.
- Antimalware real, cuarentena y política de retención. Respaldo coordinado de SQL/bytes/claves y restauración ensayados solo en stack sintético nuevo; falta operación productiva/custodia/cifrado.
- Originales IA: cifrado, claves y retención; almacenamiento sigue deshabilitado. Sin purga automática.
- HSTS en el proxy productivo (el gateway solo admite `localhost`), propagación de la IP real detrás de un proxy externo e índice `pg_trgm` para la búsqueda si crece el volumen (requiere migración y respaldo de `openirp_dev`).
- TLS confiable, observabilidad y despliegue productivo. El gateway empaquetado se validó como ejecución local HTTPS; no certificación de producción.

### Académicos

- Protocolo v1, escenarios, rúbricas, CSV y medidor descriptivo preparados. Pendiente definir muestra/consentimiento y evaluar participantes; no hay resultados de eficacia ni conclusión causal.
- Hoja de ruta del README actualizada; publicación de esta nueva versión reproducible sigue pendiente.

### Decisiones abiertas del usuario

- ¿Versionar `.claude/` (skills)? Hoy `.gitignore` lo excluye completo.
- `.graphifyignore` es una copia de `.gitignore` y excluye también la documentación del análisis.

## Errores conocidos e incidencias recurrentes

| Síntoma | Causa | Solución |
| --- | --- | --- |
| Recuperar/aceptar invitación responde 429 a usuarios distintos tras pocas solicitudes | La API contaba el límite por la IP del gateway: una sola cuota de 5 cada 15 min para todos | El gateway envía `X-Forwarded-For`, la API lo acepta solo desde loopback y cuenta por cliente. Resuelto el 2026-12-09 ([guía](entregas/Endurecimiento_Acceso_Calidad_2026-12-09.md)) |
| API devuelve readiness 503 con base disponible | No existen todavía objects/staging; antes solo se habían usado evidencias TEXT | Preparación explícita al iniciar con Start-LocalApi; health no crea ni repara. Resuelto el 2026-12-08 |
| Mantenedores no permite navegar tras revocar una invitación | El refresco cambia la generación antes de liberar busy | Liberar el comando confirmado antes de recargar; regresión de navegador. Resuelto el 2026-12-08 |
| Pruebas comparan incidentes iguales y fallan por etiquetas | Get incluía categoría/responsable y ChangeContext/List no | Unificar proyección autorizada y carga por lote; 1471/1471 PG17/18. Resuelto el 2026-12-08 |
| App detenida en «Comprobando tu sesión» | El gateway en ejecución es antiguo o falta un módulo en `server.mjs` → 404 | Registrar el archivo en `files` de `server.mjs`, reiniciar con `ci/Start-LocalWebDebug.ps1` y pedir Ctrl+F5. `boot.js` muestra «Reintentar carga» |
| Un cambio en C# no se refleja | La API bajo el depurador de VS Code carga la compilación Debug anterior | Detener y volver a iniciar la depuración, luego recargar el navegador |
| Docker Desktop deja de responder (2026-10-24 y 2026-12-07) | Fallo del motor de Docker | Reiniciar Docker y `docker start openirp-postgres openirp-ollama`. **No** recrear volúmenes |
| IA responde `ai_disabled` | `LocalAI:Enabled=false` en la configuración base | Resuelto en `appsettings.Development.json`. Otros entornos siguen deshabilitados a propósito |
| IA responde `ai_context_too_large` en propuestas | Presupuesto de 4096 tokens | Resuelto: las propuestas usan hasta 8192; las demás consultas, 4096 |
| Una prueba falla al agregar una tabla con FK | El fixture de TRUNCATE no incluye la tabla nueva | Agregar la tabla a la lista de truncado del fixture (pasó en las iteraciones 20 y 37C) |
| Consultas SQL crudas fallan en masa | Alias en PascalCase frente al mapeo snake_case | Usar alias en snake_case (pasó en las iteraciones 20, 24 y 37C) |
| Puerto 7743/7744 ocupado | Hay instancias previas en ejecución | Identificar al dueño y reutilizarlo o detenerlo desde su terminal; no matar procesos ajenos |
| 401 permanente con una cookie antigua | Cookie de un usuario desactivado o con sello cambiado | Resuelto: el 401 expira la cookie (entrega 3A) |
| Tareas duplicadas al navegar entre tareas | Render acumulativo | Resuelto el 2026-12-07 |
| 503 al iniciar el almacenamiento de evidencias en Windows | Permisos de la carpeta | Resuelto; usar `ci/Start-LocalApi.ps1` (raíz `.openirp-data/evidence`) |

## Registro de sesiones

Una entrada por cambio o tarea: fecha, agente, qué cambió y por qué, archivos principales, verificación y dónde quedó. La más reciente va primero.

- 2026-12-09 · Claude Code · Carpeta de documentación reorganizada a pedido del usuario. En la raíz quedan los documentos vivos (este archivo, la bitácora, la planificación y el registro privado ignorado) y un [índice](README.md) nuevo. Subcarpetas: `iteraciones/` (Paso 26 e iteraciones 2–40, renombradas con dos dígitos: `Iteracion02…09`), `entregas/`, `frontend/`, `operacion/`, `referencia/`, `evaluacion/` y `manual/` (Word y figuras). Se usó `git mv` para conservar el historial; un script recalculó 665 enlaces relativos en 43 archivos `.md` (incluidas las skills locales). Actualizados `AGENTS.md` y la skill `openirp-entrega` con las rutas nuevas. Los hooks no cambian: `Estado_Proyecto.md` sigue en la misma ruta. Verificación: 979 enlaces relativos del repositorio revisados, 0 rotos (antes también 0); diff de rutas simétrico, 472+/472−. Sin commit.

- 2026-12-09 · Claude Code · Commit y push solicitados por el usuario. Revisado el índice: sin `artifacts/`, `.openirp-data/`, `.env`, `secrets/`, `.claude/` ni `Registro_Administrador_OpenIRP.md`; las credenciales de los scripts son sintéticas (`*.example.test`, `QAOnly!…`). Commits en `master`: `1b91bce` API, `47f7e32` web, `ecb2ed8` infra/CI, `38792d3` docs y el commit de `.gitattributes` (`*.sh` con LF: con `core.autocrlf=true`, `init-db.sh`/`migrate.sh` fallarían en los contenedores). Publicados en `origin/master`; CI remota pendiente de su ejecución.

- 2026-12-09 · Claude Code · Mejoras restantes sin efecto en el funcionamiento, por solicitud del usuario: `infra/compose.yaml` fijado a `postgres:17.11` y `ollama:0.40.6` con el mismo digest que ya usan los contenedores (comprobado con `docker inspect`; volúmenes con nombre, sin `compose up` ni recreación), y Dockerfiles fijados a `sdk:10.0.405`, `aspnet:10.0.16` y `node:24.23.0-alpine` con digest. Verificación: `compose config` de los dos stacks correcto; imágenes de verificación API/web construidas (ASP.NET 10.0.16 con uid 1654 `app`, Node 24.23.0 cargando `server.mjs`) y eliminadas. Descartados a propósito: HSTS (el gateway solo admite `localhost`) y `pg_trgm` (migración en `openirp_dev`). Documentado en la guía de endurecimiento.

- 2026-12-09 · Codex · Por solicitud explícita «termínalos», detenidos API OpenIRP PID 4320 y gateway del workspace PID 22776 tras verificar sus rutas. Puertos 7743/7744 libres; Word ya estaba cerrado. Sin cambios en código/base, sin intervenir PostgreSQL/Ollama ni clústeres de pruebas de otros agentes.
- 2026-12-09 · Claude Code · Análisis del proyecto y aplicación de mejoras. **Bug corregido:** el límite de las rutas anónimas de acceso era único para toda la instalación (el gateway no reenviaba la IP y la API contaba por la del gateway). Ahora el gateway envía `X-Forwarded-For` desde el socket, la API lo acepta solo desde loopback, los límites son configurables (`RateLimiting:*`) y se validan al arrancar, el login tiene límite por cliente (20/15 min) y hash de relleno contra la enumeración por tiempo, las invitaciones se ordenan de la más reciente a la más antigua sin migración y `AccountAccessService`/`AccountRecoveryDispatcher` pasaron a formato legible sin cambiar su lógica. Calidad: `test/allowlist.test.mjs` (comprobado con un módulo temporal sin registrar), auditoría NuGet/npm en CI, `dependabot.yml` sin versiones mayores y digest fijo en `compose.app.yaml` (`infra/compose.yaml` intacto para no recrear el contenedor con datos reales). Archivos: Program.cs, Services/RateLimitSettings.cs, IdentityAdministrationControllers.cs, AccountAccessService.cs, AccountRecoveryDispatcher.cs, RateLimitingTests.cs, server.mjs, gateway/allowlist tests, workflows, dependabot.yml, compose.app.yaml, [guía](entregas/Endurecimiento_Acceso_Calidad_2026-12-09.md), bitácora §74 y planificación §88. Verificación: Release 0/0, 11/11 casos seleccionados (RateLimiting + AccountAccess) en PG17, web 248/248, NuGet y npm de e2e sin vulnerables; API completa 1476/1476 en PG17 (17 min 38 s) y 11/11 seleccionadas en PG17 y PG18; la completa en PG18 se canceló a pedido del usuario (sin migraciones ni SQL nuevo). API y gateway reiniciados con autorización del usuario: ready 200, `boot.js` 200, anónimo 401. Sin cambios en `openirp_dev`, sin migraciones ni commits. Grafos actualizados.

- 2026-12-09 · Codex · Manual Word actualizado por solicitud del usuario, con los flujos de diciembre, sesión/acceso SMTP pendiente, trece etapas, mantenedores, comparación e informes. Conservados estructura y respaldo anterior; 18 páginas, 10 imágenes y 10 tablas, índice actualizado, revisión visual completa y auditoría estructural sin hallazgos. Usadas capturas existentes, sin nuevas capturas ni arranque de OpenIRP; sin cambios a código/base/GitHub. Word oculto usado solo para render y cerrado. Enlaces actualizados en README/Frontend_Local, planificación §88 y bitácora §74; [registro](manual/Actualizacion_Manual_Usuario_2026-12-09.md). Artefactos locales en artifacts/manual-usuario-20261209/. Al comprobar el entorno se observó el gateway existente en 7744 y ninguna API en 7743; se conservaron.
- 2026-12-08 · Codex · Detención solicitada por el usuario: detenidos únicamente API OpenIRP (PID 27148) y gateway del workspace (PID 34052), identificados por sus rutas. Verificado que 7743/7744 quedaron libres; PostgreSQL/Ollama conservados, sin cambios de base, código ni GitHub.
- 2026-12-08 · Codex · MEJ-01–08 implementadas y verificadas; CI/salud, Docker independiente/dev/IA, consultas/navegación, SMTP privado, comparación/trazabilidad, informes y protocolo académico. Archivos y uso en [guía integral](entregas/Mejoras_Integrales_2026-12-08.md), bitácora §73. Release 0/0, 245 web, 1471 API PG17 +1471 PG18, ocho recorridos Chromium, Docker con bootstrap/login/organización sintéticos mediante runtime limitado y restauración coordinada aprobados; grafos locales actualizados. Corregidas proyecciones inconsistentes de categoría/responsable, acciones móviles comprimidas y bloqueo al recargar una revocación. Readiness detectó carpetas inexistentes: preparadas vacías y lanzador corregido; health sigue readonly. OrganizationInvitations aplicada a openirp_dev solo tras respaldo restaurado/ensayo aislado y autorización expresa; conteos conservados, 34 migraciones y cero invitaciones. Instancias API/web del workspace reiniciadas, Ready 200, sin pruebas de negocio ni login real. SMTP elegido por usuario sigue desactivado; se simularon envíos, sin correos reales. Sin commit/push/merge nuevo y trabajo previo preservado. Artefactos privados en artifacts/mejoras-integrales-20261207/checkpoint.json; pendientes manuales/productivos declarados arriba.
- 2026-12-07 · Codex · Revisión de mejoras tras publicación bb20226. Código/configuración contrastados con MCP/grafo y documentación; Release 0 errores/advertencias, sintaxis correcta y 236/236 frontend. Confirmados CI sin integración al push directo a master y sin workflow web, health estático, Compose sin API/web, consultas/indicadores por página y continuidad de etapas parcial. Propuestas priorizadas y criterios en `artifacts/revision-mejoras-20261207/revision.json`. No se repitió la suite global API ni se hizo nueva validación visual/seguridad/carga. Sin cambios funcionales, base ni GitHub; preservados AGENTS, .gitignore y bitácora locales.
- 2026-12-07 · Claude Code · Registro obligatorio después de cada cambio. Se agregaron los hooks PostToolUse (anota los archivos editados en `.claude/.cambios-sin-registrar`) y Stop (bloquea el cierre hasta actualizar este archivo) mediante `.claude/hooks/registro-cambios.mjs`, y la regla 4–5 del protocolo en `AGENTS.md`. Verificado con pruebas de entrada sintética: rutas Windows y MSYS, deduplicación, ignorar archivos fuera del proyecto, bloqueo, `stop_hook_active` y limpieza al editar este archivo. El hook se activa tras reiniciar Claude Code o abrir `/hooks`.
- 2026-12-07 · Claude Code · Análisis de contexto. Se crearon las skills `openirp-run`, `openirp-test-pg` (probada 3/3 en PG17), `openirp-migracion`, `openirp-entrega` y `openirp-gateway-ruta`. Se reescribió `AGENTS.md`, se creó este archivo y se agregó el hook SessionStart. Sin cambios de código ni de base de datos.
