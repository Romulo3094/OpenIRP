# Iteración 37 — propuestas de playbooks supervisadas

Fecha: 2026-10-30, America/Santiago. Workspace D:\Desarrollos\OpenIRP. Rama feature/paso26-identidad-organizaciones.

**Subfases37A–37D: contrato/compilador, contexto, transporte, generación/historial y rechazo definitivo implementados. La conversión a PRIVATE se completó en [Iteración38](Iteracion38_Conversion_Propuestas_PRIVATE.md). Las verificaciones se detallan por subfase.**

## Entrega 37A

PlaybookProposalCompiler prepara un candidato en memoria a partir de una plantilla estructurada que el futuro servicio deberá obtener con autorización. La respuesta no confiable admite exactamente steps, cautions y assumptions. Cada sugerencia tiene exclusivamente stepCode y guidance; puede referirse a un subconjunto de pasos existentes, sin códigos desconocidos ni duplicados.

La salida copia título, categoría, objetivo, instrucciones generales, orden, fases, flags de obligatoriedad/aprobación/evidencia, requisitos y niveles de capacidades y todas las dependencias desde la plantilla. Mantiene las instrucciones originales de cada paso y agrega la orientación propuesta al final, identificada como pendiente de revisión humana. Los pasos sin sugerencia permanecen iguales. No hay reemplazo silencioso, truncamiento ni reparación automática de una plantilla inválida.

Esquema lógico openirp-playbook-proposal-notes-v1, tipo PROPOSE_PLAYBOOK. Máximo 16384 bytes UTF-8; 1–100 sugerencias de hasta 1500 caracteres; hasta ocho cautions y ocho assumptions de hasta 500 caracteres. El resultado final debe respetar los límites ordinarios de borradores, incluidas las instrucciones de paso de hasta 8000 caracteres. Se rechazan campos extra/duplicados, tipos incorrectos, HTML, controles y caracteres de formato Unicode en notas. El error de propuesta es fijo, sin devolver su texto inválido.

Las colecciones se copian y se entregan como solo lectura, sin compartir las listas mutables del llamador. El compilador no realiza autorización, inferencia, acceso a archivos, SQL ni cambios de estado. RequiresHumanReview=true; AuthorizesExecution=false y AuthorizesPublication=false. OriginalResponseStored=false describe esta preparación sin persistencia, no una política de retención nueva.

La validación estructural existente de borradores se extrajo a PlaybookDraftValidator en Application. PlaybookDraftService delega en la misma política; mantiene la validación de referencias activas, transacciones, permisos y auditoría en Infrastructure. No se modificaron las reglas estructurales del flujo manual.

## Alcance y pendientes acumulados

Preservar estructura y texto original no demuestra que una recomendación sea técnicamente correcta o compatible con las instrucciones. La revisión humana sigue siendo necesaria. El compilador no transforma texto en comandos ni certifica equivalencia, suficiencia de capacidades o cierre.

Pendiente de implementar y verificar:

1. Contexto mínimo autorizado, revisiones/hash y transporte local: implementados en37B según el contrato siguiente. En37A no había llamadas nuevas al modelo. Conectados al flujo persistente con revalidación posterior a inferir en37C.
2. Evaluaciones y propuestas PENDING persistentes, historial y revalidación posterior a inferir: incorporados en37C, según el contrato final.
3. Rechazo o conversión explícita ORG_ADMIN de una propuesta vigente a un nuevo borrador PRIVATE, con decisión única, control de concurrencia y auditoría en la misma transacción. Nada de publicación ni ejecución automática.
4. Pruebas PostgreSQL de esos nuevos flujos, ámbito, cambios concurrentes, rollback y permisos SQL limitados; endpoints autenticados y CSRF. El contrato en memoria no sustituye estas verificaciones.

La conversión deberá revalidar categoría/capacidades y autorización actuales, vincular el resultado al contexto exacto y pasar por la política ordinaria de revisión/publicación después del borrador. Esta subfase no habilita propuestas desde cero ni permite modificar controles mediante JSON del modelo.

## Verificación de 37A

