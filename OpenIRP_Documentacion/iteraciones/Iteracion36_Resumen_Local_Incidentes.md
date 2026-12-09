# Iteración 36 — SUMMARIZE_INCIDENT local sin razonamiento

Fecha: 2026-10-29, America/Santiago. Workspace D:\Desarrollos\OpenIRP; rama feature/paso26-identidad-organizaciones.

**Estado: implementada y verificada. Base habitual a 30 migraciones, tras respaldo restaurado y ensayo, con datos y funciones anteriores conservados. Frontend preservado.**

## Alcance y minimización

SUMMARIZE_INCIDENT resume el **estado estructurado actual**, no reconstruye el relato o las causas del incidente. Se envían código de categoría, estado, severidad actual/máximo histórico, CIA, alcance, afectación operacional y criticidad declarados, con null conservado para desconocidos. Incluye conteos de ejecuciones (total/activas/completadas/canceladas) y tareas (total/pendientes/bloqueadas/en curso/completadas/omitidas) del mismo incidente y organización.

No se envían UUID, personas, títulos/descripciones/resoluciones libres, activos, instrucciones de pasos, nombres de playbooks, notas, capacidades libres, evidencias, archivos, contenido RESTRICTED ni motivos de solicitud/revisión. La clasificación por código sigue siendo información del incidente; no se afirma anonimización semántica de todos los valores introducidos por administradores.

Las tareas de ejecuciones canceladas permanecen en sus conteos históricos. Un conteo pendiente no autoriza trabajo y COMPLETED no demuestra eficacia técnica. El resumen no evalúa suficiencia de evidencia, cobertura, bloqueos, autorizaciones o riesgo residual, y no reemplaza sus endpoints operativos. El prompt exige conservar incertidumbres, no inventar hechos ni certificar resolución/cierre. La validación JSON no comprueba cada afirmación semántica: hace falta criterio humano. La salida debe mostrarse como texto no confiable, sin ejecutar comandos ni resolver URLs.

## Contratos y permisos

Rutas bajo `/api/organizations/{organization}/incidents/{incident}`:

- GET `summary-context`: instantánea consistente con IncidentRevision, ContextToken e IncidentSummaryInput mínimo. No llama al modelo.
- POST `summaries`: SummarizeIncident exige expectedIncidentRevision, expectedContext y reason no vacío, máximo 2000 y sin NUL. Cookie y CSRF.
- GET `summaries`: historial paginado, skip 0–1000000 y limit 1–100; orden por fecha/ID.
- GET `summaries/{assessment}`: evaluación, resumen normalizado, revisión y contexto de revisión actuales.
- POST `summaries/{assessment}/review`: ReviewIncidentSummary con decision Accepted/Rejected explícita, expectedIncidentRevision, expectedContext y reason. Una decisión definitiva por evaluación.

Cuenta, organización y membresía activas, sin lockout. Solo ORG_ADMIN de la propia organización o ANALYST **asignado al incidente completo**. Estar asignado únicamente a una tarea no concede este contexto agregado. VIEWER, analista no asignado y PLATFORM_ADMIN sin membresía elegible no acceden. El ámbito completo se comprueba en lectura, generación y revisión, sin tomar prestada una evaluación de otra organización o incidente.

Se admite resumir incidentes sin ejecución y estados terminales; no los reabre ni modifica. Las respuestas llevan no-store. La inferencia recibe únicamente Input; los identificadores del contexto HTTP y las precondiciones no se envían al modelo.

## Modelo, incertidumbre y resultado

Continúan qwen3:4b-instruct, think=false y /no_think; sin descarga, cloud ni fallback al modelo base. La etiqueta puede declarar capacidad de razonamiento: se fuerza el modo por solicitud y se rechaza thinking/reasoning_content o bloques de pensamiento no vacíos. Los tres tipos comparten transporte loopback, validación de modelo/digest observado y un único slot por instancia de API, sin cola.

Prompt openirp-summarize-incident-v1; esquema openirp-incident-summary-v1. Salida con exactamente overview, cautions y unknowns: overview 1–3000 caracteres, hasta ocho elementos de 1–500 en cada lista. Se rechazan duplicados, campos extra (incluidas decisiones/cierre), tipos erróneos, HTML/control, herramientas, truncación, otros modelos y razonamiento. El prompt pide dos frases y hasta dos elementos por lista para brevedad; no es una validación semántica de número de frases.

Siguen num_predict=384, num_ctx=4096, temperatura 0, tamaño acotado de envelope/contenido, presupuesto de entrada sin truncar y tiempo por defecto 45 s, configurable 1–90. Cancelación libera el slot; concurrencia recibe ai_busy. LocalAI.Enabled=false por defecto. La revisión no llama al modelo y funciona con IA apagada. El trabajo manual conserva sus controles ante fallo.

