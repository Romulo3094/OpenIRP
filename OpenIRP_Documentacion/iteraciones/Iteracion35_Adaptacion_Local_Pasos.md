# Iteración 35 — ADAPT_STEP local sin razonamiento

Fecha: 2026-10-29, America/Santiago. Workspace D:\Desarrollos\OpenIRP; rama feature/paso26-identidad-organizaciones.

**Estado: implementada y verificada. Base habitual a 29 migraciones, tras respaldo restaurado y ensayo; datos anteriores conservados. Frontend preservado. Sin commit/push/merge de esta entrega.**

**Actualización posterior:** la [Iteración 36](Iteracion36_Resumen_Local_Incidentes.md) incorpora el resumen estructurado por incidente y lleva la base habitual a 30 migraciones. Los conteos y pendientes de esta guía describen el cierre histórico de Iteración 35.

## Alcance

ADAPT_STEP produce orientación adaptada para una tarea autorizada según las capacidades efectivas declaradas. No reemplaza instrucciones del playbook, no crea pasos ni borradores y no ejecuta acciones. Las tareas, flags de obligatoriedad/aprobación/evidencias, dependencias, autorizaciones y cierres conservan sus flujos ordinarios. Aceptar la orientación no equivale a aprobar el paso ni a aceptar riesgo residual.

Se conservan qwen3:4b-instruct, think=false y /no_think, con rechazo de thinking/reasoning_content y bloques de pensamiento. No se descarga otro modelo ni existe fallback al modelo base/cloud. La etiqueta instalada puede declarar capacidad de razonamiento: se exige el modo sin razonamiento en cada petición, no se afirma que la etiqueta elimine esa capacidad.

## Contratos y uso

Rutas bajo `/api/organizations/{organization}/incidents/{incident}/executions/{execution}/tasks/{task}`:

- GET `adaptation-context`: AssistanceContext mínimo con Kind=ADAPT_STEP, revisiones, ContextToken e Input. Aplica el presupuesto del prompt de adaptación; no llama al modelo.
- POST `adaptation`: AdaptStep exige expectedIncidentRevision, expectedExecutionRevision, expectedContext y reason obligatorio. Cookie y CSRF. Devuelve AssistanceAssessmentItem con Kind=ADAPT_STEP y PromptVersion=openirp-adapt-step-v1.
- GET `assistance-assessments` y GET `assistance-assessments/{assessment}`: historial compartido que distingue tipo y prompt, con ReviewContext, revisión definitiva y vigencia.
- POST `assistance-assessments/{assessment}/review`: el flujo de Iteración 34 admite ACCEPTED/REJECTED también para adaptaciones. Cada evaluación tiene una decisión independiente y única; una explicación revisada no concede aceptación a una adaptación.

Obtener adaptation-context y copiar las tres precondiciones al POST. Tras recibir VALID, revisar la orientación y volver a consultar la evaluación para decidir con ReviewContext actual. Si cambia el contexto, no reutilizar la aceptación histórica: generar una evaluación nueva cuando el trabajo esté activo, o rechazar explícitamente la recomendación antigua con las precondiciones actuales.

La respuesta reutiliza el esquema openirp-assistance-v1 y el contrato StepExplanation: stepCode, guidance, cautions y assumptions. Ese nombre compartido del DTO no cambia Kind=ADAPT_STEP. Campos extra como steps, instrucciones sustitutivas, flags o dependencias se rechazan. AuthorizesExecution=false y OriginalResponseStored=false siempre. Una recomendación estructuralmente válida no certifica corrección semántica, equivalencia técnica ni suficiencia de recursos; requiere criterio humano.

## Contexto, permisos y vigencia

Mismo contexto mínimo autorizado de Iteración 33: código de categoría, evaluaciones explícitas y desconocidos conservados, paso inmutable con flags, capacidades efectivas y estados/códigos de predecesores. No se envían UUID, personas, títulos/descripciones libres del incidente, activos, notas/limitaciones libres, evidencias/archivos, contenido RESTRICTED ni motivo de solicitud. El texto autorizado del playbook sigue siendo contenido no confiable y podría contener datos introducidos por su autor: la selección de campos no constituye redacción semántica completa.

El prompt exige declarar carencias e incertidumbres, no inventar recursos o equivalencias y conservar controles. Los controles deterministas impiden modificar la estructura real y restringen el JSON; no garantizan que cada afirmación textual sea correcta. La orientación se trata como texto para revisión, sin interpretar HTML ni ejecutar comandos.