Release con SDK10.0.403: cero errores y advertencias. Selección relacionada **95/95 en PostgreSQL18.6**, incluidos **51 casos nuevos** del compilador, sin fallidas ni omitidas. No es una ejecución global ni una prueba del transporte futuro. EF sin diferencias pendientes de modelo. Migraciones y bootstrap verificados únicamente en base temporal, cuyo servidor se detuvo después. No se repitió PG17 porque Docker estaba detenido. MCP4636 nodos/14652 relaciones; Graphify AST/HTML3840/11094/280 comunidades, sin IA externa.

[TRX PostgreSQL18](../../artifacts/playbook-proposal-contract-pg18-6979f563e29a40afb5713ab9841bc1c7/paso26.trx).

Sin nueva migración, endpoint ni cambios al modelo EF. La base habitual no se abrió ni modificó: Docker no estaba disponible durante esta entrega. No se afirma una nueva comprobación de sus conteos ni del estado actual del modelo real. Las migraciones/pruebas se limitan al clúster temporal propio. Sin nueva inferencia real ni afirmación de latencia. Frontend, README, lanzadores y avance anterior preservados; sin commit/push/merge.

Evidencias locales ignoradas por Git en artifacts/playbook-proposal-contract/: baseline.json, build.log, pg18.log, validation.json, edited-files.json y logs de grafos. Los resultados TRX permiten distinguir las pruebas nuevas del flujo manual existente.


## Subfase37B — contexto autorizado y transporte local

Entrega: 2026-10-30, America/Santiago. No hay nueva migración ni cambio de esquema.

### Consulta HTTP

GET `/api/organizations/{organization}/incidents/{incident}/playbook-proposal-context?playbook={playbookId}&version={versionId}` requiere autenticación y devuelve no-store. Solo ORG_ADMIN activo de la organización, con cuenta activa/sin lockout y organización/membresía activas. Un PLATFORM_ADMIN necesita además esa membresía local explícita. ANALYST, incluso asignado al incidente, y VIEWER no acceden.

La lectura usa una instantánea RepeatableRead. La plantilla debe pertenecer a un playbook PUBLIC o PRIVATE de la misma organización; ser su versión publicada vigente con categoría activa coincidente con el incidente; y mantener activas todas las capacidades referenciadas. Una retirada de seguridad efectiva, incluso heredada por procedencia, bloquea la fuente. Borradores, versiones archivadas/no vigentes y fuentes privadas de terceros se rechazan. El contexto puede consultarse sin ejecución y con IA apagada; esta lectura no crea propuestas ni altera revisiones/estados.

La respuesta separa identificadores/precondiciones del Input. Incluye IncidentRevision, PlaybookRevision, VersionId, TemplateHash, InputHash y ContextToken proposal-v1. El token vincula organización/incidente, revisión del incidente, playbook/versión/revisión, hash de plantilla completa, hash de entrada y contexto semántico risk-v1. Una nueva revisión del playbook lo cambia aunque su versión publicada y la entrada permanezcan iguales. Es una huella de comparación, no un permiso ni una firma criptográfica de autorización. La futura escritura debe releer y comparar todo tras inferir y bajo el gate al convertir.

### Datos enviados al modelo

PlaybookProposalInput contiene cinco campos: schemaVersion, incident, steps, dependencies y requirements. Incident incorpora código de categoría/estado y evaluaciones estructuradas de severidad/máximo, CIA, alcance, impacto y criticidad; los desconocidos permanecen null. Steps conserva códigos, orden, fases, instrucciones originales y los tres flags de control. Las dependencias usan códigos; los requisitos usan código de capacidad, nivel REQUIRED/RECOMMENDED y código de paso opcional.

Se excluyen como campos identificadores, cuentas/personas, título/descripción/resolución del incidente, evidencias/RESTRICTED/archivos, títulos/objetivos/instrucciones generales del playbook y motivos. Las instrucciones originales de pasos sí son texto no confiable necesario para esta asistencia; su contenido no se anonimiza semánticamente. El catálogo requerido no demuestra disponibilidad de recursos ni equivalencia técnica. Todavía no se añade el perfil de disponibilidad organizacional/incidente: el prompt exige no suponerlo.