Resultados: VALID, INVALID, UNAVAILABLE, STALE. Solo VALID contiene resumen normalizado; los otros resultados no se pueden aceptar/rechazar. RequiresHumanReview identifica una evaluación válida pendiente de decisión; ReviewStatus es NOT_APPLICABLE para fallos. AuthorizesExecution=false, AuthorizesClosure=false, OriginalResponseStored=false siempre.

## Consistencia, revisión y auditoría

app.incident_summary_input(org,incident) materializa exclusivamente los 13 campos estructurados y conteos autorizados por el servicio, en una instantánea RepeatableRead. No es una función SECURITY DEFINER. El hash conserva los bytes UTF-8 exactos del JSON enviado; la comparación SQL utiliza JSONB para comprobar igualdad semántica de ese contexto.

La inferencia ocurre fuera de transacciones/bloqueos de negocio. Al guardar se adquiere el gate PostgreSQL compartido (1869636978,26), se revalida autorización y se compara revisión, contexto risk-v1 **e Input exacto**. Cambios producen STALE sin resumen; pérdida de acceso deniega guardar/devolver. Evaluación y evento ai.summary.evaluated se confirman o revierten juntos. No cambia la revisión del incidente, las ejecuciones, los pasos ni el contexto de riesgo por guardar un registro informativo.

Para revisar, volver a consultar la evaluación y copiar sus precondiciones de ReviewContext. ACCEPTED exige que siga vigente. REJECTED permite una evaluación válida antigua con autorización y precondiciones actuales. Una aceptación histórica queda registrada pero IsAcceptanceCurrent pasa a false si cambia el contexto; no se sobrescribe. Dos revisores concurrentes tienen un solo ganador. La revisión comparte transacción con ai.summary.reviewed y tampoco concede ejecución/cierre. No se exige un revisor distinto del solicitante ni se presenta como doble control independiente.

## Persistencia y migración

20261029164137_IncidentSummaryAssistance agrega app.incident_summary_assessments (20 columnas) y app.incident_summary_reviews (12), con FK compuestas de organización/incidente/evaluación, FK de actor, índices de ámbito/paginación y unicidad por evaluación revisada. Historial append-only en EF y SQL: seis triggers, dos diferidos; cuatro funciones nuevas. No se modifican las funciones anteriores ni las tablas de asistencia por tarea. Down rechaza retirar la migración si existe cualquier evaluación o revisión de resumen.

Los guards comprueban actor actual, ámbito, auditoría atómica, hash/forma de contexto, resumen válido correspondiente al Input actual exacto y vigencia de decisión. Runtime solo recibe SELECT/INSERT en las dos tablas. No se conserva el envelope ni contenido original del modelo: solo contexto mínimo, metadatos, motivo humano y resumen normalizado validado. La auditoría de éxito incluye referencias/metadatos, sin texto de resumen ni motivos. Siguen pendientes RLS/separación operativa completa, claves/retención de originales y cola durable de auditoría de rechazo; estas protecciones no equivalen a aislamiento frente a un propietario PostgreSQL privilegiado.

## Arranque local

Con servicios y aprovisionamiento administrativo existentes:

```powershell
$env:LocalAI__Enabled = 'true'
./ci/Start-LocalApi.ps1 -HttpsUrl https://localhost:7743
```

Swagger en `https://localhost:7743/swagger/index.html`. Se usa 7743 porque se comprobaron reservas Windows en 7113/7443; no se cambian las reservas ni el frontend. Obtener summary-context, solicitar summaries y revisar después la evaluación con ReviewContext actual. Para desactivar IA, quitar la variable o establecer false. No se crean cuentas demo ni se habilita registro público.

## Verificaciones

Compilación final Release, SDK .NET 10.0.403, **cero errores/advertencias**. [Compilación](../../artifacts/incident-summary/build-final-verified.log). EF sin diferencias pendientes de modelo en ambos motores. La generación inicial de pruebas superó el límite de comando de Windows y se dividió en escrituras; se corrigieron orden de argumentos de un fixture y una advertencia de SQL de prueba antes de ejecutarlas.

Enfocadas iniciales **59/59 PG17**; luego se ajustó el guard EF para no descartar cambios pendientes y se congelaron fuentes/ensamblados. Regresión relacionada **final: 396/396 PostgreSQL 17.11 y 396/396 PostgreSQL 18.6**, sin fallidas/omitidas. Los **59 nuevos están incluidos en 396**, no se suman. Selección IncidentSummary/SummaryTransport más AdaptStep/AdaptTransport, AiReviews, LocalAi/LocalAiTransport, Executions, EvidenceReadiness, OperationalReviews, PlaybookDrafts, SecurityHolds y ClosureRisk. No es una nueva suite global completa.