Cuenta, organización y membresía activas y sin lockout: ORG_ADMIN propio o ANALYST asignado actualmente al incidente/tarea. Sin acceso implícito PLATFORM_ADMIN ni VIEWER. Incidente IN_RESPONSE, ejecución IN_PROGRESS usable y tarea PENDING/BLOCKED/IN_PROGRESS para inferir. Ámbito completo de organización/incidente/ejecución/tarea, revisiones y contexto se comprueban antes y después del modelo. Revocar acceso deniega guardar/devolver la salida; cambios de contexto producen STALE sin recomendación, preservando la evaluación auditable.

La revisión de ambos tipos comprueba el par Kind/PromptVersion correcto. ACCEPTED exige vigencia actual; REJECTED admite una recomendación válida antigua con precondiciones actuales. No se modifican revisiones de negocio ni la huella de riesgo al guardar una evaluación o su revisión informativa.

## Operación y límites

Ambos tipos comparten adaptador y un único slot por instancia de API, sin cola: una explicación o adaptación concurrente recibe ai_busy. Siguen límite por defecto de 45 s (configurable 1–90), salida de 384 tokens, contexto 4096, temperatura 0, transporte loopback sin proxy/redirecciones/cookies, presupuestos de entrada sin truncar y validación/tamaños de salida. El trabajo manual sigue disponible ante INVALID/UNAVAILABLE/STALE. LocalAI.Enabled=false por defecto; revisar una recomendación no llama al modelo y funciona con IA apagada.

En este equipo, Windows reserva actualmente los puertos 7113 y 7443 para IPv4/IPv6 (SocketException 10013); no se cambiaron esas reservas ni se detuvieron servicios ajenos. El lanzador de la API agrega HttpsUrl opcional, restringido a HTTPS loopback y raíz sin usuario/query/fragment. Para probar con Swagger en un puerto comprobado disponible:

```powershell
$env:LocalAI__Enabled = 'true'
./ci/Start-LocalApi.ps1 -HttpsUrl https://localhost:7743
```

Abrir `https://localhost:7743/swagger/index.html`. La variable afecta la sesión y sus hijos; quitarla o establecer false para desactivar IA. No se habilita registro público ni se fabrican cuentas. El administrador inicial se aprovisiona según la guía del Paso 26. La opción HttpsUrl conserva el flujo anterior cuando se omite; el frontend y su configuración no se modificaron. El puerto es una elección local comprobada, no una garantía permanente de disponibilidad.

## Persistencia y migración

20261029152711_StepAdaptationAssistance amplía ck_assistance_values a los pares EXPLAIN_STEP/openirp-explain-step-v1 y ADAPT_STEP/openirp-adapt-step-v1. No agrega tablas ni reescribe evaluaciones/revisiones anteriores. Actualiza únicamente app.check_assistance_assessment() (tipo de la auditoría atómica) y app.check_assistance_review() (vigencia de ambos tipos). Se conservan append-only, unicidad de revisión y FK compuestas. Down rechaza retirar la migración si hay cualquier evaluación ADAPT_STEP, incluso fallida; sin adaptaciones restaura constraint y funciones anteriores.

InputHash identifica el JSON mínimo y PromptVersion permite reconstruir la plantilla usada; el mismo contexto puede tener hashes iguales en ambos tipos, distinguidos por Kind/PromptVersion. Solo se guarda la recomendación normalizada validada. No se habilita conservación de respuestas originales ni cifrado/retención pendientes.

## Verificación y evidencias