### Transporte

ILocalAssistant.ProposeAsync usa exclusivamente qwen3:4b-instruct, think=false, /no_think, stream=false, temperatura0, num_predict384 y num_ctx4096. Prompt openirp-propose-playbook-notes-v1; esquema openirp-playbook-proposal-notes-v1. Comparte el único slot por proceso con EXPLAIN_STEP/ADAPT_STEP/SUMMARIZE_INCIDENT, sin cola; mantiene loopback IP literal, sin proxy/redirecciones/cookies en el cliente real, timeout45s por defecto configurable1–90, cancelación y límites de bytes existentes. No descarga modelos ni usa fallback/cloud; deshabilitado por defecto.

El esquema propio solo admite steps/cautions/assumptions y enumera códigos existentes. PlaybookProposalCompiler.Parse comparte la validación estricta con Compile; incluye rechazo de Unicode inválido que no se puede decodificar. Los resultados normales contienen solo ProposalNotes, nunca payloads de otro tipo. VALID significa notas estructuralmente válidas, no aceptación humana, compilación persistida o permisos.

El presupuesto incluye entrada y prompt/esquema, reserva de salida y margen; se rechazan contextos grandes sin truncarlos ni resumir instrucciones/control. El prompt pide uno o dos pasos y hasta dos frases por orientación para limitar duración, mientras el validador mantiene los límites de37A. Los arrays/tipos/duplicados/propiedades extra, controles, códigos inventados, herramientas, salida truncada, otros modelos y razonamiento se rechazan. Se conserva solo la respuesta normalizada en memoria; esta entrega no guarda evaluaciones originales ni notas en PostgreSQL.

### Verificación37B

Release final con SDK10.0.403: cero errores y advertencias. Selección relacionada **292/292 PostgreSQL17 y 292/292 PostgreSQL18.6**, con **54 casos nuevos** incluidos por motor, sin fallidas/omitidas. No es una nueva suite global. Los mismos nombres de casos se aprobaron en ambos motores. EF sin diferencias pendientes en ambos. Prueba real sintética **1/1**, VALID con qwen3:4b-instruct sin razonamiento en **14706ms**, medición puntual sin garantía de latencia; es un caso ya incluido con transporte simulado en la selección y no se suma como caso distinto. MCP4739 nodos/15129 relaciones y Graphify AST/HTML3929/11358/283 comunidades actualizados sin IA externa.

[TRX PG17](../../artifacts/playbook-proposal-transport-pg17-40f57be89db249ab95a040c4eefbeefe/paso26-pg17.trx), [TRX PG18](../../artifacts/playbook-proposal-transport-pg18-a69d328a518c42cfb1efb9d8d626a834/paso26.trx), [TRX sintético real](../../artifacts/playbook-proposal-real-b3b5170cdc054c26a123233c6799fcef/real.trx). Digest observado: 0edcdef34593eac1aa2be9c7d06c432dcf81945adca5eca2f27662c18f168ba0; no equivale a una atestación del modelo. Primera compilación con importación de AuditAttempt corregida antes de las pruebas; fuentes y ensamblados finales registrados por hash.

La prueba HTTP autenticada comprueba200/no-store y401 anónimo con WebApplicationFactory y base temporal; no equivale a una revisión de todos los endpoints ni a un smoke externo de Kestrel. El nuevo endpoint es GET sin mutación; no hay POST nuevo ni flujo CSRF de generación/conversión que afirmar. No se abrió, migró ni cargó negocio en openirp_dev durante esta entrega. El estado30 migraciones habitual corresponde a la última verificación de Iteración36. Frontend y cambios previos preservados, sin commit/push/merge.

Evidencias locales en artifacts/playbook-proposal-transport: baseline.json, build-final.log, pg17.log, pg18.log, real.log, validation.json, edited-files.json, verified-files.json y logs de grafos. Las bases de prueba son nuevas y desechables, sin reutilizar la base habitual.

### Pendiente al cierre de37B (histórico; ampliado en37C)

