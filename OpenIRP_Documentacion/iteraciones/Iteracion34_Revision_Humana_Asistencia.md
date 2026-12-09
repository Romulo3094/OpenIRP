# Iteración 34 — Revisión humana definitiva de asistencia

Fecha: 2026-10-27, America/Santiago. Workspace D:\Desarrollos\OpenIRP; rama feature/paso26-identidad-organizaciones.

**Estado: implementada y verificada localmente. Base habitual actualizada de 27 a 28 migraciones tras respaldo restaurado y ensayo; datos anteriores conservados. Frontend preservado.**

**Actualización posterior:** la [Iteración 35](Iteracion35_Adaptacion_Local_Pasos.md) incorpora ADAPT_STEP al mismo flujo de revisión y lleva la base habitual a 29 migraciones. Los pendientes y conteos de esta guía corresponden al cierre histórico de la entrega 34.

## Alcance y decisiones

Una recomendación EXPLAIN_STEP estructuralmente VALID puede recibir una única decisión humana definitiva: ACCEPTED o REJECTED. La unicidad corresponde a cada evaluación, no a la tarea ni al contexto: varias consultas pueden producir evaluaciones distintas. La revisión no solicita otra inferencia y funciona aunque LocalAI.Enabled=false o el modelo esté apagado. Continúan qwen3:4b-instruct, think=false, /no_think y las validaciones de Iteración 33, sin cambios en su transporte.

ACCEPTED expresa pertinencia según el revisor humano; no certifica corrección técnica, no completa ni desbloquea tareas, no concede aprobación, no autoriza ejecución y no acepta riesgo de cierre. No sustituye los controles existentes. No se exige un segundo revisor independiente: el solicitante elegible también puede revisar su propia recomendación. La política conserva los actores previstos en §10 del plan: administrador local o analista asignado.

Solo se permite aceptar una recomendación vigente: incidente IN_RESPONSE, ejecución IN_PROGRESS usable, tarea PENDING/BLOCKED/IN_PROGRESS y revisiones, contexto risk-v1, prompt y esquema coincidentes. Un cambio posterior conserva la decisión y su motivo originales, pero IsAcceptanceCurrent pasa a false. No hay sobrescritura, revocación ni herencia entre evaluaciones; si se necesita otra recomendación se genera y revisa una evaluación nueva cuando el trabajo permita inferir.

REJECTED también admite una recomendación que ya no está vigente, incluidas tareas/ejecuciones terminales o bloqueos de seguridad. Exige autorización actual y las precondiciones actuales obtenidas de una nueva consulta. INVALID, UNAVAILABLE y STALE no contienen una recomendación válida revisable y rechazan cualquier decisión.

## Endpoints y uso

Bajo `/api/organizations/{organization}/incidents/{incident}/executions/{execution}/tasks/{task}`:

- GET `assistance-assessments/{assessment}`: evaluación con recomendación, revisión existente y ReviewContext actual, en una instantánea consistente; no-store.
- POST `assistance-assessments/{assessment}/review`: ReviewAssistance con decision (Accepted/Rejected), expectedIncidentRevision, expectedExecutionRevision, expectedContext y reason obligatorio (1–2000 caracteres, sin NUL). Cookie y CSRF.
- GET `assistance-assessments`: el historial existente agrega Review, ReviewStatus, IsAcceptanceCurrent y ReviewContext por elemento, manteniendo paginación acotada. Las revisiones se cargan por lote.

Primero consultar la evaluación; copiar IncidentRevision, ExecutionRevision y ContextToken de **ReviewContext** al POST. No copiar precondiciones históricas de la evaluación cuando el contexto haya cambiado. CanAccept/CanReject son información de esa instantánea, no autorización futura: el POST revalida todo bajo el gate transaccional. Después de decidir, consultar otra vez para ver la revisión y vigencia actuales.

Review contiene ID de decisión y evaluación, decisión, motivo, AssessmentWasCurrent, revisiones/contexto que se revisaron, actor, correlación y fecha. AuthorizesExecution=false siempre. ReviewStatus identifica ausencia de decisión como PENDING; para resultados no VALID, ReviewContext.CanAccept y CanReject son false y el POST rechaza decidir. RequiresHumanReview deja de indicar una revisión pendiente al existir una decisión definitiva. IsCurrent describe vigencia técnica del contexto, incluso si la recomendación fue rechazada; IsAcceptanceCurrent exige además ACCEPTED.