- Release, SDK .NET 10.0.403: **cero errores/advertencias**. EF sin diferencias pendientes de modelo en ambos motores. [Compilación](../../artifacts/adapt-step/build-final.log).
- Enfocadas nuevas **39/39 PG17**; regresión relacionada final **337/337 PostgreSQL 17.11 y 337/337 PostgreSQL 18.6**, sin fallidas/omitidas. Los 39 nuevos están incluidos en 337; no se suman. Selección: AdaptStep, AdaptTransport, AiReviews, LocalAi/LocalAiTransport, Executions, EvidenceReadiness, OperationalReviews, PlaybookDrafts, SecurityHolds y ClosureRisk. No es una nueva suite global completa.
- [337 PG17](../../artifacts/adapt-step-pg17-9ebd968171c54665b6e3e51fb38958bc/paso26-pg17.trx), [337 PG18](../../artifacts/adapt-step-pg18-8c1af362b47d44669599c4bc5a982106/paso26.trx), [39 enfocadas](../../artifacts/adapt-step-focused-pg17-8308e7dd0e4d4498a40bc8a84b63c346/paso26-pg17.trx), [matriz/hashes](../../artifacts/adapt-step/validation.json).
- Se verifican minimización/RESTRICTED excluido, incertidumbres, flags/DAG intactos, ausencia de aprobación automática, tipo/prompt y auditoría consistentes, revisión independiente, runtime SQL limitado, estados obsoletos durante inferencia, revocación de acceso, auditoría/rollback, aislamiento cruzado, migración/guard de downgrade, HTTP/CSRF/no-store, estructura extra, razonamiento/herramientas, destino/modelo prohibido, cancelación/timeout y slot compartido.
- Consulta real sintética **1/1 PG17**, resultado VALID con qwen3:4b-instruct sin salida de razonamiento: **12963 ms** de inferencia/transporte/validación del cliente. Medición puntual, no latencia garantizada. Ese mismo caso está incluido en 337 en modo determinista, no se suma. No se usaron datos del usuario ni se registró contenido original del modelo en artefactos. [Prueba real](../../artifacts/adapt-step-real-pg17-bd6fcdfe72644144b0b59fa6a1fd26de/paso26-pg17.trx).
- HTTPS en 7743: health/OpenAPI/Swagger 200, rutas nuevas y relacionadas comprobadas 401 anónimas; contratos tipados, Kind y revisiones requeridas presentes. Es una selección, no todos los endpoints; health es estático. Flujos autenticados en bases temporales. [Resultados](../../artifacts/adapt-step-http-ecc030bcecc040b886148ed58555f82b/results.json), [OpenAPI](../../artifacts/adapt-step-http-ecc030bcecc040b886148ed58555f82b/openapi.json).
- HttpsUrl se añadió al encontrar la reserva de Windows, después de las regresiones de backend. Se verificaron sintaxis PowerShell y el validador (HTTPS local válido; remoto/HTTP/ruta rechazados). El smoke real usó la misma URL mediante el DLL; no se afirma que las 337 pruebas ejecuten el lanzador PowerShell. Los fuentes/ensamblados .NET permanecieron idénticos a los probados. [Validador](../../artifacts/adapt-step/launcher-verified.txt).
- Respaldo completo local a 28 migraciones, SHA-256 **D77466A0D984CBC59504A1312AEF8922E03186FC909785EAECCBB17B73EF6E85**, restaurado y ensayado a 29 en PG17 aislado. [Restauración](../../artifacts/adapt-step/restore-verified.txt), [ensayo](../../artifacts/adapt-step/upgrade-restore-verified.txt).
- Aplicación solo a **openirp_dev, propietario openirp, 127.0.0.1:5433**, tras validar matriz, hashes de fuentes/ensamblados/SQL/respaldo, rama/HEAD y ausencia de cambios desde el respaldo. **29 migraciones**, ocho capacidades/tres categorías y todos los conteos e IDs de migración anteriores conservados. Sin cuentas o datos de negocio creados en la base habitual; cero adaptaciones. Todas las funciones anteriores conservadas salvo los dos guards revisados. Resultado idéntico al ensayo restaurado. [SQL](../../artifacts/adapt-step/StepAdaptationAssistance.sql), [esquema](../../artifacts/adapt-step/schema-verified.txt), [conservación](../../artifacts/adapt-step/dev-preserved.txt), [antes](../../artifacts/adapt-step/dev-before.json), [después](../../artifacts/adapt-step/dev-after.json).
- MCP **4309 nodos/13616 relaciones**; Graphify AST/HTML **3616 nodos/10406 relaciones/272 comunidades**, sin IA externa. Frontend, README y migraciones anteriores conservan sus hashes iniciales. Procesos temporales propios cerrados; servicios habituales conservados. Sin commit/push/merge; HEAD 85ec1ad.

## Archivos y siguiente desarrollo

[Inventario de cambios de esta entrega](../../artifacts/adapt-step/edited-files.json) respecto de la [línea base local](../../artifacts/adapt-step/baseline.json), que incluye el avance previo de Iteración 34 aún sin commit. Los cambios anteriores no se atribuyen a esta entrega.

Principales: AssistanceContracts.cs, OllamaLocalAssistant.cs, IncidentAssistanceService.cs, IncidentAssistanceReviewService.cs, AssistanceController.cs, AssistanceMapping.cs, migración 29/designer/snapshot, AdaptationTests.cs, AdaptationTransportTests.cs, ajustes de fixtures compartidos, ci/Start-LocalApi.ps1 y documentación.

Quedan SUMMARIZE_INCIDENT, PROPOSE_PLAYBOOK y conversión supervisada a PRIVATE, conservando publicación ordinaria y prohibición de degradar silenciosamente la estructura. Respuestas originales persistentes exigen política de claves/plazos/respaldos. RLS, separación de credenciales, políticas productivas de archivos y evaluación empírica siguen pendientes; ADAPT_STEP no concluye toda la API.