Persistir evaluaciones/propuestas PENDING e historial aislado por organización; habilitar POST de generación con precondiciones y auditoría; revalidar cuenta/rol/fuente/contexto después de inferir; decisión única ORG_ADMIN de rechazo o conversión transaccional a un nuevo borrador PRIVATE con controles intactos; rollback/concurrencia y defensas SQL. La revisión/publicación ordinaria debe seguir después de convertir. Esta integración sigue pendiente; no usar el contexto o una respuesta local para saltarla.


## Subfase37C — generación y evaluaciones persistentes

Fecha: 2026-10-30, America/Santiago. Contrato anterior37B conservado; la sección siguiente describe la ampliación.

### Endpoints y autorización

Bajo `/api/organizations/{organization}/incidents/{incident}`:

- POST `playbook-proposals`: GeneratePlaybookProposal exige playbookId, versionId, expectedIncidentRevision y expectedPlaybookRevision explícitos, expectedContext obtenido del GET de contexto y reason no vacío de hasta2000 caracteres, sin NUL. Cookie y CSRF.
- GET `playbook-proposals`: historial con skip0–1000000 y limit1–100, ordenado por fecha/ID.
- GET `playbook-proposals/{assessment}`: evaluación por ID dentro del mismo incidente/organización.

Todas las rutas requieren la cuenta/organización/membresía activas y ORG_ADMIN local sin lockout de37B, sin permiso implícito de PLATFORM_ADMIN, ANALYST o VIEWER. Respuestas no-store. El historial no exige que la fuente siga vigente: sus notas históricas permanecen legibles para el administrador autorizado y se informa IsCurrent=false si cambió el contexto. Una evaluación VALID está PENDING hasta implementar una decisión posterior; las otras son NOT_APPLICABLE. Ninguna autoriza ejecución o publicación. No se modifica el incidente, sus revisiones/tareas, el playbook fuente ni sus controles.

### Inferencia y consistencia

Antes de inferir se obtiene la plantilla vigente elegible y la instantánea RepeatableRead de37B, se valida motivo y se comparan todas las precondiciones. Un contexto obsoleto no llama al modelo. La inferencia ocurre fuera de transacciones y del gate de escritura; conserva el modelo/mode/slot/presupuesto ya verificados.

La salida del proveedor se vuelve a validar en el servicio y se compila contra la plantilla capturada, conservando instrucciones/controles. Un modelo/digest no permitido, payload de otro tipo o notas inválidas se descarta. Solo se aceptan códigos de error predefinidos; detalles crudos del proveedor no se devuelven ni guardan.

Después de inferir se adquiere el gate común(1869636978,26), con lock_timeout5s y transacción ReadCommitted, y se revalida la autorización real. Perder acceso impide guardar y devolver el resultado. Se relee la fuente/contexto exacto; cambios de revisión, retirada de seguridad, evidencia u otra condición relevante generan STALE sin notas. VALID/INVALID/UNAVAILABLE/STALE se confirman junto con ai.proposal.evaluated. La cancelación del llamador no guarda evaluación. Un fallo del sink de auditoría revierte la operación y permite un nuevo intento explícito.

El historial se lee en RepeatableRead. La vigencia de los elementos de una página se resuelve mediante una consulta por lote; no se hace un recorrido HTTP ni una consulta de aplicación por cada fila. La función SQL puede evaluar cada contexto en PostgreSQL. No se promete un coste constante para historiales grandes; la página está acotada a100.

### Persistencia y SQL

Migración20261030173101_PlaybookProposalAssessments: app.playbook_proposal_assessments con26 columnas, tres FK(incluida organización/incidente compuesta y fuente playbook/versión compuesta), cinco índices incluida PK/clave alternativa, tres checks y tres triggers, uno diferido. Se añaden seis funciones nuevas sin modificar las anteriores. Runtime tiene SELECT/INSERT en el nuevo historial; EF y SQL impiden UPDATE/DELETE/TRUNCATE. Down se niega a eliminar cualquier evaluación, incluso fallida.