## Permisos, aislamiento y concurrencia

Cuenta, organización y membresía activas, sin lockout; ORG_ADMIN de la propia organización o ANALYST asignado actualmente al incidente o a la tarea exacta. VIEWER, analista no asignado y PLATFORM_ADMIN sin membresía elegible carecen de acceso. Cada recurso de la ruta y la evaluación deben coincidir en organización/incidente/ejecución/tarea. La decisión no permite acceso a evidencias ni a contenido RESTRICTED.

El POST adquiere el gate PostgreSQL compartido (1869636978,26), después revalida actor, ámbito, resultado, ausencia de decisión, revisiones y contexto. Dos decisiones simultáneas tienen un único ganador; la otra recibe 409 ai_assessment_already_reviewed. Precondiciones desactualizadas: 409 stale_ai_review_context. Aceptar una recomendación antigua: 409 ai_current_recommendation_required. No se cambia ninguna revisión o estado de negocio ni la huella de riesgo por registrar una revisión informativa.

## Persistencia

Migración 20261028015408_HumanAssistanceReviews agrega app.assistance_reviews y una clave alternativa compuesta en assistance_assessments; no modifica funciones anteriores. FK compuesta impide tomar prestada una evaluación de otra organización/tarea. Índice único por AssessmentId, índice del ámbito y FK de actor indexada. Tabla append-only, protección EF y SQL contra UPDATE/DELETE/TRUNCATE; guard diferido valida actor vigente, contexto actual, indicador de vigencia y auditoría ai.assistance.reviewed en la misma transacción. Runtime recibe SELECT/INSERT. Down rechaza eliminar revisiones existentes.

Solo se persiste motivo humano y referencias/contexto de revisión; no se duplica contenido del modelo ni se habilita conservación de respuestas originales, cifrado pendiente o herramientas automáticas. La auditoría de éxito contiene referencias/decisión/vigencia, sin motivo ni texto de recomendación. El fallo de auditoría revierte la decisión y permite reintento. Las limitaciones de auditoría de rechazo, propietario SQL privilegiado, RLS y separación de credenciales siguen siendo las documentadas.

## Verificaciones