Se cubren contexto SQL, permisos/asignación completa, minimización, independencia de ejecución/cierre, estados terminales, revalidación, historial, SQL forjado, rollback, concurrencia real, runtime limitado, HTTP/CSRF, transporte y migración protegida. [396 PG17](../../artifacts/incident-summary-pg17-3ee7ec3db52a41fe93eaaf23a1e9c855/paso26-pg17.trx), [396 PG18](../../artifacts/incident-summary-pg18-d39c768b9475475bb1bee4fbd5b9a753/paso26.trx), [59 enfocadas](../../artifacts/incident-summary-focused-pg17-e38c35df303e46cda4ca9cc7792eae1e/paso26-pg17.trx), [matriz y hashes](../../artifacts/incident-summary/validation.json).

Consulta real sintética **1/1 PG17**, resultado VALID, modelo qwen3:4b-instruct, digest observado 0edcdef34593eac1aa2be9c7d06c432dcf81945adca5eca2f27662c18f168ba0, sin salida de razonamiento, **12796 ms** de inferencia/transporte/validación del cliente. Medición puntual, no garantía de latencia; el mismo caso está en modo determinista dentro de la selección y no se suma. No se usan datos del usuario ni se guardan cuerpos originales en artefactos.

HTTPS/OpenAPI/Swagger en 7743 comprobados; los cinco endpoints nuevos y los relacionados revisados responden 401 anónimos; contratos y revisiones/decisión requeridas presentes. Health es estático y el smoke no representa todos los endpoints. Autenticación/CSRF en bases temporales. [Resultados](../../artifacts/incident-summary-http-7cc3742e25e44cdaa59031e701cf336c/results.json).

Respaldo completo local de 29 migraciones, SHA256 **E7CDFBFE3CB73AE97FC56FF347661AA1F739B2F06322810EA0884AF9165B33F5**, restaurado y ensayado a 30 en PG17 aislado; conteos e IDs de migración y todas las funciones previas conservados. Migración **20261029164137_IncidentSummaryAssistance aplicada solo a openirp_dev local, propietario openirp, 127.0.0.1:5433**, tras comprobar matriz final, hashes, rama/HEAD, respaldo restaurado y ausencia de cambios desde ese respaldo. Estado posterior idéntico al ensayo: **30 migraciones**, ocho capacidades/tres categorías y todos los conteos e IDs de migración anteriores conservados. Las dos tablas nuevas están vacías; no se crearon usuarios ni datos de negocio en la base habitual. Todas las funciones anteriores conservan su definición. [SQL](../../artifacts/incident-summary/IncidentSummaryAssistance.sql), [esquema](../../artifacts/incident-summary/schema-verified.txt), [conservación](../../artifacts/incident-summary/dev-preserved.txt), [antes](../../artifacts/incident-summary/dev-before.json), [después](../../artifacts/incident-summary/dev-after.json). [Restauración](../../artifacts/incident-summary/restore-verified.txt), [ensayo](../../artifacts/incident-summary/upgrade-restore-verified.txt).

[Fuentes congelados](../../artifacts/incident-summary/verified-source.json), [ensamblados](../../artifacts/incident-summary/verified-assemblies.json), [prueba real](../../artifacts/incident-summary-real-pg17-52da8b047277422cb4389521f7348775/paso26-pg17.trx). [Inventario de archivos editados/nuevos](../../artifacts/incident-summary/edited-files.json) respecto de la [línea base preservada](../../artifacts/incident-summary/baseline.json), sin atribuirle cambios de entregas anteriores. Principales: contratos IncidentSummaryContracts y ampliación ILocalAssistant, entidades de evaluación/revisión, IncidentSummaryService, mapping/DbContext, IncidentSummariesController, migración30/designer/snapshot, transporte Ollama compartido, pruebas y ci/grant-runtime.sql; documentación maestra/bitácora actualizadas.

MCP **4566 nodos/14463 relaciones**; Graphify AST/HTML **3782 nodos/10963 relaciones/277 comunidades**, sin IA externa. Frontend, README, lanzadores y migraciones anteriores conservan sus hashes iniciales. Servidores/API propios de pruebas cerrados, servicios habituales conservados. Sin commit, push ni merge de esta iteración; HEAD sigue 85ec1ad.

## Siguiente alcance

PROPOSE_PLAYBOOK y conversión supervisada a borrador PRIVATE, conservando publicación ordinaria y prohibición de degradar silenciosamente controles. Enriquecer el resumen con relatos/evidencias requiere una definición explícita del contexto autorizado y no forma parte de este resumen estructurado. Retención/cifrado de originales, RLS/separación, políticas productivas de archivos y evaluación empírica permanecen pendientes.