Se conserva ContextJson mínimo exacto y SHA-256 de sus bytes UTF-8, modelo/digest observado/parámetros/versiones/duración, motivo/actor/correlación y notas normalizadas válidas. La plantilla autorizada completa se conserva aparte como TemplateJson y TemplateHash para reproducción/control de originalidad: incluye título, objetivo e instrucciones generales del playbook que **no se envían al modelo**. No es una copia de la respuesta original de IA. Ese snapshot no se expone en los DTO del historial. Se conserva también el envelope mínimo de precondiciones, cuyo hash es ContextToken.

SQL comprueba hashes/forma/tamaño, fuente exacta y ámbito, contexto estructurado histórico contra incident_events en la revisión capturada, plantilla contra su versión inmutable, actor ORG_ADMIN actual y auditoría correspondiente en la misma transacción. Una evaluación VALID exige además fuente/catálogos/contexto actuales. Comprueba campos y textos estructurales de notas y rechaza propiedades duplicadas. No demuestra que la orientación sea técnicamente correcta, que los recursos estén disponibles ni que los requisitos sean equivalentes. La validación de texto de aplicación y la revisión humana siguen siendo necesarias.

Persisten las limitaciones de separación de credenciales/RLS frente a un SQL privilegiado y de retención/cifrado de originales. No se habilita ai_response_payloads ni almacenamiento de envelopes/respuestas originales del proveedor. Los usuarios deben mostrar notas como texto no confiable, sin ejecución de comandos o resolución automática de URLs.

### Verificación37C y base habitual

Release final: **0 errores y advertencias**, SDK10.0.403; EF sin diferencias pendientes en los dos motores. Regresión relacionada inicial: **456/457 PostgreSQL17.11 y 456/457 PostgreSQL18.6**, con un único fallo por motor en el fixture antiguo de TRUNCATE, cuya lista omitía la nueva tabla referenciada. Tras corregir solo ese fixture: **6/6 por motor**; ensamblados de negocio idénticos por hash. Unión de casos/parametrizaciones TRX: **457 casos distintos aprobados por motor**, incluidos **40 nuevos**, sin una nueva ejecución final única de457/457 ni una suite global completa. La primera prueba enfocada fue25/38: los13 fallos de lectura provenían del alias is_current y se corrigieron antes de la regresión. No se ocultan ni suman ejecuciones solapadas.

Prueba sintética integrada real **1/1**, VALID con qwen3:4b-instruct sin razonamiento aceptado en **13148ms** de inferencia, medición puntual sin garantía de latencia. El caso se solapa con la selección y no se suma a457. Digest observado 0edcdef34593eac1aa2be9c7d06c432dcf81945adca5eca2f27662c18f168ba0, sin atestación. HTTPS7743 real: health/OpenAPI/Swagger200, cuatro operaciones401 anónimas, campos de precondición obligatorios y payloads internos excluidos del esquema público; autenticación/CSRF comprobados además en base temporal. No es una prueba de todos los endpoints.

Respaldo completo de openirp_dev de30 migraciones restaurado y ensayado a31; SHA256 **6A76217B67F1F59142F4C6174AD355EEBB79628EA6AC81B014AA9044E77FA1B9**. Aplicación posterior solo al contenedor local openirp-postgres, openirp_dev propietarioopenirp, 127.0.0.1:5433, tras validar pruebas/hashes/HEAD/rama y ausencia de cambios desde el respaldo. **31 migraciones**, conteos e IDs anteriores y todas sus funciones conservados; resultado idéntico al ensayo. Ocho capacidades/tres categorías; historial nuevo vacío y sin usuarios/negocio fabricados en la base habitual. Las pruebas y datos sintéticos estuvieron aislados. MCP4893 nodos/15684 relaciones y Graphify AST/HTML4041/11716/298 comunidades actualizados sin IA externa.

[Matriz/hashes](../../artifacts/playbook-proposal-persistence/validation.json), [conservación local](../../artifacts/playbook-proposal-persistence/dev-preserved.txt), [inventario de archivos](../../artifacts/playbook-proposal-persistence/edited-files.json).

Evidencias e inventario local en artifacts/playbook-proposal-persistence. No se hizo commit/push/merge ni se modificó el frontend. La publicación y ejecución continúan usando sus flujos ordinarios.

### Siguiente desarrollo

