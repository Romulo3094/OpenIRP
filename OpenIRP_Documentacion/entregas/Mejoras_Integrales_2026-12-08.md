# Mejoras integrales de OpenIRP · entrega local

Trabajo del 7–8 de diciembre de 2026 sobre `master`, base `bb20226`. Se conservaron los cambios locales previos de `AGENTS.md`, `.gitignore`, bitácora y estado. Esta entrega no incluye nuevos commits, push ni merge.

## Alcance y uso

| Mejora | Resultado | Uso |
|---|---|---|
| MEJ-01 · Calidad | CI web y API para master, feature/** y PR a master; PostgreSQL 17/18, modelo EF y navegador sintético | Runners versionados en `ci/`; CI remoto pendiente de la futura publicación |
| MEJ-02 · Disponibilidad | Liveness separado de readiness, presupuesto de tres segundos y dependencias obligatorias/opcionales | `/api/health/live` y `/api/health/ready` |
| MEJ-03 · Docker | API y web HTTPS del mismo origen, stack independiente, desarrollo con recarga y opción IA CPU/GPU | `infra/compose.app*.yaml`; instrucciones abajo |
| MEJ-04 · Consulta | Filtros de servidor y totales sobre toda la consulta autorizada, no solo la página visible | Inicio → texto, estado, severidad, fechas, orden y «Asignados a mí» |
| MEJ-05 · Continuidad | Enlace por etapa/tarea, Atrás/Adelante, recarga y diagnóstico del servidor | Abrir un incidente, avanzar por su recorrido o copiar su enlace |
| MEJ-06 · Administración | Invitación privada por correo, revocación, aceptación y recuperación de contraseña | Mantenedores de la organización → Invitaciones; acceso → «¿Olvidaste tu contraseña?» |
| MEJ-07 · Revisión | Comparación de contenido versionado, autor legible e historial expandible; mensajes seguros y errores reconocidos por campo/fila | Versiones del playbook → Comparar; historial del incidente → detalles |
| MEJ-08 · Resultados | Informe autorizado JSON/HTML imprimible y protocolo empírico sintético | Resumen del incidente → Exportar informe; protocolo enlazado abajo |

El backend conserva la autoridad sobre cada operación. Visitar una etapa no la completa; «Registrados» expresa presencia de registros y no certifica suficiencia. El diagnóstico muestra cuándo fue consultado y puede conservarse hasta 30 segundos por revisión/rol; una actualización explícita lo invalida. La resolución, el riesgo residual y el cierre siguen requiriendo sus controles humanos vigentes.

Los filtros permiten encontrar incidentes fuera de las primeras 50 filas. Los indicadores representan **el conjunto filtrado** de la organización: cantidad, abiertos, urgentes abiertos y pendientes de clasificación. «Asignados a mí» puede combinarse con estado; no omite incidentes terminales por sí solo. Las fechas se eligen en hora local y se envían en UTC. La API admite además filtro por membresía responsable. Los listados secundarios que solo filtran su página conservan esa indicación.

Las versiones publicadas se comparan sin editarlas: título, categoría, objetivo, instrucciones, pasos, posiciones, requisitos de aprobación/evidencia, dependencias y capacidades. Los cambios del historial se comparan entre revisiones contiguas; no se inventa una diferencia cuando falta una página. Los autores se resuelven dentro del ámbito autorizado. La operación avanzada de plataforma sobre una cuenta específica conserva la consulta por ID; no se ha creado un directorio global de cuentas para las organizaciones.

## Endpoints y contratos nuevos

| Método / ruta | Acceso y comportamiento |
|---|---|
| GET `/api/health` o `/api/health/live` | Público: proceso vivo; no comprueba dependencias |
| GET `/api/health/ready` | Público, no-store: Ready/Degraded 200 o NotReady 503, sin rutas ni credenciales |
| GET `/api/organizations/{org}/incidents/search` | Miembro activo local; text, status, severity, assignedMembershipId, mine, from, to, sort, skip y limit; snapshot de filas/totales |
| GET `.../incidents/{id}/journey` | Ámbito local autorizado; diagnóstico con revisión y fecha; no concede permisos |
| GET `.../incidents/{id}/report?revision={n}` | Ámbito local autorizado, revisión vigente; 409 si cambió; genera registro de auditoría |
| GET/POST `/api/organizations/{org}/invitations` | ORG_ADMIN activo local; consulta paginada o emisión privada |
| POST `.../invitations/{id}/revocations` | ORG_ADMIN local, revisión esperada y motivo |
| POST `/api/access/invitations/context` | Enlace válido en cuerpo; vista previa de organización/correo/rol |
| POST `/api/access/invitations/accept` | Enlace privado válido; usuario existente debe entrar con esa cuenta |
| POST `/api/access/recover` | Respuesta genérica 202 independiente de existencia y latencia SMTP |
| POST `/api/access/reset` | Token válido de un solo uso y contraseña nueva |

Las escrituras mantienen cookies HttpOnly, mismo origen y CSRF, también las anónimas. El grupo público de acceso limita a cinco solicitudes cada quince minutos por IP y 8192 bytes por cuerpo. No se habilitó registro público, directorio global para tenants ni permiso implícito de PLATFORM_ADMIN.

Readiness comprueba conexión e historial de migraciones y accesibilidad de `objects`/`staging`, sin crear archivos. No certifica escritura, integridad, ausencia de malware ni espacio libre. El lanzador local prepara explícitamente carpetas vacías, rechaza UNC y puntos de reanálisis, y conserva archivos existentes. IA es opcional: su indisponibilidad produce Degraded y permite el flujo manual. La consulta `/api/tags` no ejecuta inferencia ni demuestra que el modelo pueda completar una consulta.

## SMTP e incorporación privada

El usuario eligió SMTP y configurará el servidor posteriormente. **SMTP permanece desactivado; no se enviaron correos reales.** `apps/api/OpenIRP.Api/smtp.example.json` es una referencia, no se carga automáticamente. Configurar en el entorno o almacén local de secretos:

| Clave | Valor requerido |
|---|---|
| `Smtp:Enabled` | true, solo después de configurar/probar el servidor |
| `Smtp:Host` / `Smtp:Port` | Servidor y puerto STARTTLS; habitualmente 587 |
| `Smtp:From` | Remitente autorizado |
| `Smtp:PublicOrigin` | Origen web HTTPS exacto, sin ruta/query: localhost:7744 habitual o localhost:8443 Docker |
| `Smtp:Username` / `Smtp:Password` | Si el servidor exige autenticación, fuera del repositorio |

En variables de entorno usar doble guion bajo, por ejemplo `Smtp__PublicOrigin`. Se exige TLS; este transporte no implementa TLS implícito del puerto 465. No publicar credenciales ni enlaces de un solo uso.

La invitación caduca a las 24 horas y guarda solo el hash de un token aleatorio de 256 bits. No aparece el enlace en respuestas ni auditoría. Solo permite roles locales, revisa que el emisor siga siendo administrador activo y no reactiva cuentas/membresías ni reemplaza la contraseña de una cuenta existente. Aceptar crea la membresía y consume el token en la misma transacción. Revocar usa revisión esperada. Las carreras con cambios administrativos comparten el bloqueo transaccional de identidad.

La entrega `Requested` significa que el transporte aceptó el envío, no recepción en la bandeja. `Unconfirmed` requiere revisar el estado antes de emitir otro; no hay reintento automático. Con SMTP deshabilitado se rechaza la emisión sin crear invitación. La recuperación pública mantiene un mensaje genérico; usa una cola acotada en memoria, sin tokens persistidos ni outbox durable: al saturarse o reiniciar puede perder solicitudes, y el usuario puede pedir otra. El enlace de recuperación caduca a la hora y al utilizarlo cambia el sello de seguridad, invalidando tokens previos y sesiones anteriores.

## Migración y servicios habituales

Nueva migración: `20261208031251_OrganizationInvitations`, tabla, claves, índices y restricciones de invitaciones. Su reversión se rechaza si ya existe historial para evitar perderlo.

Primero se probó en clústeres temporales. Después se creó un respaldo privado de `openirp_dev`, se verificó su restauración en PostgreSQL sin red y se ensayó el SQL revisado. **El usuario autorizó expresamente aplicar esa única migración y reiniciar los servicios.** Aplicada: 33 → 34 migraciones, cero invitaciones y conteos conservados: dos organizaciones, tres incidentes y cuatro playbooks. No se crearon cuentas ni se realizaron pruebas funcionales contra esta base.

Respaldo, hashes, SQL revisado, ensayo y recibo autorizado: `artifacts/mejoras-integrales-20261207/migration-backup-752ab031317a47d4b7a505e97e20e1f2/`. ACL limitada al usuario/SYSTEM; ignorado por Git. Conservar la carpeta privada; no adjuntarla a PR ni a documentación pública.

API reiniciada en `https://localhost:7743`, web en `https://localhost:7744`. Se reemplazó únicamente el proceso de la aplicación identificado en el workspace y el gateway de ese workspace; no se terminó VS Code ni se recrearon PostgreSQL/Ollama. Recargar con Ctrl+F5. Al volver a usar F5, detener primero el lanzador existente para evitar dos instancias en el mismo puerto.

## Docker: instalación separada y arranque posterior

Requisitos: Docker Desktop y PowerShell 7. Este stack usa **una base nueva `openirp_app`**, secretos nuevos y volúmenes propios del proyecto `openirp-app`. No importa ni reemplaza `openirp_dev`. El certificado generado es local autofirmado, no modifica la confianza de Windows.

Preparación explícita inicial, desde la raíz del repositorio:

```powershell
./ci/Initialize-AppDocker.ps1
docker compose -f infra/compose.app.yaml --profile tools build
docker compose -f infra/compose.app.yaml up -d postgres
docker compose -f infra/compose.app.yaml --profile tools run --rm migrator
docker compose -f infra/compose.app.yaml exec -T postgres psql -X -U openirp_owner -d openirp_app -v ON_ERROR_STOP=1 -c "SET openirp.runtime_role='openirp_runtime'" -f /ops/grant-runtime.sql
docker compose -f infra/compose.app.yaml up -d api web
```

La carpeta `infra/secrets/app` debe estar ignorada por Git. El inicializador rechaza carpetas fuera del workspace o con contenido: no sobrescribe secretos. `OPENIRP_APP_SECRETS_DIR` permite seleccionar otra carpeta privada ignorada. No borrar esa carpeta ni los volúmenes para reparar un error.

La base empieza sin cuentas de aplicación. Aprovisionar el primer PLATFORM_ADMIN mediante el modo existente `--bootstrap-platform-admin`, de forma explícita y con contraseña introducida localmente, nunca incorporada al compose o historial. Desde PowerShell, con API arriba:

```powershell
$env:OPENIRP_BOOTSTRAP_EMAIL = Read-Host 'Correo verificado del primer administrador'
$secure = Read-Host 'Contraseña inicial' -AsSecureString
try {
    $env:OPENIRP_BOOTSTRAP_ENABLED = 'true'
    $env:OPENIRP_BOOTSTRAP_PASSWORD = [Net.NetworkCredential]::new('', $secure).Password
    docker compose -f infra/compose.app.yaml exec -T -e OPENIRP_BOOTSTRAP_ENABLED -e OPENIRP_BOOTSTRAP_EMAIL -e OPENIRP_BOOTSTRAP_PASSWORD api dotnet OpenIRP.Api.dll --bootstrap-platform-admin
} finally {
    Remove-Item Env:OPENIRP_BOOTSTRAP_ENABLED,Env:OPENIRP_BOOTSTRAP_EMAIL,Env:OPENIRP_BOOTSTRAP_PASSWORD -ErrorAction SilentlyContinue
    $secure.Dispose()
}
```

No ejecutar si ya hay administrador: el servicio existente lo impide. No se realizó este aprovisionamiento en la instalación habitual durante esta entrega.

En sesiones posteriores basta:

```powershell
docker compose -f infra/compose.app.yaml up -d api web
```

Abrir `https://localhost:8443`. No hay compilación manual por sesión; después de cambios de código, reconstruir imágenes con `up -d --build api web`. Las migraciones y el bootstrap nunca se ejecutan automáticamente. Tras una migración nueva del stack, volver a ejecutar el GRANT runtime explícito. El rol `openirp_runtime` no es propietario, superusuario ni creador de bases/roles; los secretos de propietario solo se montan en PostgreSQL/migrador.

Para desarrollo con recarga:

```powershell
docker compose -f infra/compose.app.yaml -f infra/compose.app.dev.yaml up -d --build api web
```

API usa dotnet watch y web Node watch; el compilador trabaja dentro del contenedor. Reconstruir al cambiar de perfil, Dockerfile o dependencias. Detener el perfil antes de volver al empaquetado; no usar `down -v`.

IA opcional CPU:

```powershell
docker compose -f infra/compose.app.yaml -f infra/compose.app.ai.yaml --profile ai up -d api web ollama
```

Para GPU añadir también `-f infra/compose.app.gpu.yaml` y disponer de runtime NVIDIA compatible. El almacén de modelos es nuevo: instalar deliberadamente la etiqueta aprobada `qwen3:4b-instruct`; no se descargó ningún modelo en esta entrega. Se mantiene `think=false`, sin razonamiento ni alternativa externa. GPU e inferencia de estos nuevos perfiles no se ensayaron; la disponibilidad de Docker sin IA sí se comprobó.

## Respaldo coordinado del stack nuevo

`ci/Backup-AppDocker.ps1 -ProjectName openirp-app -OutputDirectory <carpeta privada nueva>` exige detener previamente API/web/IA, manteniendo PostgreSQL. No detiene nada automáticamente. Respalda SQL, bytes privados y claves Data Protection con manifiesto y hashes. Incluye datos sensibles: conservar fuera de publicaciones y con acceso restringido.

`ci/Test-AppBackup.ps1 -BackupDirectory <carpeta>` restaura únicamente en un PostgreSQL nuevo sin red y volumen nuevo, verifica conteos y hashes y conserva el volumen del ensayo. Se verificó el procedimiento con el stack sintético. No restaura sobre el entorno habitual ni elimina volúmenes. Antes de producción siguen pendientes RLS, antimalware real/cuarentena, política de retención, custodia/cifrado de respaldos, certificados confiables y observabilidad; no hay certificación productiva ni purga automática.

## Informes y evaluación

El informe exige la revisión vigente y contiene solo metadatos autorizados: incidente, primeras 500 entradas de historia, primeras 500 evidencias visibles y primeras 100 ejecuciones. Declara truncamiento cuando corresponde. No incluye bytes, texto de evidencias ni originales IA. RESTRICTED se incluye únicamente para ORG_ADMIN activo local. La exportación es confidencial y requiere un clic explícito; imprimir el HTML permite obtener PDF. `certifiesClosure=false`: exportar no aprueba riesgo ni cierra el caso.

[Protocolo empírico v1](../evaluacion/Evaluacion_Empirica_Protocolo_v1.md): tres condiciones base/asistida/adaptada, asignación equilibrada de escenarios, rúbrica, trazabilidad, tiempos y veto por error crítico. Casos sintéticos en `evaluacion/escenarios.json`; plantilla vacía `evaluacion/registro.csv`; consolidación descriptiva con `ci/Measure-StudyResults.ps1`. Se comprobó el medidor con filas sintéticas, no se recolectaron resultados de participantes ni se demuestra eficacia o causalidad de IA.

## Verificación y límites

- Release: cero errores y cero advertencias.
- API completa: **1471/1471 en PostgreSQL 17 y 1471/1471 en PostgreSQL 18**, cero fallos/omisiones, SQL de restricciones aprobado y modelo EF sin cambios pendientes.
- Frontend final: **245/245**, sintaxis correcta.
- Navegador: ocho recorridos sintéticos (búsqueda global, CIA sin cambio artificial, exportación, etapas/historial/recarga, aislamiento, móvil/teclado, recuperación genérica, comparación de versiones, revocación y aceptación privada de invitaciones). Reflujo 320/640 y móvil 390. No representa cobertura completa de cada pantalla ni prueba de lector de pantalla o zoom nativo 200/400 %.
- Docker: stack API/web nuevo, readiness, módulos JS y runtime sin privilegios de propietario aprobados. Se confirmó además bootstrap explícito, login y creación transaccional de organización con cuentas sintéticas y el rol runtime. El primer cliente de la prueba omitía Origin y fue rechazado 403 por el gateway: se corrigió el arnés manteniendo esa protección. Construcción final y recorrido de navegador posteriores a la última mejora de mensajes registrados en los logs de entrega.
- Restauración coordinada del stack sintético: aprobada; no prueba recuperación ante todos los fallos de infraestructura.
- Habitual: Ready 200; login/recursos 200; organización sin autenticación 401. Sin uso de credenciales reales ni pruebas de negocio en `openirp_dev`.

Evidencias locales principales: `artifacts/mejoras-integrales-20261207/` (build-final.log, frontend-final.log, syntax-final.log, final-pg17.log, final-pg18.log, browser-final-accounts.log, docker-runtime-verified.log, local-readiness-final.json y checkpoint.json). TRX en `artifacts/mejoras-final-pg17-ddd082f087db4c56afd73a979aa274d7/` y `artifacts/mejoras-final-pg18-5fae79266bbc48eaae77bf530511da07/`. Capturas necesarias del ajuste móvil y búsqueda en `artifacts/browser-470c9ca1f7c74b0f9651c8765e1fcbec/evidencias/`.

Las primeras regresiones completas detectaron una discrepancia de proyecciones: ChangeContext/List devolvían incidentes sin etiquetas de categoría/responsable mientras Get sí las incluía. Se unificó la presentación autorizada y la carga por lote; las dos suites finales anteriores prueban la corrección. Se corrigió además el bloqueo del mantenedor al recargar una invitación revocada, con regresión de navegador; se protegieron los comandos por generación de contexto. Se conservaron también los logs de intentos interrumpidos para no confundirlos con la verificación final. Se evitó una conversión masiva de codificación rechazada por la revisión automática: app.js se reconstruyó desde su copia HEAD verificada con modificaciones explícitas.

Quedan comprobaciones manuales de accesibilidad con lector y zoom nativo, actualización del manual Word y evaluación con participantes; SMTP real queda a cargo de la configuración futura acordada. Esos límites no se presentan como resultados certificados. Los grafos se regeneran localmente; no se envía código a IA externa.

## Archivos principales de la entrega

| Área | Archivos o carpetas |
|---|---|
| API / contratos | HealthController, AccountAccessController, IncidentsController y Program; IAccountAccessService, IncidentSearchContracts, IncidentReportContracts e IOperationalReadiness |
| Servicios | AccountAccessService, SmtpAccountMailTransport, AccountRecoveryDispatcher; IncidentSearchService, IncidentReportService, OperationalReadinessService; proyecciones en IncidentService/IncidentChangeContextService/IncidentClosureReadinessService |
| Persistencia | OrganizationInvitation, OrganizationInvitationMapping, OpenIrpDbContext y migración 20261208031251 con snapshot |
| Web | incident-search, incident-navigation, account-access, change-comparison, diagnostic-messages e incident-report; API, app, home, workbench, ux, mantenimiento, vistas de incidente/playbook, estilos, index y gateway |
| Operación | Dockerfiles, .dockerignore, compose.app/base/dev/ai/gpu e infra/app; Initialize-AppDocker, Test-AppDocker, Backup-AppDocker, Test-AppBackup, Start-LocalApi y grant-runtime |
| Calidad | Workflows frontend/PostgreSQL; Test-ApiDisposable y Test-Browser; casos AccountAccess/IncidentReport/IncidentSearch/OperationalHealth, fixture por base clonada y pruebas web/e2e |
| Documentación | Esta guía, Estado_Proyecto, bitácora §73, planificación §87, Frontend_Local, Swagger_Local, README, protocolo y evaluacion/ |

Inventario completo de rutas locales modificadas/no versionadas y hashes del corte: `artifacts/mejoras-integrales-20261207/source-files.json`. Incluye los archivos previos de otros agentes como contexto; no implica atribuirnos sus cambios. Los archivos ignorados, datos privados y secretos no forman parte de ese inventario.