- Compilación final Release, SDK .NET 10.0.403: cero errores y advertencias. [Resultado](../../artifacts/ai-review/build-final-corrected.log). EF sin diferencias pendientes de modelo en ambos motores.
- Selección relacionada: **296/296 PostgreSQL 17.11 y 296/296 PostgreSQL 18.6**, sin fallidas/omitidas. Incluye 37 casos nuevos. Se añadieron después dos casos específicos de acceso cruzado con membresía en ambas organizaciones y bloqueo de seguridad: **2/2 por motor**. Cobertura combinada de **298 IDs distintos aprobados por motor, incluidos 39 nuevos**; no es una única ejecución de 298/298 ni una nueva suite global completa. La cuenta runtime limitada también registra y lee revisiones sin poder modificarlas.
- [296 PG17](../../artifacts/ai-review-pg17-18dddc304f2b43f1a7e4472c70025f3c/paso26-pg17.trx), [296 PG18](../../artifacts/ai-review-pg18-af69536a86d44e54ae1973b28b16f7eb/paso26.trx), [2 adicionales PG17](../../artifacts/ai-review-extra-pg17-0b21f1f586df400eaf5c8668fcac7847/paso26-pg17.trx), [2 adicionales PG18](../../artifacts/ai-review-extra-pg18-2822711a0df745c38a9f437351475b89/paso26.trx), [matriz y hashes](../../artifacts/ai-review/validation.json).
- Se verifican decisión única/concurrencia real bajo el gate, actor/asignación/lockout vigentes, ámbitos compuestos y organización cruzada, precondiciones explícitas, rechazo de salidas sin recomendación, aceptación obsoleta/terminal/bloqueada prohibida, rechazo histórico autorizado, inmutabilidad EF/SQL, guard contra inserciones forjadas, auditoría atómica/rollback/reintento, downgrade sin pérdida, HTTP/CSRF/no-store y revisión con IA deshabilitada. La aceptación no satisface la aprobación de un paso.
- Los dos casos adicionales no modificaron código de negocio. Su primer build detectó un namespace incorrecto del enum en el fixture; corregido antes de ejecutar. Los cuatro ensamblados de API finales son idénticos, por SHA-256, a los de ambas regresiones. [Hashes de ensamblados](../../artifacts/ai-review/business-assemblies.json), [fuentes de negocio](../../artifacts/ai-review/verified-business-source.json). No se repitió inferencia real: esta iteración no cambia el adaptador ni solicita IA al revisar.
- El lanzador de PostgreSQL 18 quedó inicialmente esperando la salida heredada/procesos descendientes de pg_ctl en Windows. Se detuvieron únicamente sus clústeres temporales y se corrigió a proceso oculto con WaitForExit del padre. El clúster final completó todas las pruebas y se detuvo; no se tocaron otros servidores.
- Respaldo completo de openirp_dev a 27 migraciones, SHA-256 **D52001A0242F9307613689DA6A6E401C86C90C719670E6B708D0A74FD7B17805**, restaurado en PG17 aislado y ensayado a 28. Todos los conteos e IDs de migración y las definiciones de funciones anteriores se conservaron. [Restauración](../../artifacts/ai-review/restore-verified.txt), [ensayo](../../artifacts/ai-review/upgrade-restore-verified.txt).
- Migración 20261028015408_HumanAssistanceReviews aplicada **solo a openirp_dev, propietario openirp, 127.0.0.1:5433**, tras validar rama/HEAD, matriz, hashes de código/ensamblados/SQL/respaldo y que la base no cambió desde el respaldo. Resultado idéntico al ensayo restaurado: **28 migraciones**, ocho capacidades/tres categorías y todos los conteos/funciones previos conservados. assistance_reviews vacía; no se crearon cuentas ni datos de negocio. Esquema verificado: 15 columnas, dos FK, índice único y tres triggers (uno diferido), dos funciones nuevas. [SQL](../../artifacts/ai-review/HumanAssistanceReviews.sql), [esquema](../../artifacts/ai-review/schema-verified.txt), [conservación](../../artifacts/ai-review/dev-preserved.txt), [antes](../../artifacts/ai-review/dev-before.json), [después](../../artifacts/ai-review/dev-after.json).
- HTTPS: health/OpenAPI/Swagger 200; rutas nuevas GET individual y POST revisión, más las rutas relacionadas comprobadas, responden 401 anónimos. Enum textual y decisión/revisiones obligatorias presentes en OpenAPI. Es una selección de endpoints; health es estático. Flujos autenticados y CSRF se verificaron en bases temporales. [Resultados](../../artifacts/ai-review-http-42217f8ded384ecba9e757b7eccbc89b/results.json), [OpenAPI](../../artifacts/ai-review-http-42217f8ded384ecba9e757b7eccbc89b/openapi.json).
- Índice MCP y Graphify AST/HTML actualizados, sin IA externa; conteos finales en la matriz. Frontend dedicado y README conservan sus hashes iniciales; los textos de frontend de la bitácora se preservaron. No se hizo commit, push ni merge de esta iteración; HEAD continúa 85ec1ad, cuyo push anterior estaba expresamente autorizado.

[Inventario exacto de archivos editados/nuevos](../../artifacts/ai-review/edited-files.json), respecto de los [hashes de partida](../../artifacts/ai-review/baseline.json). No atribuir a esta iteración los archivos de frontend que ya estaban pendientes.

## Archivos principales

- apps/api/OpenIRP.Application/Assistance/AssistanceContracts.cs y OpenIRP.Api/Controllers/AssistanceController.cs.
- apps/api/OpenIRP.Domain/Entities/AssistanceReview.cs.
- apps/api/OpenIRP.Infrastructure/Incidents/IncidentAssistanceReviewService.cs y cambios de consulta en IncidentAssistanceService.cs.
- apps/api/OpenIRP.Infrastructure/Persistence/Configurations/AssistanceReviewMapping.cs, AssistanceMapping.cs, OpenIrpDbContext.cs y migración/snapshot.
- apps/api/OpenIRP.IntegrationTests/AssistanceReviewTests.cs, AssistanceTests.cs y fixture de TRUNCATE en PlaybookDraftPersistenceTests.cs.
- ci/grant-runtime.sql; esta guía, plan maestro y bitácora.

## Próximo alcance

ADAPT_STEP, SUMMARIZE_INCIDENT, PROPOSE_PLAYBOOK y conversión supervisada a borrador PRIVATE permanecen pendientes. La publicación posterior conservará el flujo ordinario. No se habilitan respuestas originales persistentes hasta definir claves, plazos y respaldos; tampoco ejecución automática.