Decisión definitiva ORG_ADMIN de rechazo o conversión de una propuesta vigente a un nuevo borrador PRIVATE, con vínculo de procedencia, controles intactos, revalidación actual, auditoría y creación atómicas, unicidad y pruebas de concurrencia/rollback/aislamiento. No hay todavía endpoint de revisión/conversión, y no debe inferirse aceptación de PENDING o VALID.


Al cierre se detectó y el usuario confirmó la eliminación de apps/api/OpenIRP.Application/Class1.cs, una clase vacía de plantilla sin referencias. Se preservó esa decisión. La compilación posterior del árbol actual pasó con cero errores/advertencias; no se repitieron pruebas funcionales por retirar ese tipo vacío. Los457 casos y la prueba real corresponden a los ensamblados previos a esa eliminación. Se mantienen sus hashes históricos y se registra por separado el árbol/ensamblados actuales en working-tree-source.json y working-tree-assemblies.json, con concurrent-changes.json. Grafos finales tras la eliminación: MCP4892/15683; Graphify AST/HTML4041/11717/285.


## Subfase37D — rechazo definitivo de propuestas

Fecha: 2026-10-30, America/Santiago. Amplía37C sin habilitar conversión ni publicación.

### Contrato y precondiciones

POST `/api/organizations/{organization}/incidents/{incident}/playbook-proposals/{assessment}/reject` requiere ORG_ADMIN local activo, cuenta activa/sin lockout y organización/membresía activas. Cookie, CSRF y no-store. No concede acceso implícito a PLATFORM_ADMIN, ANALYST o VIEWER.

RejectPlaybookProposal acepta exclusivamente expectedIncidentRevision explícito, expectedRiskContext y reason no vacío de hasta2000 caracteres, sin NUL. Se rechazan campos JSON desconocidos, incluido decision=CONVERTED; la única acción habilitada por esta ruta es REJECTED. Las precondiciones actuales se obtienen de DecisionContext en la respuesta de generación, GET de detalle o historial. ExpectedRiskContext usa DecisionContext.RiskContextToken(risk-v1), no el ContextToken(proposal-v1) original de la generación.

Una evaluación debe tener Outcome=VALID y ninguna decisión previa. Las evaluaciones INVALID/UNAVAILABLE/STALE son NOT_APPLICABLE y no se pueden decidir. Una evaluación originalmente válida cuyo contexto cambió sí puede rechazarse, con autorización y precondiciones actuales; AssessmentWasCurrent registra si su contexto seguía vigente. No se requiere que quien rechaza sea distinto de quien solicitó la evaluación; no se presenta como doble control independiente.

### Estados y atomicidad

La evaluación original no se edita. La decisión REJECTED es un registro independiente único por AssessmentId, con motivo, actor, fecha, correlación, revisión/contexto y vigencia observada. Los GET existentes incluyen Decision y DecisionContext, calculados por lote para el historial. ProposalStatus pasa de PENDING a REJECTED y RequiresHumanReview/DecisionContext.CanReject pasan a false. IsCurrent continúa describiendo la vigencia del contexto: puede seguir true después del rechazo y no constituye autorización para convertir.

Un segundo intento devuelve409 proposal_already_decided; dos solicitudes concurrentes tienen un solo ganador bajo el gate compartido y la restricción única SQL. Las precondiciones obsoletas devuelven409 stale_proposal_decision_context. Evaluación ajena a la organización/incidente o inexistente devuelve404 tras verificar autorización.

La decisión y ai.proposal.rejected se confirman o revierten en la misma transacción. La auditoría de éxito conserva referencias/decisión/vigencia, sin motivo ni notas. Un fallo del sink no consume la decisión y permite un nuevo intento explícito. No cambia revisiones, estados, tareas, instrucciones, flags, dependencias, evidencias o riesgo de cierre; no crea borradores. No llama al modelo y puede operar sin inferencia disponible. Los modelos/políticas no-thinking previos no cambian.

### Persistencia y defensa SQL

Migración20261030203356_PlaybookProposalRejections agrega app.playbook_proposal_decisions:12 columnas, FK compuesta organización/incidente/evaluación y FK de actor, índice único por evaluación e índices de ámbito/actor. Cuatro índices incluyendo PK, un check y tres triggers; uno es diferido. Reutiliza el protector append-only de37C sin modificarlo y agrega solo app.check_playbook_proposal_decision().

EF/SQL impiden UPDATE/DELETE/TRUNCATE; runtime solo recibe SELECT/INSERT en la tabla nueva. SQL exige evaluación válida del mismo ámbito, actor ORG_ADMIN real activo, revisión/risk-v1 actuales, vigencia declarada exacta y auditoría correspondiente en la misma transacción. CHECK admite únicamente REJECTED. Down bloquea retirar la migración si existe cualquier decisión. La separación operativa/RLS ante acceso SQL privilegiado sigue pendiente y estas comprobaciones no la sustituyen.

### Verificación37D

Release: **0 errores y advertencias**, SDK10.0.403; EF sin diferencias pendientes. Selección relacionada final **143/143 PostgreSQL17 y 143/143 PostgreSQL18.6**, sin fallidas/omitidas, incluidos **34 nuevos** casos de rechazo. No es una nueva suite global. Cubre decisión única secuencial/concurrente, contexto obsoleto, rechazo histórico, cuentas/membresías/roles/organización actuales, aislamiento, inmutabilidad EF/SQL, auditoría y rollback/reintento, SQL limitado, downgrade protegido y HTTP/CSRF/JSON estricto. Se actualizaron los fixtures de TRUNCATE para incluir la nueva dependencia antes de ejecutar la selección. No cambió código después de la verificación.

Respaldo completo de31 migraciones restaurado y ensayo a32, SHA256 **CDB9A3B9FA7ED1F6422197C690B92A46EF9800569FBD75F56E0A4041BFF37C92**. Aplicación posterior solo a openirp_dev local propietarioopenirp en127.0.0.1:5433, tras verificar pruebas/hashes/rama/HEAD y ausencia de cambios desde el respaldo. **32 migraciones**, conteos e IDs previos y todas las funciones anteriores conservados; resultado idéntico al ensayo. Ocho capacidades/tres categorías, tabla nueva vacía y sin usuarios/negocio fabricados habituales. HTTPS7743 real: health/OpenAPI/Swagger200, cinco operaciones de propuestas401 anónimas y schemas de rechazo/decisión presentes. Autenticación/CSRF y respuestas de negocio en bases temporales. No hubo nueva inferencia real; el rechazo no la utiliza. MCP4968 nodos/16081 relaciones y Graphify AST/HTML4099/11940/288 comunidades actualizados sin IA externa.

[Matriz/hashes](../../artifacts/playbook-proposal-rejection/validation.json), [conservación local](../../artifacts/playbook-proposal-rejection/dev-preserved.txt), [archivos editados](../../artifacts/playbook-proposal-rejection/edited-files.json).

Se preservaron los cambios anteriores, el frontend y la eliminación de Class1.cs confirmada por el usuario. Sin commit/push/merge. Evidencias locales: artifacts/playbook-proposal-rejection, con baseline, manifiestos de fuentes/ensamblados, TRX/logs, SQL, respaldo y matriz de resultados.

### Continuación histórica: conversión PRIVATE (completada en Iteración38)

Solo una propuesta VALID/PENDING y vigente podrá convertirse, con una decisión única ORG_ADMIN y creación de un nuevo borrador en la misma transacción/auditoría. La compilación deberá conservar controles e instrucciones originales y vincular el borrador a su evaluación/fuente. Un rechazo ya registrado impedirá convertir.

Se revisó la procedencia existente: Playbook.SourceVersionId/SourceRevision/CloneReason son inmutables, y security_ancestors recorre el origen del playbook y de la versión. La futura conversión debe conservar ese vínculo para heredar avisos de seguridad; no basta con copiar el texto. Habrá que verificar contenido/procedencia, elegibilidad actual, concurrencia/rollback y los controles SQL del nuevo flujo. La revisión/publicación ordinaria vendrá después. Ese era el estado al cerrar37D; el endpoint, invariantes y evidencias finales están en [Iteración38](Iteracion38_Conversion_Propuestas_PRIVATE.md).
