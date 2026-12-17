# Bitácora de desarrollo de OpenIRP

> **Desde 2026-12-07, el punto de reanudación vigente es [Estado_Proyecto.md](Estado_Proyecto.md).** Las secciones §1–§9 siguientes son una captura histórica con corte al 2026-11-06. Esta bitácora conserva el detalle cronológico de cada entrega.

**Fecha de corte:** 2026-11-06, America/Santiago.
**Workspace:** D:\Desarrollos\OpenIRP.
**Rama:** feature/paso26-identidad-organizaciones.
**Estado:** MVP funcional local de la API cerrado en Iteraciones38–40: conversión PRIVATE supervisada, suite global 1426/1426 por motor PostgreSQL17/18 y entrega operativa local. Base habitual33 migraciones tras respaldo restaurado/ensayo, datos previos conservados. Producción/validación empírica se mantienen como etapa separada documentada. Frontend verificado hasta entrega4I:160/160 frontend y128/128 relacionados de API por motor PostgreSQL17/18. Aceptación pendiente del4de noviembre completada el6de noviembre. Siguiente:5A catálogo y consulta de playbooks.

Este archivo conserva el estado del trabajo y permite retomarlo sin depender del chat. Resume entregas y decisiones; los contratos detallados y sus evidencias están en las guías enlazadas. Los resultados describen las verificaciones indicadas, no garantizan que servicios o procesos sigan ejecutándose después.

## 1. Punto de reanudación

Último avance: **[cierre de API — Iteraciones38–40](entregas/Cierre_API_Iteraciones38_40.md)**. Conversión PRIVATE ORG_ADMIN transaccional con decisión única, contenido/procedencia intactos, contexto vigente y auditoría; publicación ordinaria posterior. Release0/0, suite global final **1426/1426 PG17.11 y 1426/1426 PG18.6**, sin fallidas/omitidas e incluidos32 nuevos. EF sin cambios pendientes. Base habitual33 migraciones, respaldo restaurado/ensayado y datos conservados; HTTPS/Swagger y diagnóstico comprobados. [Arranque y pruebas](entregas/API_MVP_Entrega_Local.md). Frontend/README y eliminación deClass1.cs preservados, sin commit/push/merge.

La entrega histórica de Iteración36 fue **SUMMARIZE_INCIDENT estructurado sin razonamiento (Iteración 36)**: estado/códigos/desconocidos y conteos, sin textos libres/personas/activos/evidencias. Solo administrador local o analista asignado al incidente completo; historial y decisión humana únicos por evaluación, contexto exacto y auditoría atómica, sin autorizar ejecución/cierre. [Contrato y evidencias](iteraciones/Iteracion36_Resumen_Local_Incidentes.md). **396/396 por motor** PG17.11/PG18.6, incluidos **59 nuevos**, sin nueva suite global. Real sintética VALID sin razonamiento en **12796 ms**, medición puntual. Base habitual a **30 migraciones**, con respaldo restaurado y ensayo; Swagger/HTTPS comprobados en 7743. Frontend intacto. Próximo: PROPOSE_PLAYBOOK y conversión PRIVATE supervisados.

La **evaluación y aceptación de riesgo en todos los cierres (Iteración 26)** continúa obligatoria. ORG_ADMIN registra evaluación y aceptación/rechazo con revisión y contexto; solo una aceptación vigente permite cerrar o solicitar/aprobar cierre. Historial inmutable, supersesión sin borrado y guards SQL. La solicitud de aprobación no invalida por sí misma la evaluación, pero cambios de contexto o reapertura sí requieren nueva evaluación. HIGH/CRITICAL mantiene su aprobación adicional. El corte histórico de Iteración 33 tenía 27 migraciones; el estado habitual actual está en §6. Iteración 27: regresión relacionada 187/187 por motor, incluidas 31 nuevas; sin nueva suite global completa. Verificaciones de Iteración 26: 285/285 por motor; global inicial 957/958 y cobertura combinada de 958 IDs aprobados por motor, sin afirmar una ejecución global final de 958/958.

La cobertura declarada de capacidades (Iteración 19) permanece informativa: RequiresHumanReview=true. El usuario aprobó PDF/PNG/JPEG/TXT hasta 10 MB y conservar retiradas sin purga automática. Las iteraciones 28–32 incorporan verificación humana de alternativas/evidencias, propagación y diagnóstico de archivos sin purga. No calculan equivalencia técnica ni certificación automática. Leer guías 16–32 y §11 del plan maestro.
El código de API de las iteraciones 7–17 se publicó en 9cec6a075c918ca88bf02fdda6b8ad750c8cf4a3.
El avance de API de las iteraciones 18–33 y Swagger se incluye en la publicación de §26. El frontend continúa local y excluido hasta nueva indicación; no descartarlo ni sobrescribirlo.

## 2. Fuentes de referencia

- [Planificación integral — documento maestro](OpenIRP_Planificacion_Integral.md). Sus primeras secciones describen el diseño; las secciones de implementación y sus verificaciones distinguen qué está desarrollado.
- [Administración local y aprovisionamiento inicial](iteraciones/Paso26_Administracion_Local.md).
- [Auditoría local](iteraciones/Paso26_Auditoria_Local.md).
- [Regla de severidad v1](referencia/Propuesta_Regla_Severidad_v1.md).
- [Frontend local](frontend/Frontend_Local.md).
- Guías por iteración en la tabla siguiente.
- Evidencias, TRX, SQL, conteos y respaldos bajo artifacts/, fuera del seguimiento Git habitual.

## 3. Avance funcional acumulado

| Entrega | Implementado | Referencia |
|---|---|---|
| Paso 26: identidad y organizaciones | Aprovisionamiento offline controlado del primer PLATFORM_ADMIN; organización y primer ORG_ADMIN en transacción; membresías, roles, estados y protección del último administrador activo. | [Administración](iteraciones/Paso26_Administracion_Local.md) |
| Auditoría administrativa | Auditoría de operaciones, correlación, consulta autorizada y protecciones append-only; confirmación conjunta de cambios e historial en los flujos soportados. | [Auditoría](iteraciones/Paso26_Auditoria_Local.md) |
| Iteración 2 | Catálogos, capacidades organizacionales, disponibilidad/limitaciones y activos; ámbitos y permisos por organización. | [Guía 2](iteraciones/Iteracion02_Catalogos_Capacidades_Activos.md) |
| Iteración 3 | Registro, consulta, edición, responsable, revisiones e historial de incidentes por organización. | [Guía 3](iteraciones/Iteracion03_Registro_Incidentes.md) |
| Iteración 4 | Activos afectados: reporte, asociación al inventario y vinculación posterior; snapshots históricos que no se reescriben al cambiar el inventario. | [Guía 4](iteraciones/Iteracion04_Activos_Incidente.md) |
| Iteración 5 | Evaluación de capacidades por incidente, limitaciones y herencia del perfil organizacional sin modificarlo. | [Guía 5](iteraciones/Iteracion05_Capacidades_Incidente.md) |
| Iteración 6 | Evaluación explícita de confidencialidad, integridad y disponibilidad (CIA); valores desconocidos conservados como null. | [Guía 6](iteraciones/Iteracion06_Evaluacion_CIA.md) |
| Iteración 7 | Alcance y afectación operacional del incidente, con evaluación e historial. | [Guía 7](iteraciones/Iteracion07_Contexto_Incidente.md) |
| Iteración 8 | Criticidad evaluada, justificación de reducciones e invalidación de la evaluación cuando cambia el contexto de activos. | [Guía 8](iteraciones/Iteracion08_Criticidad_Incidente.md) |
| Iteración 9 | Severidad determinista v1, Pending estricto, reevaluación explícita de casos anteriores y máximo histórico no decreciente. | [Guía 9](iteraciones/Iteracion09_Severidad_Incidente.md) |
| Iteración 10 | Evaluación, respuesta, resolución, cierre, descarte y reapertura; revisión administrativa de cierre por máximo histórico HIGH/CRITICAL. | [Guía 10](iteraciones/Iteracion10_Ciclo_Vida_Cierre.md) |
| Iteración 11 | Playbooks PUBLIC/PRIVATE y borradores estructurados: pasos, flags, requisitos de capacidades y dependencias acíclicas. | [Guía 11](iteraciones/Iteracion11_Catalogo_Borradores_Playbooks.md) |
| Iteración 12 | Revisión, rechazo/publicación, versiones inmutables, vigencia explícita, nuevas versiones y retirada administrativa. | [Guía 12](iteraciones/Iteracion12_Publicacion_Versiones_Playbooks.md) |
| Iteración 13 | Clonación controlada a borradores independientes, UUID nuevos, procedencia inmutable y protección de contenido privado entre organizaciones. | [Guía 13](iteraciones/Iteracion13_Clonacion_Playbooks.md) |
| Iteración 14 | Ejecuciones ligadas a una versión, tareas, responsables, estados, dependencias, finalización/cancelación e historial transaccional. | [Guía 14](iteraciones/Iteracion14_Ejecuciones_Tareas.md) |
| Iteración 15 | Solicitud y decisión de aprobación de pasos; excepción de autoaprobación, decisión única, invalidación por reasignación y controles SQL. | [Guía 15](iteraciones/Iteracion15_Aprobaciones_Pasos.md) |
| Iteración 16 | Evidencias TEXT/REFERENCE, consulta/retirada/historial y selección explícita de evidencia activa de tarea al completar. | [Guía 16](iteraciones/Iteracion16_Evidencias_Incidente_Tarea.md) |
| Iteración 17 | Archivos privados FILE, carga multipart y SHA-256; descarga autorizada, recuperación, estados e historial; conservación de retiradas sin purga. | [Guía 17](iteraciones/Iteracion17_Archivos_Privados_Evidencia.md) |
| Iteración 18 | Solicitud y decisión administrativa de omisiones, impacto/riesgo/contexto, SKIPPED terminal e historial atómico. | [Guía 18](iteraciones/Iteracion18_Omisiones_Autorizadas.md) |
| Iteración 19 | Cobertura declarada de requisitos/capacidades por ejecución o tarea, procedencia y revisiones; consulta informativa sin cambios de estado. | [Guía 19](iteraciones/Iteracion19_Cobertura_Capacidades_Ejecucion.md) |
| Iteración 20 | Excepción administrativa independiente por arista con predecesor omitido, contexto vigente, historial y controles SQL/aplicación. | [Guía 20](iteraciones/Iteracion20_Excepciones_Dependencias.md) |
| Iteración 21 | Consulta por tarea de dependencias satisfechas/excepciones vigentes, separadas del historial; snapshot, ámbito y permisos actuales. | [Guía 21](iteraciones/Iteracion21_Vigencia_Dependencias.md) |
| Iteración 22 | Revocación append-only por aprobación, bloqueo atómico de tarea en curso, nueva autorización independiente y metadatos de vigencia. | [Guía 22](iteraciones/Iteracion22_Revocacion_Excepciones.md) |
| Iteración 23 | Retirada de seguridad por versión, bloqueo vigente, continuidad/cancelación organizacional e historia inmutable. | [Guía 23](iteraciones/Iteracion23_Bloqueo_Seguridad_Continuidad.md) |
| Iteración 24 | Consulta informativa y consistente de preparación para el cierre, acciones según lector y agregados sin certificar riesgo residual ni archivos. | [Guía 24](iteraciones/Iteracion24_Preparacion_Cierre.md) |
| Iteración 25 | Huella de contexto en la misma instantánea, precondición opcional en cierre y token validado en historial. Política de evaluación ORG_ADMIN para todos los cierres aprobada, aún pendiente de aplicar. | [Guía 25](iteraciones/Iteracion25_Contexto_Revision_Cierre.md) |
| Iteración 26 | Evaluación y aceptación vigente ORG_ADMIN en todos los cierres, historial inmutable, contexto semántico y defensa SQL; preserva cierres históricos. | [Guía 26](iteraciones/Iteracion26_Evaluacion_Riesgo_Cierre.md) |
| Iteración 27 | Soporte actual de evidencias seleccionadas por tarea, brechas y metadatos FILE, snapshot con huella de riesgo; consulta informativa sin certificar bytes ni suficiencia técnica. | [Guía 27](iteraciones/Iteracion27_Soporte_Evidencias_Ejecucion.md) |
| Iteración 28 | Revisión técnica humana de evidencia seleccionada, contexto vigente, decisión e historial inmutable. | [Guía 28](iteraciones/Iteracion28_Revision_Tecnica_Evidencias.md) |
| Iteración 29 | Alternativa operativa con procedimiento, soporte y validación humana; no sustituye autorización por arista. | [Guía 29](iteraciones/Iteracion29_Alternativas_Operativas_Validadas.md) |
| Iteración 30 | Avisos transitivos por procedencia, genéricos al receptor, bloqueo y decisión independiente por ejecución. | [Guía 30](iteraciones/Iteracion30_Propagacion_Avisos_Seguridad.md) |
| Iteración 31 | RESTRICTED exclusivo de ORG_ADMIN local para TEXT/REFERENCE/FILE, con filtro y control al completar. | [Guía 31](iteraciones/Iteracion31_Evidencias_RESTRICTED.md) |
| Iteración 32 | Verificación administrativa auditable y diagnóstico acotado sin purga ni liberación automática de cuarentena. | [Guía 32](iteraciones/Iteracion32_Diagnostico_Archivos_Privados.md) |
| Iteración 33 | EXPLAIN_STEP local sin thinking; contexto mínimo, validación estricta, evaluación/auditoría atómicas y operación manual intacta. | [Guía 33](iteraciones/Iteracion33_Asistencia_Local_Explicacion_Pasos.md) |
| Iteración 34 | Revisión humana ACCEPTED/REJECTED única, vigencia explícita, contexto actual, aislamiento y auditoría atómica; sin autorizar ejecución. | [Guía 34](iteraciones/Iteracion34_Revision_Humana_Asistencia.md) |
| Iteración 35 | ADAPT_STEP local sin thinking, capacidades efectivas e incertidumbres, revisión humana y controles originales intactos. | [Guía 35](iteraciones/Iteracion35_Adaptacion_Local_Pasos.md) |
| Iteración 36 | Resumen estructurado del incidente, minimización, asignación completa, contexto exacto y revisión humana; sin ejecutar ni autorizar cierre. | [Guía 36](iteraciones/Iteracion36_Resumen_Local_Incidentes.md) |

El cierre funcional local y sus evidencias están en [Iteraciones38–40](entregas/Cierre_API_Iteraciones38_40.md). Los límites de producción se detallan más abajo.

### Frontend existente

La [guía del frontend](frontend/Frontend_Local.md) documenta Acceso, Inicio y entrega3A de Incidentes: login/logout, selección de organización, registro, detalle/historial y listado paginado con indicadores de la página visible. Usa HTML/CSS/JavaScript modular y un gateway HTTPS local con Node.js 24+.

El frontend completo sigue en desarrollo por módulos. En la entrega3A se verificaron26/26 pruebas y escritorio/móvil con API/PostgreSQL desechables. La corrección mínima de cookie inválida pasó6/6 por motor; ver §35 y la guía. Edición/asignación, evaluación, playbooks, ejecución, evidencias, IA y administración se continuarán por partes.

## 4. Decisiones y reglas que deben conservarse

### Identidad, autorización y persistencia

- Sin registro público, cuentas de demostración automáticas ni permisos organizacionales implícitos por ser PLATFORM_ADMIN.
- PLATFORM_ADMIN es un grant separado; el acceso privado exige membresía y rol elegibles en la organización correspondiente.
- ORG_ADMIN, ANALYST y VIEWER conservan sus facultades específicas. Las cuentas, organizaciones, membresías y lockouts se comprueban en las operaciones.
- No dejar una organización sin administrador activo mediante las operaciones administrativas soportadas.
- Cookies de autenticación protegidas y CSRF en escrituras. La autorización del backend sigue siendo la autoridad, aunque el frontend oculte acciones.
- Escrituras soportadas bajo gate transaccional PostgreSQL (1869636978,26), revisión optimista y revalidación de permisos. Cambios e historiales se confirman o revierten juntos.
- Historiales protegidos contra modificaciones y borrado desde la aplicación y mediante los guards SQL correspondientes.
- RLS y separación operativa completa de credenciales siguen pendientes: no presentar la autorización actual como aislamiento completo frente a un propietario de PostgreSQL.
- La auditoría no se describe como criptográficamente inmutable frente a administradores privilegiados. El fallo de la auditoría de rechazo conserva la limitación operativa documentada; no existe una cola durable implementada.

### Severidad: decisiones expresas del usuario

1. Adoptar la **matriz v1 como regla inicial del MVP**, sujeta a evaluación con casos reales.
2. Si falta cualquier entrada requerida, mantener **Pending y severity=null**. No convertir desconocido en impacto nulo.
3. Para incidentes anteriores, realizar una primera reevaluación **explícita y auditable**; iniciar el máximo histórico desde ese cálculo.
4. No atribuir severidades retrospectivas a eventos antiguos.
5. Conservar el máximo histórico aunque la severidad actual disminuya.
6. CIA, alcance, afectación operacional y criticidad siguen siendo entradas explícitas. Las reducciones de criticidad requieren la justificación que corresponda.

La regla exacta y sus umbrales están en [Propuesta_Regla_Severidad_v1.md](referencia/Propuesta_Regla_Severidad_v1.md) y la guía de Iteración 9.

### Playbooks, ejecuciones y cierre

- Publicar requiere el flujo de revisión; clonar crea un borrador, sin heredar aprobación ni publicar automáticamente.
- Una ejecución queda ligada a una versión inmutable y crea exactamente una tarea por paso. Solo una ejecución IN_PROGRESS por incidente.
- Una publicación posterior no altera las instrucciones de una ejecución existente basada en otra versión aún PUBLISHED.
- Dependencias satisfechas por predecesores COMPLETED o una excepción individual vigente por vínculo hacia un SKIPPED autorizado. Omitir no equivale a completar; no hay excepción para predecesores pendientes/en curso.
- Solo el responsable asignado y actualmente elegible cambia el estado de su tarea.
- Una ejecución activa impide cambiar categoría o sacar al incidente de IN_RESPONSE.
- Finalizar o cancelar la ejecución no resuelve ni cierra automáticamente el incidente.
- El cierre manual actual exige aceptación vigente de riesgo por ORG_ADMIN en todos los niveles, clasificación completa, responsable elegible y revisión adicional por máximo histórico HIGH/CRITICAL. Pending/NotEvaluated no habilita cierre.
- Una versión ARCHIVED bloquea operación salvo continuidad administrativa para el aviso de seguridad vigente. La retirada ordinaria conserva el bloqueo; la de seguridad exige el ID actual incluso para cancelar.

### STEP_APPROVAL ya implementado

- Solicita el responsable activo; decide ORG_ADMIN de la misma organización.
- Para aprobar la solicitud propia se requiere excepción explícita y justificación adicional.
- La tarea debe estar PENDING/BLOCKED, con dependencias satisfechas (incluidas las excepciones individuales vigentes), versión utilizable y flag RequiresApproval.
- Cada solicitud admite una sola decisión definitiva; un rechazo permite solicitar nuevamente.
- Una operación de asignación posterior invalida solicitudes/aprobaciones anteriores, incluso si asigna la misma membresía.
- Antes de reasignar una tarea controlada IN_PROGRESS debe bloquearse con motivo.
- La aprobación sobrevive a bloqueo/reanudación sin reasignación; se vuelven a comprobar los controles operativos.
- STEP_APPROVAL es independiente de omisión, evidencia, aceptación de IA y cierre del incidente.

## 5. Cierre funcional y etapa productiva posterior

El alcance funcional del MVP local está completo y verificado en [Iteraciones38–40](entregas/Cierre_API_Iteraciones38_40.md). EXPLAIN_STEP, ADAPT_STEP, SUMMARIZE_INCIDENT, revisión humana, PROPOSE_PLAYBOOK y conversión PRIVATE están implementados; no volver a registrarlos como pendientes. Los siguientes trabajos pertenecen a una entrega productiva/evaluación definida, sin promesa de fechas:

| Bloque | Trabajo posterior |
|---|---|
|Aislamiento/credenciales|RLS y separación operativa efectiva propietario/migrador/runtime, secretos/TLS y custodia. La cuenta SQL limitada de pruebas y guards no sustituyen su despliegue.|
|Archivos/recuperación|Antimalware real, política de cuarentena/retención, copias coordinadas metadatos/bytes y recuperación operada. Conservar retirados sin purga hasta decisión explícita.|
|Originales IA|Almacenamiento sigue deshabilitado. Definir claves/cifrado/acceso/retención antes de plantear habilitarlo.|
|Validación empírica/operación|Pertinencia/severidad con casos reales, observabilidad y objetivos de carga/latencia en entorno definido. La regresión funcional global local sí está cerrada.|

### Límites y decisiones vigentes

- RequiresEvidence exige seleccionar evidencia ACTIVE de la tarea exacta; leer RESTRICTED y usarla al completar exige ORG_ADMIN local. UUID y trazabilidad general no conceden acceso a su contenido.
- Una validación técnica humana no es certificación automática de suficiencia/equivalencia. Una alternativa no completa un predecesor ni sustituye excepción administrativa independiente por arista.
- Omisión, aprobación de paso, excepción/revocación, continuidad de seguridad y aceptación de riesgo son decisiones diferentes. Todos los cierres conservan aceptación vigente ORG_ADMIN; HIGH/CRITICAL mantiene aprobación adicional.
- Propagación conservadora por procedencia y aviso genérico aprobados e implementados; una decisión no se hereda entre ejecuciones.
- PDF/PNG/JPEG/TXT hasta 10 MB; retirados conservados sin purga. Diagnóstico no borra ni libera cuarentenas; no afirma antimalware.
- La Iteración 33 verifica EXPLAIN_STEP real sin thinking con datos sintéticos; no certifica todos los tipos ni corrección técnica. No se ejecutan acciones externas automáticamente.
- Pendientes decisiones de claves/plazos para respuestas originales de IA y políticas productivas posteriores de archivo/retención. RESTRICTED ya tiene política aprobada e implementación.

## 6. Entorno y base de datos: último estado verificado

| Elemento | Estado verificado |
|---|---|
| Solución | apps/api/OpenIRP.slnx: Domain, Application, Infrastructure, Api e IntegrationTests. |
| SDK utilizado | .NET 10.0.403; compilación Release sin errores ni advertencias en la última comprobación. |
| PostgreSQL habitual | Contenedor openirp-postgres; PostgreSQL 17.11, 127.0.0.1:5433; base openirp_dev, propietario openirp. |
| PostgreSQL de pruebas | Iteración39: suite global completa 1426/1426 PG17.11 y 1426/1426 PG18.6, sin fallidas/omitidas, incluidos32 nuevos. |
| Ollama habitual | Contenedor openirp-ollama, puerto local 11435 en el último cierre. |
| Migraciones habituales | 33; última:20261030210850_PlaybookProposalConversions. |
| Datos de referencia | Ocho capacidades y tres categorías de incidente. |
| Identidad y negocio | Tablas vacías en el último cierre: usuarios, organizaciones, membresías, auditoría, inventario, incidentes, playbooks, ejecuciones, aprobaciones, evidencias y sus historiales. |
| Procesos temporales | API de smoke y contenedores/clústeres propios de pruebas/restauración detenidos. |
| Puertos temporales | Sin listeners en 55432, 55433, 7113 y 5195 al cerrar la verificación; este dato es histórico, no una lectura permanente. |

No se fabricaron cuentas ni datos de negocio en la base habitual. Las pruebas autenticadas utilizaron bases temporales. Las pruebas manuales con usuarios reales requieren el aprovisionamiento administrativo explícito de la guía, sin credenciales predeterminadas.

### Migraciones aplicadas, en orden

1. 20261022130822_InitialIdentityOrganizations
2. 20261022175420_BasicAdministrativeAudit
3. 20261022183846_CatalogsCapabilitiesAssets
4. 20261022192153_InitialIncidentRegister
5. 20261022194422_IncidentAssetSnapshots
6. 20261022204102_IncidentCapabilityAssessments
7. 20261023032311_IncidentImpactAssessment
8. 20261023141918_IncidentContextAssessment
9. 20261023200334_IncidentCriticalityAssessment
10. 20261023202856_IncidentSeverityClassification
11. 20261023220910_IncidentLifecycleClosure
12. 20261023231051_PlaybookDraftCatalog
13. 20261024010838_PlaybookPublication
14. 20261024021251_PlaybookCloning
15. 20261024034804_InitialPlaybookExecutions
16. 20261024224015_StepApprovals
17. 20261026163753_IncidentTextReferenceEvidence
18. 20261026183812_PrivateEvidenceFiles
19. 20261026203604_SkipAuthorizations
20. 20261026224629_DependencyExceptions
21. 20261027024554_DependencyExceptionRevocations
22. 20261027031839_ExecutionSecurityHolds
23. 20261027145849_ClosureRiskReviews
24. 20261027193143_OperationalReviews
25. 20261027193519_RestrictedEvidence
26. 20261027193702_DerivedSecurityAlerts
27. 20261027235738_LocalAssistanceAssessments
28. 20261028015408_HumanAssistanceReviews
29. 20261029152711_StepAdaptationAssistance
30. 20261029164137_IncidentSummaryAssistance
31. 20261030173101_PlaybookProposalAssessments
32. 20261030203356_PlaybookProposalRejections
33. 20261030210850_PlaybookProposalConversions

No volver a tratar StepApprovals, IncidentTextReferenceEvidence, PrivateEvidenceFiles ni SkipAuthorizations ni DependencyExceptions ni DependencyExceptionRevocations como pendientes ni ejecutar downgrade para reanudar. Cualquier nueva migración debe revisar destino, historial y respaldo restaurado antes de aplicarse a la base habitual.

## 7. Verificaciones y evidencias principales

| Verificación | Resultado | Evidencia local |
|---|---|---|
| Selección final Iteración 23 — PG17 / PG18.3 | 312/312 por motor; 32 nuevas incluidas; sin fallidas/omitidas | [PG17](../artifacts/security-related-pg17-cff5ff6c18264118aec6ba427f65efdb/paso26-pg17.trx), [PG18.3](../artifacts/security-related-pg18-00b62d5d82774e10ad035991f44a692b/paso26.trx) |
| Migración 22 y conservación | Respaldo restaurado; datos anteriores conservados; tablas nuevas vacías | [Conteos](../artifacts/security-holds/after-counts.json) |
| HTTPS Iteración 23 | health/OpenAPI/Swagger 200; 67 operaciones revisadas con anónimos 401 | [Resultados](../artifacts/security-http-74e8f27e21c54091a9b36241af0a0c56/results.json) |
| Selección final Iteración 22 — PG17 / PG18.3 | 280/280 por motor; 43 nuevas incluidas, 237 existentes; sin fallidas/omitidas | [PG17](../artifacts/revocation-related-pg17-2a3f8b3c43a2477b8a0942ba0b897936/paso26-pg17.trx), [PG18.3](../artifacts/revocation-related-pg18-c358fb522f014cc796a44f3683e8104e/paso26.trx) |
| Migración 21, respaldo y conservación | Respaldo restaurado; datos previos idénticos; nueva tabla vacía | [Conteos](../artifacts/dependency-revocations/after-counts.json), [restauración](../artifacts/dependency-revocations/restore-verified.txt) |
| HTTPS Iteración 22 | health/OpenAPI/Swagger 200; 62 operaciones comprobadas con anónimos 401 | [Resultados](../artifacts/revocation-http-25d3cea699e542e4862424f6f7a35978/results.json) |
| Selección final Iteración 21 — PG17 / PG18.3 | 118/118 por motor; 27 nuevas incluidas y 91 existentes; sin fallidas/omitidas | [PG17](../artifacts/dependency-readiness-pg17-7aa52980a9924adda338c57ed26b1036/paso26-pg17.trx), [PG18.3](../artifacts/dependency-readiness-pg18-920c0ea56fe046c4a5e02f9a9d96b996/paso26.trx) |
| HTTPS Iteración 21 | health/OpenAPI/Swagger 200; 60 operaciones comprobadas con anónimos 401 | [Resultados](../artifacts/dependency-readiness-http-ca3b712512ec44eaad3e196932915983/results.json) |
| Datos locales Iteración 21 | Conteos y 20 IDs de migración idénticos; sin migraciones nuevas | [Comparación](../artifacts/dependency-readiness/unchanged.txt) |
| Global inicial Iteración 20 — PG17 / PG18.3 | 767/768 por motor; único fallo de fixture TRUNCATE corregido | [PG17](../artifacts/dependency-full-pg17-9ca443f12ca648b3a9694cf5a98e18c2/paso26-pg17.trx), [PG18.3](../artifacts/dependency-full-pg18-d1527556f5594b429a0d753d27af0929/paso26.trx) |
| Final enfocada Iteración 20 — PG17 / PG18.3 | 54/54 por motor: 51 de excepciones y tres de historial; sin fallidas/omitidas | [PG17](../artifacts/dependency-final-pg17-9755baca29034b7a838365203bc023dd/paso26-pg17.trx), [PG18.3](../artifacts/dependency-final-pg18-3b4765896f184c8a8e61184cd4aa02c4/paso26.trx) |
| Migración 20 y conservación | Conteos previos idénticos; nueva tabla vacía; respaldo restaurado | [Conteos](../artifacts/dependency-exceptions-dev-66f182a79e0848bf90c3ea7d70cff43b/after-counts.json), [restauración](../artifacts/dependency-exceptions-dev-66f182a79e0848bf90c3ea7d70cff43b/restore-verified.txt) |
| HTTPS Iteración 20 | health/OpenAPI/Swagger 200; 59 operaciones comprobadas con anónimos 401 | [Resultados](../artifacts/dependency-exceptions-http-1c9f40f709924ce48852cbbff564ec8b/results.json) |
| Regresión global histórica PG17 (Iteración 18) | 678/678, cero fallidas/omitidas | [TRX PG17](../artifacts/skip-full-pg17-f9235989e33e4cef92d0a4899da01781/paso26-pg17.trx) |
| Regresión global histórica PG18.3 (Iteración 18) | 678/678, cero fallidas/omitidas | [TRX PG18](../artifacts/skip-full-pg18-48cc773d90034ad6a04cf7430d4a3ba4/paso26.trx) |
| Bloque de omisiones | 38/38 enfocadas, incluidas en la regresión completa | [TRX enfocado](../artifacts/skip-focused-pg17-5b04e336c13e40a6b8e88fd8d4b0a6e8/paso26-pg17.trx) |
| Selección relacionada Iteración 19 — PG17 | 182/182, incluye 40 nuevas; no es la regresión global | [TRX PG17](../artifacts/readiness-relevant-pg17-f89282ee88b24bf38c387f06161512ea/paso26-pg17.trx) |
| Selección relacionada Iteración 19 — PG18.3 | 182/182, incluye 40 nuevas; no es la regresión global | [TRX PG18](../artifacts/readiness-relevant-pg18-81e1b877e37e427f962187f3dbba0981/paso26.trx) |
| Contexto local Iteración 19 | Conteos e IDs de 19 migraciones sin cambios; sin migración nueva | [Comparación](../artifacts/readiness-dev-checks-1bfa35949e7146e48e9cdcc95f0d35ed/unchanged.txt) |
| Compilación / modelo | Release limpio, EF sin diferencias pendientes | Guía 18 y artifacts |
| HTTPS local Iteración 19 | health/OpenAPI/Swagger 200; 56 operaciones revisadas con anónimos 401 y enums textuales | [Resultados](../artifacts/readiness-http-baed39f398034661942180f29e3ef412/results.json) |
| Esquema de omisiones | 20 columnas, 4 FK, 4 triggers nuevos (2 diferidos); controles anteriores conservados | [SQL verificado](../artifacts/skip-authorizations-dev-3a89b0ccac274e988e116758c987e029/schema-verified.txt) |
| Conservación de datos | Conteos anteriores idénticos; 19 migraciones y cero omisiones nuevas | [Conteos](../artifacts/skip-authorizations-dev-3a89b0ccac274e988e116758c987e029/after-counts.json) |
| Respaldo recuperable | Dump restaurado en PostgreSQL aislado; conteos/historial coincidentes | [Restauración](../artifacts/skip-authorizations-dev-3a89b0ccac274e988e116758c987e029/restore-verified.txt) |

En Iteración 20, la regresión global no se repitió después de corregir el fixture y añadir la comprobación SQL de organización activa. La matriz global más enfocada acredita 769 IDs distintos aprobados por motor; no es una ejecución global final de 769/769. Ver §16.

Las 38 enfocadas históricas se incluyen en las 678, no se suman. Las 56 operaciones HTTP de Iteración 19 son el conjunto revisado,
no el total de endpoints de la API. health es estático y no certifica PostgreSQL/Ollama.
Los flujos autenticados/CSRF se probaron en bases temporales; en openirp_dev solo se hicieron comprobaciones anónimas.

### Último respaldo previo a ExecutionSecurityHolds

- Archivo: artifacts/security-holds/openirp_dev-before-security-holds.dump.
- SHA256: 6FF919DC56211F8ABA78B72CA49C39C2358EE4251F62A27578D34635F807AF21.
- Estado previo a migración 22, restaurado en PostgreSQL aislado y cotejado. Sin FILE registrados; futuros respaldos con archivos reales deben incluir el directorio privado.
- SQL, verificación de esquema, matrices, conteos y scripts en artifacts/security-holds y las carpetas de resultados enlazadas.

Esta bitácora no copia código, TRX ni dump. artifacts queda fuera de Git; preservar sus archivos locales
y el código pendiente por separado. Las entradas de §10–19 mantienen la secuencia histórica.

## 8. Estado de Git y trabajo local por conservar

Último HEAD local comprobado:

- 9cec6a075c918ca88bf02fdda6b8ad750c8cf4a3.
- Mensaje: feat(api): completar evaluaciones, playbooks y evidencias privadas.
- Rama: feature/paso26-identidad-organizaciones, con seguimiento de origin de la misma rama.
- El commit/push de API de iteraciones 7–17 se verificó en la petición anterior.
- Swagger e iteraciones 18–23 quedan locales, junto con frontend/configuraciones/documentación mixta preservados.
- En esta continuación no se hizo commit, push, merge ni fetch. La captura de §11 es histórica.

Conservar especialmente:

- Contratos, entidades y servicios de contexto, criticidad, severidad y ciclo de vida.
- Módulo de playbooks: borradores, publicación, versiones, revisión, retirada y clonación.
- Ejecuciones, tareas y STEP_APPROVAL.
- Mapeos, migraciones, Designer y snapshot de EF; no guardar solamente los servicios y olvidar el esquema.
- Pruebas integradas, ajustes de fixtures, script de permisos runtime y documentación.
- Frontend, su guía y su script de arranque; se preservaron como trabajo local existente.

Las entradas cronológicas distinguen el commit/push previo de los cambios locales posteriores; conservar también los archivos sin seguimiento.

## 9. Secuencia para retomar el trabajo

1. Abrir D:\Desarrollos\OpenIRP y leer esta bitácora, el documento maestro y las guías de Iteración 16–19.
2. Revisar git status, rama y posibles cambios realizados después de esta captura; preservar todo el trabajo existente.
3. Para descubrimiento de código, preferir codebase-memory-mcp sobre búsquedas de archivos; proyecto del grafo: D-Desarrollos-OpenIRP. Reindexar si falta o está desactualizado.
4. Confirmar SDK, Docker, binding/base/propietario e historial actual de migraciones. No suponer que la base continúa vacía.
5. Continuar con alternativas verificadas, capacidades y continuidad por seguridad según el plan; conservar FILE privado, selección activa exacta y recuperación ya implementados. No habilitar RESTRICTED ni purga por inferencia.
6. Añadir verificaciones de aislamiento entre organizaciones/incidentes/tareas, permisos, historial, rollback y carreras según los cambios.
7. Ejecutar compilación y pruebas en bases temporales. Para modificar openirp_dev, comprobar y restaurar un respaldo antes de aplicar la migración nueva.
8. Actualizar plan maestro, guía de la nueva entrega y esta bitácora con resultados reales, rutas de evidencia y bloqueantes.
9. Commit/push únicamente cuando se solicite; no sobrescribir cambios ni hacer merge remoto por inferencia.

Comandos habituales desde la raíz del repositorio:

```powershell
git status --short --branch
dotnet --version
docker ps --format '{{.Names}} {{.Ports}}'

# Pruebas sobre instancias temporales propias:
./ci/Test-IdentityDocker.ps1
./ci/Test-IdentityLocal.ps1

# Arranque manual local, cuando corresponda:
./ci/Start-LocalApi.ps1
./ci/Start-LocalWeb.ps1
```

No ejecutar las pruebas integradas sobre la base habitual. El arranque de API no aplica migraciones ni crea cuentas automáticamente. Revisar los parámetros y prerrequisitos de las guías antes de usar los scripts.

## 10. Entradas cronológicas de cierre

| Fecha | Avance / incidencia | Resultado |
|---|---|---|
| 2026-10-22 a 2026-10-23 | Identidad, auditoría, inventario, incidentes y evaluación contextual/CIA/severidad; avances detallados en guías y plan maestro. | Base de los módulos actuales; parte del trabajo quedó en el commit 0c70669 y las entregas posteriores permanecieron locales. |
| 2026-10-23 a 2026-10-24 | Ciclo de vida, catálogo/versionado/publicación/clonación de playbooks, ejecuciones y tareas. | Entregas incrementales verificadas; límites pendientes documentados. |
| 2026-10-24 | Implementación de STEP_APPROVAL y regresión completa PostgreSQL 18.3. | 565/565; bloqueo del motor Docker impidió entonces PG17 y la migración habitual. |
| 2026-10-25 | Docker recuperado; PG17, respaldo/restauración, migración local StepApprovals, esquema y HTTPS. | 565/565 PG17, 16 migraciones, conteos conservados, procesos propios detenidos; bloqueo anterior resuelto. |
| 2026-10-25 | Creación de esta bitácora por solicitud del usuario. | Consolidación de avances, decisiones, evidencias, trabajo sin commit y pendientes. Sin cambios funcionales, pruebas adicionales ni commit/push por esta operación documental. |

Para próximas entradas registrar fecha, alcance, archivos relevantes, decisiones del usuario, migraciones/destino, pruebas y evidencias, respaldos, estado Git, bloqueantes y siguiente paso. Conservar el historial de decisiones; marcar expresamente cuándo un bloqueo queda resuelto.

## 11. Captura de estado Git al crear la bitácora

Captura obtenida antes de crear este archivo; no incluye la propia bitácora nueva. Es una referencia histórica, no una lista para descartar archivos ni una lectura permanente del repositorio.

```text
## feature/paso26-identidad-organizaciones...origin/feature/paso26-identidad-organizaciones
 M OpenIRP_Documentacion/iteraciones/Iteracion06_Evaluacion_CIA.md
 M OpenIRP_Documentacion/OpenIRP_Planificacion_Integral.md
 M OpenIRP_Documentacion/referencia/Propuesta_Regla_Severidad_v1.md
 M README.md
 M apps/api/OpenIRP.Api/Program.cs
 M apps/api/OpenIRP.Application/Incidents/IIncidentService.cs
 M apps/api/OpenIRP.Domain/Entities/IncidentEntities.cs
 M apps/api/OpenIRP.Infrastructure/Incidents/IncidentService.cs
 M apps/api/OpenIRP.Infrastructure/Persistence/Configurations/IncidentMapping.cs
 M apps/api/OpenIRP.Infrastructure/Persistence/Migrations/OpenIrpDbContextModelSnapshot.cs
 M apps/api/OpenIRP.Infrastructure/Persistence/OpenIrpDbContext.cs
 M apps/api/OpenIRP.IntegrationTests/AdministrativeAuditTests.cs
 M apps/api/OpenIRP.IntegrationTests/IncidentAssetTests.cs
 M apps/api/OpenIRP.IntegrationTests/IncidentCapabilityTests.cs
 M apps/api/OpenIRP.IntegrationTests/IncidentImpactTests.cs
 M ci/grant-runtime.sql
?? OpenIRP_Documentacion/frontend/Frontend_Local.md
?? OpenIRP_Documentacion/iteraciones/Iteracion10_Ciclo_Vida_Cierre.md
?? OpenIRP_Documentacion/iteraciones/Iteracion11_Catalogo_Borradores_Playbooks.md
?? OpenIRP_Documentacion/iteraciones/Iteracion12_Publicacion_Versiones_Playbooks.md
?? OpenIRP_Documentacion/iteraciones/Iteracion13_Clonacion_Playbooks.md
?? OpenIRP_Documentacion/iteraciones/Iteracion14_Ejecuciones_Tareas.md
?? OpenIRP_Documentacion/iteraciones/Iteracion15_Aprobaciones_Pasos.md
?? OpenIRP_Documentacion/iteraciones/Iteracion07_Contexto_Incidente.md
?? OpenIRP_Documentacion/iteraciones/Iteracion08_Criticidad_Incidente.md
?? OpenIRP_Documentacion/iteraciones/Iteracion09_Severidad_Incidente.md
?? apps/api/OpenIRP.Api/Controllers/ExecutionsController.cs
?? apps/api/OpenIRP.Api/Controllers/IncidentContextController.cs
?? apps/api/OpenIRP.Api/Controllers/IncidentCriticalityController.cs
?? apps/api/OpenIRP.Api/Controllers/IncidentSeverityController.cs
?? apps/api/OpenIRP.Api/Controllers/IncidentWorkflowController.cs
?? apps/api/OpenIRP.Api/Controllers/PlaybookCloneControllers.cs
?? apps/api/OpenIRP.Api/Controllers/PlaybookDraftControllers.cs
?? apps/api/OpenIRP.Api/Controllers/PlaybookPublicationControllers.cs
?? apps/api/OpenIRP.Application/Executions/
?? apps/api/OpenIRP.Application/Incidents/IncidentContextContracts.cs
?? apps/api/OpenIRP.Application/Incidents/IncidentCriticalityContracts.cs
?? apps/api/OpenIRP.Application/Incidents/IncidentSeverityContracts.cs
?? apps/api/OpenIRP.Application/Incidents/IncidentWorkflowContracts.cs
?? apps/api/OpenIRP.Application/Playbooks/
?? apps/api/OpenIRP.Domain/Entities/ExecutionEntities.cs
?? apps/api/OpenIRP.Domain/Entities/IncidentContext.cs
?? apps/api/OpenIRP.Domain/Entities/IncidentCriticality.cs
?? apps/api/OpenIRP.Domain/Entities/IncidentSeverity.cs
?? apps/api/OpenIRP.Domain/Entities/IncidentWorkflow.cs
?? apps/api/OpenIRP.Domain/Entities/PlaybookEntities.cs
?? apps/api/OpenIRP.Domain/Entities/PlaybookReview.cs
?? apps/api/OpenIRP.Domain/Entities/StepApproval.cs
?? apps/api/OpenIRP.Domain/Playbooks/
?? apps/api/OpenIRP.Domain/Severity/
?? apps/api/OpenIRP.Infrastructure/Incidents/IncidentContextService.cs
?? apps/api/OpenIRP.Infrastructure/Incidents/IncidentCriticalityService.cs
?? apps/api/OpenIRP.Infrastructure/Incidents/IncidentExecutionReadService.cs
?? apps/api/OpenIRP.Infrastructure/Incidents/IncidentExecutionService.cs
?? apps/api/OpenIRP.Infrastructure/Incidents/IncidentSeverityService.cs
?? apps/api/OpenIRP.Infrastructure/Incidents/IncidentStepApprovalService.cs
?? apps/api/OpenIRP.Infrastructure/Incidents/IncidentWorkflowService.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Configurations/ExecutionMapping.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Configurations/PlaybookMapping.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Configurations/StepApprovalMapping.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Migrations/20261023141918_IncidentContextAssessment.Designer.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Migrations/20261023141918_IncidentContextAssessment.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Migrations/20261023200334_IncidentCriticalityAssessment.Designer.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Migrations/20261023200334_IncidentCriticalityAssessment.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Migrations/20261023202856_IncidentSeverityClassification.Designer.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Migrations/20261023202856_IncidentSeverityClassification.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Migrations/20261023220910_IncidentLifecycleClosure.Designer.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Migrations/20261023220910_IncidentLifecycleClosure.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Migrations/20261023231051_PlaybookDraftCatalog.Designer.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Migrations/20261023231051_PlaybookDraftCatalog.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Migrations/20261024010838_PlaybookPublication.Designer.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Migrations/20261024010838_PlaybookPublication.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Migrations/20261024021251_PlaybookCloning.Designer.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Migrations/20261024021251_PlaybookCloning.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Migrations/20261024034804_InitialPlaybookExecutions.Designer.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Migrations/20261024034804_InitialPlaybookExecutions.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Migrations/20261024224015_StepApprovals.Designer.cs
?? apps/api/OpenIRP.Infrastructure/Persistence/Migrations/20261024224015_StepApprovals.cs
?? apps/api/OpenIRP.Infrastructure/Playbooks/
?? apps/api/OpenIRP.IntegrationTests/ExecutionPersistenceTests.cs
?? apps/api/OpenIRP.IntegrationTests/ExecutionTests.cs
?? apps/api/OpenIRP.IntegrationTests/IncidentContextTests.cs
?? apps/api/OpenIRP.IntegrationTests/IncidentCriticalityTests.cs
?? apps/api/OpenIRP.IntegrationTests/IncidentSeverityTests.cs
?? apps/api/OpenIRP.IntegrationTests/IncidentWorkflowRuleTests.cs
?? apps/api/OpenIRP.IntegrationTests/IncidentWorkflowTests.cs
?? apps/api/OpenIRP.IntegrationTests/LegacyIncidentFixture.cs
?? apps/api/OpenIRP.IntegrationTests/PlaybookClonePersistenceTests.cs
?? apps/api/OpenIRP.IntegrationTests/PlaybookCloneTests.cs
?? apps/api/OpenIRP.IntegrationTests/PlaybookDependencyGraphTests.cs
?? apps/api/OpenIRP.IntegrationTests/PlaybookDraftPersistenceTests.cs
?? apps/api/OpenIRP.IntegrationTests/PlaybookDraftTests.cs
?? apps/api/OpenIRP.IntegrationTests/PlaybookPublicationPersistenceTests.cs
?? apps/api/OpenIRP.IntegrationTests/PlaybookPublicationTests.cs
?? apps/api/OpenIRP.IntegrationTests/SeverityRuleV1Tests.cs
?? apps/api/OpenIRP.IntegrationTests/StepApprovalTests.cs
?? apps/web/
?? ci/Start-LocalWeb.ps1
```

## 12. Actualización 2026-10-26 — Iteración 16

Se incorporaron evidencias TEXT/REFERENCE de incidente/tarea y selección explícita de completionEvidenceId para finalizar tareas. [Guía completa y archivos editados](iteraciones/Iteracion16_Evidencias_Incidente_Tarea.md).

- Registro por ORG_ADMIN/ANALYST activos; consulta por miembros activos autorizados; retirada solo ORG_ADMIN. PLATFORM_ADMIN no obtiene acceso privado implícito.
- Contenido/ámbito inmutables. FILE y RESTRICTED continúan rechazados.
- Registrar actualiza la revisión/historia del incidente. Retirar usa la revisión propia de evidencia sin modificar incidente/ejecución, incluso después del cierre.
- La retirada oculta título/contenido en la API, sin purgar la base ni respaldos. Una tarea completada conserva el identificador del soporte histórico; no se reabre por una retirada posterior.
- La finalización exige evidencia activa de la misma tarea exacta cuando corresponde. Se conservan aprobación, responsable, dependencias y fuente utilizable; una evidencia general del incidente no sustituye el vínculo de tarea.
- **114/114 enfocadas**, incluidas 39 nuevas, y **604/604 completas en PostgreSQL 17 y 18.3**, cero fallidas/omitidas. Release sin errores/advertencias y EF sin diferencias.
- Respaldo completo restaurado/verificado antes de aplicar 20261026163753_IncidentTextReferenceEvidence a openirp_dev. Datos previos conservados, **17 migraciones**, tablas/referencias nuevas vacías.
- Esquema verificado: dos tablas de 17+10 columnas, siete FK nuevas, cinco checks nuevos y seis triggers, dos diferidos; selección nullable sin DEFAULT en tarea.
- Evidencias: artifacts/incident-evidence-dev-8e65fcff819d4d48a3494a1a36cf1e21/. Dump openirp_dev-before-incident-evidence.dump, SHA256 F329B7403FECCDB972C3D46841692B0435D4F98481188F8D00CF3C6351AD55A3.
- TRX: artifacts/evidence-full-pg17-d0080f5384db4b76be53563ebace8217/paso26-pg17.trx y artifacts/evidence-full-pg18-c254354372ca4bb79163d720bd582781/paso26.trx.
- HTTPS: health/OpenAPI 200 y 46 operaciones del conjunto comprobado con anónimos 401. Evidencia artifacts/incident-evidence-http-a250e6f8bf5c46578b40decbcb64b1dd/. Flujos autenticados/CSRF en bases temporales.
- Fuente y frontend anteriores preservados. Nuevos archivos principales: IncidentEvidence.cs, IEvidenceService.cs, IncidentEvidenceService.cs, EvidenceMapping.cs, EvidenceController.cs, EvidenceTests.cs y migración/Designer. Se ampliaron contratos/servicio de ejecución, DbContext/DI, permisos runtime, check de acciones y fixtures de downgrade/TRUNCATE.
- Sin commit/push/merge nuevos. HEAD sigue en 0c706696499ae3a935c69aee5cdf135d541f5488. La captura Git de §11 es histórica del 2026-10-25 y no enumera los archivos nuevos de esta entrega.

Siguiente alcance: ampliar evidencias a archivos privados con estados de almacenamiento/recuperación y políticas de acceso/retención; continúan omisiones/excepciones, continuidad por seguridad, cierre integrado e IA supervisada. No se detectaron bloqueantes de entorno al terminar esta entrega.

## 13. Actualización 2026-10-26 — Iteración 17

[Guía completa de archivos privados y archivos editados](iteraciones/Iteracion17_Archivos_Privados_Evidencia.md).

El usuario aprobó PDF/PNG/JPEG/TXT hasta 10 MB y conservación privada de retiradas sin borrado automático. Se implementaron carga multipart, SHA-256, metadata inmutable, descarga autorizada y recuperación ORG_ADMIN con estados PENDING/AVAILABLE/FAILED/QUARANTINED.

- Retirada bloquea nuevas lecturas y finalizaciones, conserva los bytes y las referencias históricas. Las lecturas ya autorizadas pueden terminar.
- Se valida extensión/MIME, cabeceras y UTF-8; no se presenta como antivirus ni parser completo.
- El resultado incierto de un commit conserva staging. Se probó la recuperación después de perder una confirmación ya comprometida.
- Directorio privado dedicado, ACL de usuario/SYSTEM en Windows; UUID físico independiente del nombre. .openirp-data excluido de Git y grafos; Startup local configura RootPath sin crear cuentas ni datos automáticamente.
- Regresión completa **639/639 por motor (PG17 y PG18.3)**. Tras el ajuste final de limpieza se repitieron **36/36 casos finales de archivos por motor**. Se solapan; no sumar sus totales ni describirlo como una única ejecución de 640 pruebas.
- TRX completos: artifacts/private-files-full-pg17-efbb24f1dbc84a40b08f240b64774c64/paso26-pg17.trx y artifacts/private-files-full-pg18-4070a5b5217d496bb5a72a680dab2371/paso26.trx.
- TRX finales: artifacts/private-files-final-pg17-732290fc9e9a4325840f004a116de253/paso26-pg17.trx y artifacts/private-files-final-pg18-884921537fed4b4fbd90e26721e6c83c/paso26.trx.
- Release sin errores/advertencias; EF sin diferencias. Respaldo completo restaurado/verificado antes de aplicar 20261026183812_PrivateEvidenceFiles a openirp_dev: **18 migraciones**, datos previos conservados; archivos/eventos nuevos vacíos, sin cuentas ni archivos ficticios.
- Evidencia/SQL/conteos/esquema: artifacts/private-evidence-files-dev-133ea5fec46d43a787de894c07bbb988/. Dump openirp_dev-before-private-evidence-files.dump, SHA256 15493529627CDAEB35B35E4D20E0075CEBAE4A150F4C08812B4924243B66F3C1. No había FILE registrados: un respaldo futuro con archivos reales debe incluir también el directorio privado.
- HTTPS: health/OpenAPI 200 y 51 operaciones comprobadas, con anónimos 401. Evidencia artifacts/private-evidence-files-http-591d18f7b4ae4a1792534332093a85c6/. Negocio autenticado/multipart/CSRF probado sobre bases y directorios temporales.
- Graphify AST/HTML local actualizado (2347 nodos, 6184 relaciones, 178 comunidades), sin llamadas de IA externas; MCP reindexado. Se preservaron AGENTS.md, configuraciones locales y frontend.
- Archivo principales nuevos: EvidenceFile.cs, IFileEvidenceService.cs, PrivateEvidenceStore.cs, IncidentFileEvidenceService.cs, EvidenceFileMapping.cs, EvidenceFilesController.cs, EvidenceFileTests.cs, migración/Designer. Integraciones en evidencia/ejecución/DI/DbContext, runtime grants, arranque y exclusiones.
- No se hizo commit, push ni merge; HEAD permanece 0c706696499ae3a935c69aee5cdf135d541f5488. Las capturas previas son históricas.

Siguen pendientes RESTRICTED, retención/purga física y conciliación de staging desconocido, revisión de cuarentena/antimalware, omisiones/excepciones, continuidad por seguridad, cierre integrado e IA supervisada.


## 14. Actualización 2026-10-26 — Iteración 18 y Swagger

[Guía de omisiones](iteraciones/Iteracion18_Omisiones_Autorizadas.md) y [Swagger local](operacion/Swagger_Local.md).
La API de iteraciones 7–17 quedó publicada en 9cec6a0; los cambios nuevos no se han publicado.
Se mantienen intactos frontend y configuraciones locales.

El responsable solicita con impacto/riesgo; ORG_ADMIN decide. Toda omisión de esta primera subfase requiere
administrador, incluso en pasos opcionales. La aprobación propia requiere excepción explícita justificada.
La solicitud se liga a revisiones de incidente/ejecución y dependencias calculadas por servidor; cualquier escritura
intermedia de esos agregados invalida la decisión pendiente.

Aprobar confirma SKIPPED e historias/auditoría conjuntamente. No se reutiliza STEP_APPROVAL, no se selecciona
evidencia de una acción no realizada, ni se satisfacen dependencias por omitir. Cada omisión posterior
requiere solicitud/decisión independiente. Ejecución terminada no equivale a incidente resuelto o cerrado.

- **38/38 enfocadas** en PostgreSQL 17, incluidas concurrencia, roles, estado, permisos SQL runtime, historial, downgrade protegido, rollback y HTTP/CSRF. Evidencia: artifacts/skip-focused-pg17-5b04e336c13e40a6b8e88fd8d4b0a6e8/paso26-pg17.trx.
- **678/678 de regresión completa en PostgreSQL 17 y 678/678 en PostgreSQL 18.3**, cero fallidas/omitidas. Las 38 enfocadas son parte de las 678, no pruebas adicionales.
- TRX completos: artifacts/skip-full-pg17-f9235989e33e4cef92d0a4899da01781/paso26-pg17.trx y artifacts/skip-full-pg18-48cc773d90034ad6a04cf7430d4a3ba4/paso26.trx. Duraciones: 18m13s y 20m39s respectivamente.
- Release sin errores/advertencias; EF sin diferencias pendientes de modelo.
- Migración 20261026203604_SkipAuthorizations aplicada únicamente a openirp_dev, propietario openirp, PostgreSQL 17.11 en 127.0.0.1:5433, después de respaldo completo restaurado/verificado en otro contenedor sin puertos publicados y cotejo de conteos/historial. **19 migraciones**; datos previos conservados, ocho capacidades/tres categorías y cero autorizaciones nuevas. Sin cuentas ni ejemplos creados en la base habitual.
- Evidencia local, SQL incremental, conteos y esquema: artifacts/skip-authorizations-dev-3a89b0ccac274e988e116758c987e029/. Dump openirp_dev-before-skip-authorizations.dump, SHA256 **B1D3F189E5942FA2AD64EE4151B657A5D855B479C9E0BEB4D290D7F62BBF1330**. Incluye el estado anterior a la migración 19. No había FILE registrados; futuros respaldos con archivos reales requieren también el directorio privado.
- Esquema real verificado: 20 columnas, cuatro FK, cuatro triggers nuevos (dos diferidos), y conservación de controles STEP_APPROVAL/FILE.
- HTTPS posterior a migración: health/OpenAPI/Swagger 200 y **54 operaciones** del conjunto revisado presentes, anónimos 401. Evidencia: artifacts/skip-authorizations-http-82de0b8db74a487ba13ac4dfd44a4d97/results.json. Es un conjunto comprobado, no el total de endpoints de la API; el flujo autenticado de negocio/CSRF se probó en bases temporales.
- MCP reindexado; Graphify AST/HTML actualizado localmente (2438 nodos, 6506 relaciones, 184 comunidades), sin extracción semántica ni llamadas externas de IA.
- Servidores/clústeres propios de pruebas y API temporal detenidos; PostgreSQL/Ollama habituales y frontend preservados. No se hizo commit, push ni merge nuevos; HEAD sigue en 9cec6a075c918ca88bf02fdda6b8ad750c8cf4a3.

Siguen pendientes alternativas/excepciones para ejecutar dependientes, capacidades/suficiencia,
continuidad por security_hold_id y cierre ampliado de riesgos. Se conservan los pendientes de RESTRICTED,
archivos/retención/antimalware e IA supervisada.


## 15. Actualización 2026-10-26 — Iteración 19

[Guía de cobertura declarada](iteraciones/Iteracion19_Cobertura_Capacidades_Ejecucion.md).
Dos GET comparan requisitos de la versión ligada a la ejecución con capacidades efectivas actuales del incidente.
La tarea incorpora requisitos globales y de su paso; no elimina referencias duplicadas entre ámbitos distintos.
Se conserva Unknown explícito, herencia, catálogo inactivo, REQUIRED/RECOMMENDED, notas, limitaciones y revisiones.

RequiresHumanReview es siempre true. El resultado no autoriza tareas ni sustituye dependencias, evidencia,
STEP_APPROVAL, SKIP_AUTHORIZATION o revisión técnica. Las capacidades mostradas en ejecuciones históricas son actuales;
no se atribuyen retrospectivamente a acciones antiguas. Lectura RepeatableRead y resolución en lote.

La configuración HTTP JSON se alinea con MVC para que Swagger describa enums textuales.
No hay cambios de esquema, migración nueva ni nuevos permisos SQL. Se conserva la base habitual en 19 migraciones.

- Release final: cero errores/advertencias; EF sin diferencias pendientes de modelo.
- Primera comprobación: 37/37 nuevas en PostgreSQL 17. Después se añadieron tres casos de aislamiento/límite/runtime.
- Selección final de módulos relacionados: **182/182 en PostgreSQL 17 y 182/182 en PostgreSQL 18.3**, cero fallidas/omitidas, incluyendo **40 casos nuevos** (33 integrados y siete del evaluador). Duraciones 7m23s y 7m25s. Cubre cobertura, capacidades de incidente, ejecuciones, STEP_APPROVAL y SKIP_AUTHORIZATION.
- TRX: artifacts/readiness-relevant-pg17-f89282ee88b24bf38c387f06161512ea/paso26-pg17.trx y artifacts/readiness-relevant-pg18-81e1b877e37e427f962187f3dbba0981/paso26.trx. Las 40 nuevas forman parte de las 182; no se suman.
- No se repitió la regresión global de 678 casos de Iteración 18: esos resultados siguen documentados como históricos. Esta entrega usa la selección descrita, más las verificaciones HTTPS del ajuste final de esquemas JSON.
- HTTPS final: health/OpenAPI/Swagger 200; **56 operaciones** del conjunto revisado con anónimos 401. Ambos GET nuevos figuran en OpenAPI y su respuesta es tipada. Enums de cobertura, nivel, disponibilidad y origen contienen valores textuales válidos. Evidencia: artifacts/readiness-http-baed39f398034661942180f29e3ef412/results.json, openapi.json y coverage-enum-schema.json.
- Development: Swagger/recursos/OpenAPI 200; Production: las mismas rutas 404. Login sin CSRF 400 y organizaciones sin sesión 401 en ambos entornos. Evidencia: artifacts/readiness-swagger-env-b7785337475348d681bbe8b29b99fba2/results.json. Instancias temporales detenidas.
- El esquema JSON final se comprueba conforme a los valores enum generados (OpenAPI puede omitir type cuando enum ya restringe a cadenas); se conserva la serialización MVC previa.
- Conteos e IDs de las **19 migraciones locales anteriores idénticos** antes/después: artifacts/readiness-dev-checks-1bfa35949e7146e48e9cdcc95f0d35ed/before-counts.json, after-counts.json y unchanged.txt. No se aplicó ninguna migración, se cargaron ejemplos ni se crearon cuentas en openirp_dev.
- MCP reindexado (2892 nodos/8320 relaciones); Graphify AST/HTML actualizado localmente (2530 nodos/6751 relaciones/187 comunidades), sin llamadas externas de IA.
- Servidores/clústeres de prueba y API temporal detenidos; Docker PostgreSQL/Ollama y frontend habituales preservados. Sin commit, push, merge ni cambios remotos nuevos; HEAD permanece 9cec6a075c918ca88bf02fdda6b8ad750c8cf4a3.

Nuevos archivos: CapabilityRequirementEvaluation.cs, CapabilityReadinessContracts.cs,
IncidentCapabilityReadinessService.cs, CapabilityReadinessTests.cs y CapabilityRequirementEvaluationTests.cs.
Integraciones en interfaz/controlador de ejecuciones, Program.cs y personalización opcional del fixture ExecutionSeed.
Se preservaron Swagger/Iteración 18 y frontend; sin commit, push ni merge nuevos.

Continúan alternativas/excepciones de dependencias, validación de suficiencia técnica, continuidad por seguridad,
cierre de riesgos, RESTRICTED/operación de archivos e IA supervisada.


## 16. Actualización 2026-10-26 — Iteración 20

[Guía de excepciones individuales de dependencias](iteraciones/Iteracion20_Excepciones_Dependencias.md).

Responsable solicita; ORG_ADMIN decide por vínculo hacia un predecesor SKIPPED con autorización original.
Exige impacto/riesgo y contexto versionado del incidente/capacidades; aprobación propia requiere excepción explícita.
No modifica el DAG ni el estado SKIPPED. Aprobaciones/evidencias y decisiones por otros vínculos siguen siendo independientes.

Autorización pendiente exige revisiones inmediatas; la aprobada se revalida al avanzar y caduca por reasignación
o cambios de contexto relevante. El SQL comprueba organización activa, participantes y estado final diferido.
No implementa acciones alternativas ni continuidad sobre versiones retiradas.

- Compilación Release final: cero errores y advertencias. EF confirma que no hay diferencias pendientes de modelo.
- Regresión global inicial: **767/768 en PostgreSQL 17 y 767/768 en PostgreSQL 18.3**, sin omitidas. El único fallo fue SkipHistoryIsAppendOnlyInSqlAndEf(operation: "truncate"): la nueva FK adelantaba el error 0A000 al 42501 esperado. Se corrigió el fixture para truncar ambas tablas relacionadas y comprobar el guard append-only.
- Verificación final: **54/54 en cada motor**, sin fallidas/omitidas: **51 casos de excepciones** y tres variantes de historial de omisiones. Incluye organización activa en SQL, aislamiento, roles/CSRF, contexto vigente, rollback, concurrencia, múltiples dependencias, aprobación de paso, evidencia y permisos runtime.
- No se repitió toda la suite después del ajuste. Las ejecuciones global y enfocada acreditan 769 IDs de caso distintos aprobados por motor; no equivalen a una ejecución global final de 769/769. Se usan IDs TRX porque dos nombres de presentación truncados coinciden.
- TRX globales: [PG17](../artifacts/dependency-full-pg17-9ca443f12ca648b3a9694cf5a98e18c2/paso26-pg17.trx), [PG18.3](../artifacts/dependency-full-pg18-d1527556f5594b429a0d753d27af0929/paso26.trx). TRX finales: [PG17](../artifacts/dependency-final-pg17-9755baca29034b7a838365203bc023dd/paso26-pg17.trx), [PG18.3](../artifacts/dependency-final-pg18-3b4765896f184c8a8e61184cd4aa02c4/paso26.trx).
- Matrices verificables con hashes: [PG17](../artifacts/dependency-exceptions-dev-66f182a79e0848bf90c3ea7d70cff43b/validation-matrix-pg17.json), [PG18.3](../artifacts/dependency-exceptions-dev-66f182a79e0848bf90c3ea7d70cff43b/validation-matrix-pg18.json).
- Respaldo completo anterior a la migración 20 restaurado en PostgreSQL aislado, con conteos e historial coincidentes. SHA256: 22232280AE668ADD92F72B5ACE17F5C2A3C3F6E6320866D63EEB28C4255E9921. [Restauración](../artifacts/dependency-exceptions-dev-66f182a79e0848bf90c3ea7d70cff43b/restore-verified.txt).
- Migración **20261026224629_DependencyExceptions aplicada únicamente a openirp_dev local, 127.0.0.1:5433**. Se conservan los conteos previos: ocho capacidades, tres categorías, identidad/negocio/historiales vacíos; dependency_exceptions tiene cero filas. Historial de 20 migraciones. [Conteos](../artifacts/dependency-exceptions-dev-66f182a79e0848bf90c3ea7d70cff43b/after-counts.json).
- SQL incremental final revisado; esquema comprobado: 23 columnas, siete FK, cuatro triggers nuevos (dos diferidos). Conserva guards de STEP_APPROVAL, FILE y organización activa. [SQL final](../artifacts/dependency-exceptions-dev-66f182a79e0848bf90c3ea7d70cff43b/DependencyExceptions-final.sql), [comprobación](../artifacts/dependency-exceptions-dev-66f182a79e0848bf90c3ea7d70cff43b/Verify-DependencySchema.sql).
- HTTPS posterior a la migración: health/OpenAPI/Swagger 200; **59 operaciones del conjunto revisado** responden 401 sin sesión. Las tres rutas nuevas y sus contratos figuran en OpenAPI. No es el total de endpoints; health es estático. [Resultados](../artifacts/dependency-exceptions-http-1c9f40f709924ce48852cbbff564ec8b/results.json).
- Las pruebas autenticadas utilizaron bases temporales; no se crearon cuentas ni datos de negocio en la base habitual. Docker se reinició al detectarse detenido; PostgreSQL/Ollama habituales vuelven a estar disponibles. API y procesos propios de prueba se cerraron.
- Grafo MCP reindexado: 3030 nodos/8997 relaciones. Graphify AST/HTML: 2636 nodos/7179 relaciones/193 comunidades, sin IA externa.
- Sin commit, push, merge ni cambios remotos nuevos; HEAD permanece 9cec6a075c918ca88bf02fdda6b8ad750c8cf4a3.


Se preservaron frontend, Swagger y cambios anteriores. Nuevos contratos/entidad/mapeo/servicio/pruebas y
migración DependencyExceptions; se integran controladores, predicados de avance/STEP_APPROVAL, DbContext,
permisos runtime y fixtures de TRUNCATE.
Sin commit, push ni merge nuevos. Continúan continuidad por security_hold_id, alternativas verificadas,
revocación específica, cierre de riesgos, RESTRICTED/operación de archivos e IA supervisada.


## 17. Actualización 2026-10-26 — Iteración 21

[Guía de vigencia de dependencias](iteraciones/Iteracion21_Vigencia_Dependencias.md).

Consulta tipada por tarea: satisfacción actual separada de la última solicitud/decisión histórica.
Una aprobación caducada no satisface el vínculo. Lectura RepeatableRead, consulta por lote y predicado SQL compartido.
Sin cambios de escritura, esquema o migraciones.

- Release final con .NET SDK 10.0.403: cero errores y advertencias; EF sin diferencias pendientes de modelo.
- Selección final de módulos relacionados: **118/118 en PostgreSQL 17 y 118/118 en PostgreSQL 18.3**, sin fallidas/omitidas: **27 casos nuevos** de esta consulta y 91 existentes de excepciones/capacidades. Las 27 están incluidas en las 118; no se suman.
- Evidencias finales: [TRX PG17](../artifacts/dependency-readiness-pg17-7aa52980a9924adda338c57ed26b1036/paso26-pg17.trx), [TRX PG18.3](../artifacts/dependency-readiness-pg18-920c0ea56fe046c4a5e02f9a9d96b996/paso26.trx); [matriz y hashes](../artifacts/dependency-readiness/validation.json).
- Cubre estados de predecesores, solicitud/rechazo/aprobación, caducidad, STEP_APPROVAL independiente, múltiples aristas, aislamiento real entre organizaciones/ejecuciones, roles/lockout, HTTP/no-store, cuenta SQL limitada y cambio concurrente de capacidades entre lecturas.
- La primera ejecución obtuvo 100/118 por motor: 17 fallos por alias PascalCase incompatibles con el mapeo snake_case y uno por precondición de capacidad del fixture. Se corrigieron ambos. La segunda ejecución obtuvo 117/118 por motor: el fixture de rechazo enviaba indicadores de autoaprobación y fue corregido. Después se repitieron los 118 casos completos de la selección, con los resultados finales indicados. Los TRX iniciales se conservan en artifacts/dependency-readiness-pg17-ffba734ba0aa472893c45218544c247a y artifacts/dependency-readiness-pg18-bd9d309883794c5c8f4840a76873a252.
- No se repitió la regresión global de toda la API; sus resultados históricos y el ajuste de Iteración 20 permanecen documentados por separado.
- HTTPS final: health/OpenAPI/Swagger 200; **60 operaciones del conjunto revisado** responden 401 sin sesión. El GET nuevo y ExecutionDependencySatisfaction figuran en OpenAPI con enum textual. [Resultados](../artifacts/dependency-readiness-http-ca3b712512ec44eaad3e196932915983/results.json). No representa el total de endpoints y health es estático.
- Base habitual openirp_dev en 127.0.0.1:5433 sin cambios: los mismos IDs de 20 migraciones, ocho capacidades/tres categorías y conteos de identidad/negocio/historiales vacíos. Ninguna migración nueva ni datos de ejemplo. [Comparación](../artifacts/dependency-readiness/unchanged.txt), [antes](../artifacts/dependency-readiness/dev-before.json), [después](../artifacts/dependency-readiness/dev-after.json).
- MCP reindexado: 3110 nodos/9242 relaciones. Graphify AST/HTML: 2691 nodos/7363 relaciones/197 comunidades; sin IA externa.
- Procesos propios temporales de pruebas/HTTPS detenidos al cerrar; PostgreSQL/Ollama habituales preservados. Sin commit, push ni merge nuevos; HEAD sigue en 9cec6a075c918ca88bf02fdda6b8ad750c8cf4a3.

Archivos nuevos: DependencyReadinessContracts.cs, IncidentDependencyReadinessService.cs y DependencyReadinessTests.cs. Integraciones en IExecutionService.cs, ExecutionsController.cs, README y documentación maestra. Frontend y trabajo anterior preservados. Continúan revocación específica, alternativas, continuidad por seguridad y cierre de riesgos.


## 18. Actualización 2026-10-27 — Iteración 22

[Guía de revocación de excepciones](iteraciones/Iteracion22_Revocacion_Excepciones.md).

Revocación administrativa por aprobación concreta. Registra historia nueva y bloquea una tarea en curso atómicamente,
sin exigir elegibilidad del responsable para retirar autorización. Exige administrador actual, ámbito, motivo y revisiones.
No habilita continuidad sobre versiones retiradas ni reescribe estados terminales.

- Release final con SDK .NET 10.0.403: cero errores/advertencias; EF sin diferencias de modelo pendientes.
- Primera comprobación enfocada: **38/38 en PostgreSQL 17**, incluidas carreras con ambos escritores esperando en pg_locks.
- Selección final ampliada: **280/280 en PostgreSQL 17 y 280/280 en PostgreSQL 18.3**, sin fallidas/omitidas. Incluye **43 casos nuevos** de revocación y 237 existentes: ejecuciones, STEP_APPROVAL, omisiones, excepciones, cobertura/vigencia y protección de definiciones/fixtures TRUNCATE.
- Las 43 están incluidas en las 280. No se repitió la suite global de toda la API. [TRX PG17](../artifacts/revocation-related-pg17-2a3f8b3c43a2477b8a0942ba0b897936/paso26-pg17.trx), [TRX PG18.3](../artifacts/revocation-related-pg18-c358fb522f014cc796a44f3683e8104e/paso26.trx), [matriz y hashes](../artifacts/dependency-revocations/validation.json).
- Cubre motivo/revisiones/CSRF, roles y cuentas actuales, organizaciones distintas, revocación de autorización caducada, responsable deshabilitado, aristas independientes, reautorización nueva, bloqueo atómico, rollback de ambas revisiones/estado/historiales, doble revocación y carrera contra completar, SQL sin eventos, append-only EF/SQL, cuenta runtime y downgrade protegido.
- Respaldo completo anterior a la migración 21 restaurado en PostgreSQL aislado sin puertos publicados, con conteos e historial idénticos. Dump: artifacts/dependency-revocations/openirp_dev-before-dependency-revocations.dump. SHA256: **37CF59FDCDC0F306291E8683DF7FB89A6453447D6CB94D0B398126A8221984BF**. [Restauración](../artifacts/dependency-revocations/restore-verified.txt).
- Migración **20261027024554_DependencyExceptionRevocations aplicada únicamente a openirp_dev local, 127.0.0.1:5433, propietario openirp**. Se comprobaron destino, conteos actuales y hash del respaldo antes de aplicar. **21 migraciones**; conteos previos conservados, ocho capacidades/tres categorías e identidad/negocio/historiales vacíos. Tabla nueva sin filas. [Conteos](../artifacts/dependency-revocations/after-counts.json).
- SQL incremental revisado; esquema real: 18 columnas, dos FK (una compuesta de diez campos), tres triggers nuevos, uno diferido. Predicado previo preservado salvo exclusión por ID de aprobación revocada; guards anteriores de tarea/STEP_APPROVAL/FILE conservados. [SQL](../artifacts/dependency-revocations/DependencyExceptionRevocations.sql), [comprobación](../artifacts/dependency-revocations/Verify-Schema.sql), [resultado](../artifacts/dependency-revocations/schema-verified.txt).
- HTTPS posterior a migración: health/OpenAPI/Swagger 200; **62 operaciones del conjunto revisado** responden 401 sin sesión. GET/POST de revocación figuran con contratos tipados. [Resultados](../artifacts/revocation-http-25d3cea699e542e4862424f6f7a35978/results.json). No es el total de endpoints; health es estático. Los flujos autenticados se probaron en bases temporales, sin fabricar cuentas ni datos en la base habitual.
- MCP actualizado: 3211 nodos/9669 relaciones. Graphify AST/HTML: 2768 nodos/7644 relaciones/202 comunidades, sin IA externa.
- Servidores propios de pruebas/restauración y API temporal detenidos; PostgreSQL/Ollama habituales y frontend preservados. Sin commit, push ni merge nuevos; HEAD continúa en 9cec6a075c918ca88bf02fdda6b8ad750c8cf4a3.

Archivos e integraciones detallados en la guía; nuevos entidad/mapeo/contrato/servicio/pruebas y migración DependencyExceptionRevocations. Fixtures de TRUNCATE adaptados a la FK nueva. Se preservaron trabajo previo, frontend y configuración. Continúan alternativas verificadas, continuidad por seguridad y cierre integrado de riesgos.


## 19. Actualización 2026-10-27 — Iteración 23

[Guía de bloqueo y continuidad](iteraciones/Iteracion23_Bloqueo_Seguridad_Continuidad.md).

Avisos fuente por versión con ID inmutable; continuidad/cancelación por ORG_ADMIN de cada ejecución.
El aviso nuevo invalida decisiones anteriores. Se preservan controles, versiones y estado histórico de tareas.

- Release final con SDK .NET 10.0.403: cero errores/advertencias; EF sin diferencias pendientes de modelo.
- Primera selección enfocada completada: **17/17 en PostgreSQL 17**. Dos intentos anteriores de aplicar la migración temporal detectaron terminadores SQL y una expresión CASE, corregidos antes de completar esta selección; no afectaron la base habitual.
- Selección final de módulos relacionados: **312/312 en PostgreSQL 17 y 312/312 en PostgreSQL 18.3**, sin fallidas/omitidas: **32 casos nuevos** de seguridad y 280 existentes. Las 32 están incluidas en las 312. No se repitió la suite global de toda la API.
- [TRX PG17](../artifacts/security-related-pg17-cff5ff6c18264118aec6ba427f65efdb/paso26-pg17.trx), [TRX PG18.3](../artifacts/security-related-pg18-00b62d5d82774e10ad035991f44a692b/paso26.trx), [matriz y hashes](../artifacts/security-holds/validation.json).
- Cubre retirada pública/privada, bloqueo actual, continuidad y cancelación posterior, nueva retirada que invalida decisión antigua, roles/CSRF, scopes, revisión optimista, historia EF/SQL/TRUNCATE, rollback de fuente/ejecución/historiales, carreras forzadas, SQL sin eventos, runtime limitado, snapshots concurrentes y migración reversible en vacío/protegida con historia. STEP_APPROVAL/evidencia permanecen obligatorios tras autorizar continuidad.
- El primer lanzador nativo de PostgreSQL 18 se quedó detenido antes de las pruebas bajo redirección de salida. Se detuvieron solo el PowerShell y clúster propios identificados; se reinició sin esa redirección. La ejecución final es la del TRX enlazado. El servicio PostgreSQL de Windows no se detuvo.
- Respaldo anterior a migración 22 restaurado en PostgreSQL aislado, conteos e historial coincidentes. Dump artifacts/security-holds/openirp_dev-before-security-holds.dump; SHA256 **6FF919DC56211F8ABA78B72CA49C39C2358EE4251F62A27578D34635F807AF21**. [Restauración](../artifacts/security-holds/restore-verified.txt).
- Migración **20261027031839_ExecutionSecurityHolds** aplicada solo a openirp_dev local en 127.0.0.1:5433, propietario openirp, tras comprobar respaldo, conteos y hashes de las siete funciones previas. **22 migraciones**, datos anteriores conservados: ocho capacidades/tres categorías, identidad/negocio/historiales vacíos y ambas tablas nuevas vacías. [Conteos](../artifacts/security-holds/after-counts.json).
- Esquema real comprobado: 8+13 columnas, seis FK y siete triggers nuevos (tres diferidos); controles anteriores de aprobación/FILE/revocación conservados. [SQL final](../artifacts/security-holds/ExecutionSecurityHolds-final.sql), [verificador](../artifacts/security-holds/Verify-Schema.sql), [resultado](../artifacts/security-holds/schema-verified.txt).
- HTTPS posterior a migración: health/OpenAPI/Swagger 200 y **67 operaciones revisadas** con anónimos 401. Los cinco endpoints nuevos tienen contratos tipados. [Resultados](../artifacts/security-http-74e8f27e21c54091a9b36241af0a0c56/results.json). No es el total de endpoints; health es estático. Las operaciones autenticadas de negocio se probaron en bases temporales.
- MCP actualizado: 3369 nodos/10117 relaciones. Graphify AST/HTML: 2884 nodos/8002 relaciones/209 comunidades, sin IA externa.
- Procesos propios temporales de pruebas/restauración/HTTPS cerrados; PostgreSQL/Ollama habituales, frontend y trabajo previo preservados. Sin commit, push ni merge; HEAD sigue en 9cec6a075c918ca88bf02fdda6b8ad750c8cf4a3.

Archivos nuevos/integraciones detallados en la guía. Continúan alternativas, cierre agregado de riesgos, propagación a derivadas, RESTRICTED/archivos e IA supervisada.


## 20. Actualización 2026-10-27 — Iteración 24

[Guía y archivos](iteraciones/Iteracion24_Preparacion_Cierre.md).


- Release .NET SDK 10.0.403: cero errores y advertencias. EF no detecta diferencias pendientes de modelo.
- **146/146 en PostgreSQL 17 y 146/146 en PostgreSQL 18.3**, sin fallidas/omitidas: **24 casos nuevos** y 122 existentes de ciclo de vida, ejecuciones y bloqueos de seguridad. Las 24 están incluidas en las 146. No se ejecutó la suite global completa de la API.
- Cubre clasificación pendiente, máximo histórico, cierre directo/revisión, autoaprobación, invalidación, responsables y cuentas actuales, roles/aislamiento, agregados de tareas/evidencias, FILE fallidos, historia/revocación de excepciones, bloqueo vigente, runtime SQL limitado, HTTP/no-store y cancelación concurrente con instantánea consistente.
- Primera selección: 126/146 por motor, con 20 fallos por ordenar después de construir el DTO de agregación. Se movió el orden antes de la proyección SQL y se repitieron las 146 completas de cada motor. Los TRX iniciales permanecen en artifacts/closure-related-pg17-5503a8895167446e895cbe375602aa4e y artifacts/closure-related-pg18-5b7111f589fe4486bfafb1acfd84655d.
- [TRX PG17](../artifacts/closure-related-pg17-ecee0469546a46309dbb9b365df4aae7/paso26-pg17.trx), [TRX PG18.3](../artifacts/closure-related-pg18-6db491e5a5c746cf9f83c30a1b297b46/paso26.trx), [matriz con hashes](../artifacts/closure-readiness/validation.json).
- HTTPS Development: health/OpenAPI/Swagger 200; nuevo GET devuelve 401 anónimo y tiene contrato IncidentClosureReadiness tipado. HTTP autenticado y no-store probados en bases temporales. Health es estático; no acredita conectividad a servicios. [Resultados](../artifacts/closure-http-969b607caf2b40718dfc3ef38eaeb985/results.json), [OpenAPI](../artifacts/closure-http-969b607caf2b40718dfc3ef38eaeb985/openapi.json).
- Base habitual openirp_dev en 127.0.0.1:5433: mismos conteos de tablas app/auth y mismos 22 IDs de migración antes/después. Ocho capacidades, tres categorías, sin usuarios ni incidentes. No se aplicaron migraciones ni operaciones de negocio. [Comparación](../artifacts/closure-readiness/dev-unchanged.txt), [antes](../artifacts/closure-readiness/dev-before.json), [después](../artifacts/closure-readiness/dev-after.json). No fue necesario un respaldo nuevo: esta iteración no escribe datos ni cambia esquema en la base habitual; el respaldo restaurado de Iteración 23 sigue documentado.

Se preserva frontend, Swagger y WIP previo. Sin commit, push ni merge nuevos. Continúan integración de riesgos residuales, alternativas verificadas, propagación a derivadas, RESTRICTED, operación de archivos e IA supervisada.

Grafos finales: MCP 3449 nodos/10287 relaciones; Graphify AST/HTML 2947 nodos/8195 relaciones/221 comunidades, sin IA externa. Procesos propios de pruebas y API temporal detenidos; sin listeners propios 55432/55433/7113 al finalizar. PostgreSQL/Ollama habituales preservados. HEAD permanece 9cec6a075c918ca88bf02fdda6b8ad750c8cf4a3.


## 21. Actualización 2026-10-27 — Iteración 25

[Guía, contrato y archivos](iteraciones/Iteracion25_Contexto_Revision_Cierre.md).

Decisión del usuario: evaluación vigente de ORG_ADMIN obligatoria en TODOS los cierres. Esta entrega implementa la huella y precondición opcional; el registro y requisito obligatorio se implementarán en la siguiente subfase. No afirmar que están habilitados.


- .NET SDK 10.0.403, compilación Release sin errores ni advertencias. EF sin cambios pendientes de modelo.
- Selección enfocada inicial: **23/23 en PostgreSQL 17**. [TRX enfocado](../artifacts/closure-context-focused-pg17-4aff12a9793e4717bcb1fa7cf0203a84/paso26-pg17.trx).
- Regresión final relacionada: **169/169 en PostgreSQL 17 y 169/169 en PostgreSQL 18.3**, cero fallidas/omitidas: 23 nuevas incluidas y 146 existentes de preparación/ciclo de vida/cierre, ejecuciones y bloqueos de seguridad. No es la suite global completa de la API.
- [TRX PG17](../artifacts/closure-context-related-pg17-f27581c2e2004d55ab7079ead86c7800/paso26-pg17.trx), [TRX PG18.3](../artifacts/closure-context-related-pg18-6e0579bb13ea4e1387c82bb748208fe1/paso26.trx), [matriz con hashes](../artifacts/closure-context/validation.json).
- Casos nuevos: estabilidad entre lectores, formato, ámbito, ausencia de permiso implícito, escritura con token confirmado en historial; retirada antes de cierre/solicitud/aprobación/rechazo con revisión de incidente intacta; recuperación FILE; alertas posteriores a ejecución terminal; perfiles/catálogos/membresías/categoría; incidentes y organizaciones ajenas; instantánea concurrente y carreras reales con ambos escritores esperando el gate en pg_locks. Las pruebas existentes incluyen lecturas bajo cuenta SQL limitada y revalidación de cuentas/roles.
- HTTPS Development: health/OpenAPI/Swagger 200, GET anónimo 401; contrato de respuesta incluye closureContextToken y los tres contratos de escritura exponen expectedClosureContext opcional. HTTP autenticado y CSRF se prueban en bases temporales. Health es estático. [Resultados](../artifacts/closure-context-http-7ec630e3294940e7931d03f78ff1e6c6/results.json), [OpenAPI](../artifacts/closure-context-http-7ec630e3294940e7931d03f78ff1e6c6/openapi.json).
- openirp_dev en 127.0.0.1:5433 conserva todos los conteos de tablas app/auth/audit y los 22 IDs de migración. Ocho capacidades, tres categorías, sin usuarios ni incidentes. No se ejecutaron migraciones ni operaciones de negocio en ella. No se generó respaldo nuevo para esta entrega sin escrituras; el respaldo restaurado de Iteración 23 sigue documentado. [Antes](../artifacts/closure-context/dev-before.json), [después](../artifacts/closure-context/dev-after.json), [comparación](../artifacts/closure-context/dev-unchanged.txt).
- Grafos actualizados: MCP 3486 nodos/10504 relaciones; Graphify AST/HTML 2990 nodos/8359 relaciones/218 comunidades, sin IA externa.
- Procesos propios temporales de pruebas y API detenidos; servicios habituales preservados. Sin commit, push, merge ni cambios remotos. HEAD se conserva en 9cec6a075c918ca88bf02fdda6b8ad750c8cf4a3.

Se preservan frontend, Swagger, configuración y WIP previo. Continúan evaluación obligatoria aprobada, alternativas verificadas, RESTRICTED, políticas de archivos e IA supervisada.


## 22. Actualización 2026-10-27 — Iteración 26

[Guía, contrato y archivos](iteraciones/Iteracion26_Evaluacion_Riesgo_Cierre.md).

La política aprobada de evaluación ORG_ADMIN en todos los cierres está IMPLEMENTADA. No es solo una huella informativa. Mantiene independientes las decisiones de riesgo, aprobación de cierre, pasos, omisión y continuidad de ejecución.


- Compilación Release, SDK .NET 10.0.403: cero errores y advertencias. EF sin diferencias pendientes de modelo.
- Selección enfocada inicial: **34/34 en PostgreSQL 17**. [TRX](../artifacts/closure-risk-focused-pg17-1f6469af392b41c09880a64de19d7f04/paso26-pg17.trx).
- Primera selección ampliada: **281/284 en PostgreSQL 17**. Se corrigieron un fixture que comparaba precisión temporal en memoria con la de PostgreSQL y dos escenarios antiguos que no preparaban la aceptación exigida por la política nueva. [TRX inicial](../artifacts/closure-risk-related-pg17-247d9124852f4c86ac5aab059f7433c5/paso26-pg17.trx).
- Suite global: **957/958 en PostgreSQL 17 y 957/958 en PostgreSQL 18.3**, sin omitidas. Único fallo: RestrictedRuntimeCanWriteBusinessAndAppendAuditButCannotMutateHistory, cuyo escenario antiguo cerraba sin evaluación. Se actualizó para registrar la evaluación usando la MISMA cuenta SQL limitada y comprobar el incremento adicional de revisión/auditoría. [Global PG17](../artifacts/closure-risk-full-pg17-810ddd47927244c091d54318d8112df6/paso26-pg17.trx), [global PG18.3](../artifacts/closure-risk-full-pg18-3dc7b88452ca40859db92b838602bf9d/paso26.trx).
- Verificación final después de esa corrección: **285/285 en PostgreSQL 17 y 285/285 en PostgreSQL 18.3**, cero fallidas/omitidas. Incluye las **40 pruebas nuevas**, los módulos relacionados y el caso de cuenta limitada corregido. Las 40 están incluidas en las 285.
- [Final PG17](../artifacts/closure-risk-final-pg17-4f3c50021c504c83ab77d02696345cee/paso26-pg17.trx), [final PG18.3](../artifacts/closure-risk-final-pg18-6a07a226768a43249fec6ba1e93db109/paso26.trx), [matriz y hashes](../artifacts/closure-risk/validation.json).
- No se repitió la suite global completa después del último ajuste de fixture. Las DLL de negocio permanecen byte a byte idénticas a las de las ejecuciones globales. La unión por IDs TRX acredita **958 casos distintos aprobados por motor**, combinando global y final; NO equivale a una ejecución global final de 958/958. [Cobertura PG17](../artifacts/closure-risk/coverage-PG17.json), [cobertura PG18.3](../artifacts/closure-risk/coverage-PG18-3.json), [hashes de negocio](../artifacts/closure-risk/global-business-assemblies.json).
- Cubre aceptación/rechazo y supersesión, vigencia a través de solicitud/aprobación, cambios de contexto sin cambio de revisión, reapertura, cierres anteriores, rol/cuenta/ámbito, declaración propia, validación/CSRF, historial EF/SQL/TRUNCATE, rollback de todos los agregados, SQL sin aceptación/eventos y carreras reales. La cuenta runtime puede registrar evaluación y cerrar, con la misma huella de riesgo bajo timezone distinto, sin mutar historia.
- Respaldo completo anterior a migración 23 restaurado en PostgreSQL 17 aislado, sin puertos publicados. Coinciden todos los conteos app/auth/audit, los 22 IDs de migración previos y las definiciones de funciones. SHA256: **009041B427E5A3564E12F5C3D31838C328762F19D1A6A5A5BA3A17546DB2FA20**. [Restauración](../artifacts/closure-risk/restore-verified.txt), [respaldo y hash](../artifacts/closure-risk/backup-sha256.json).
- Migración **20261027145849_ClosureRiskReviews** aplicada únicamente a openirp_dev local, **127.0.0.1:5433**, propietario openirp, tras comprobar contexto Docker local, destino, respaldo, matriz y ausencia de cambios desde el respaldo. **23 migraciones**; ocho capacidades/tres categorías y conteos previos conservados. closure_risk_reviews tiene cero filas. No se crearon usuarios ni datos de negocio en la base habitual.
- Todas las funciones app/auth previas conservan sus definiciones. Esquema real: 13 columnas, dos FK y cinco triggers nuevos (dos diferidos), con seis funciones. [SQL incremental](../artifacts/closure-risk/ClosureRiskReviews.sql), [verificador](../artifacts/closure-risk/Verify-Schema.sql), [resultado](../artifacts/closure-risk/schema-verified.txt), [conservación](../artifacts/closure-risk/dev-preserved.txt), [antes](../artifacts/closure-risk/dev-before.json), [después](../artifacts/closure-risk/dev-after.json).
- HTTPS posterior: health/OpenAPI/Swagger 200; GET closure-readiness y GET/POST closure-risk-reviews responden 401 anónimos. Contratos tipados y decisiones/revisión/contexto obligatorios presentes en OpenAPI. No es el total de endpoints; health es estático. Los flujos autenticados se verificaron en bases temporales. [Resultados](../artifacts/closure-risk-http-ce7d972b22a646f6a7f7993b5a2b5bdc/results.json), [OpenAPI](../artifacts/closure-risk-http-ce7d972b22a646f6a7f7993b5a2b5bdc/openapi.json).
- MCP actualizado: 3596 nodos/11295 relaciones. Graphify AST/HTML: 3074 nodos/8666 relaciones/231 comunidades, sin IA externa.
- Sin commit, push, merge ni mutaciones remotas. HEAD permanece 9cec6a075c918ca88bf02fdda6b8ad750c8cf4a3. Se preservaron frontend y cambios previos.

Pendientes: alternativas verificadas y suficiencia técnica, propagación de avisos a derivadas, RESTRICTED, operación/retención de archivos e IA supervisada; RLS y despliegue antes de uso real multiempresa.


## 23. Iteración 27 — Soporte de evidencias por ejecución (2026-10-27)

[Contrato, límites y verificaciones](iteraciones/Iteracion27_Soporte_Evidencias_Ejecucion.md).

GET `.../incidents/{incident}/executions/{execution}/evidence-readiness` detalla el soporte actual de la evidencia seleccionada por cada tarea exacta, referencias retiradas, metadatos FILE no disponibles, omisiones y trabajo pendiente. Lectura RepeatableRead con RiskContextToken del mismo snapshot y lote acotado de hasta cien tareas. No devuelve contenido privado ni abre archivos; FileIntegrityVerified=false, TechnicalSufficiencyVerified=false y RequiresHumanReview=true. No cambia tareas, autorizaciones ni la política de aceptación ORG_ADMIN de todos los cierres.

- Release: cero errores/advertencias, EF sin diferencias pendientes.
- Enfocadas: **31/31 PostgreSQL 17**. Regresión relacionada final: **187/187 PostgreSQL 17.11 y 187/187 PostgreSQL 18.3**, sin fallidas/omitidas; las 31 nuevas están incluidas. No se repitió la suite global completa. [PG17](../artifacts/evidence-readiness-related-pg17-5a7b15e314974346ac0fe524b66a88c9/paso26-pg17.trx), [PG18.3](../artifacts/evidence-readiness-related-pg18-b537067f85b44f6d8a881ac4b3e696e2/paso26.trx), [matriz y hashes](../artifacts/evidence-readiness/validation.json).
- Cubre aislamiento, roles/cuentas y SQL limitado, exactitud del vínculo, retirada/cuarentena, lectura terminal, casos históricos inválidos en bases desechables, cien tareas sin truncar, privacidad del lote y retirada concurrente con contexto coherente.
- Base habitual local: **23 migraciones sin cambios**, conteos de todas las tablas app/auth/audit y funciones app/auth idénticos al inicio. Sin migración ni datos de negocio nuevos. [Conservación](../artifacts/evidence-readiness/dev-unchanged.txt), [antes](../artifacts/evidence-readiness/dev-before.json), [después](../artifacts/evidence-readiness/dev-after.json).
- HTTPS: health/OpenAPI/Swagger 200 y nuevo GET 401 anónimo; contrato tipado y enums string verificados. No es una prueba de todos los endpoints. [Resultados](../artifacts/evidence-readiness-http-99b462422a464c3e987e26137517e519/results.json).
- MCP: 3684 nodos/11626 relaciones; Graphify AST/HTML: 3134 nodos/8895 relaciones/223 comunidades, sin IA externa.
- Quedan suficiencia técnica y alternativas verificadas, propagación a derivadas, RESTRICTED, políticas operativas de archivos, IA supervisada, RLS y validación integral del MVP.
- Procesos propios temporales detenidos y servicios habituales conservados. Sin commit/push/merge; HEAD 9cec6a075c918ca88bf02fdda6b8ad750c8cf4a3. Cambios previos y frontend preservados.


## 24. Tramo previo a IA — Iteraciones 28–32 verificadas (2026-10-27)

El usuario autorizó avanzar hasta antes de IA local y confirmó las tres políticas descritas en la guía integrada. Las cinco entregas se implementaron y verificaron. Release sin errores/advertencias; EF sin diferencias pendientes. Global inicial: 1017/1019 por motor; dos fixtures corregidos. Final: 42/42 por motor, incluidos 35 casos nuevos; negocio byte-idéntico a las suites globales. Unión por IDs: 1023 casos distintos aprobados por motor, sin afirmar suite global final de 1023/1023.

Base habitual openirp_dev local actualizada de 23 a 26 migraciones tras respaldo restaurado, ensayo de actualización y comparación exacta antes/después; conteos previos e historial conservados. HTTPS y diagnóstico sin borrado verificados. [Resultados, contratos e inventario](entregas/Entrega_PreIA_Iteraciones28_32.md).

La siguiente etapa funcional es IA local supervisada; no se inició. Persisten los pendientes productivos de §5. Sin commit/push/merge; HEAD 9cec6a075c918ca88bf02fdda6b8ad750c8cf4a3. Frontend y trabajo local anterior preservados. Procesos propios temporales detenidos; PostgreSQL/Ollama habituales conservados.


## 25. Iteración 33 — EXPLAIN_STEP local sin thinking, verificado (2026-10-27)

El usuario ratificó usar IA sin razonamiento. Se implementaron las tres rutas de contexto/explicación/historial, con contexto mínimo, un modelo permitido, think=false, /no_think, validación/rechazo de reasoning y revalidación final de permisos/contexto. Evaluación y auditoría atómicas, inmutabilidad EF/SQL, ninguna ejecución/decisión de negocio automática y originales sin persistir.

Final relacionado: 259/259 PostgreSQL 17 y 259/259 PostgreSQL 18.3, incluidos 55 casos nuevos; no suite global nueva. Prueba real sintética 1/1 con digest observado, última duración 2506 ms; no latencia garantizada. Release limpio y EF sin diferencias. Migración 27 aplicada solo a openirp_dev local tras respaldo restaurado y ensayo; todos los conteos y funciones anteriores conservados, cero evaluaciones/usuarios nuevos en base habitual.

[Contrato, activación, resultados e inventario](iteraciones/Iteracion33_Asistencia_Local_Explicacion_Pasos.md). IA deshabilitada por defecto; habilitar LocalAI__Enabled=true para probar localmente. Pendientes revisión humana definitiva, otros tipos/propuestas/borradores y política de originales cifrados. Sin commit/push/merge, sin cambios de frontend. HEAD 9cec6a075c918ca88bf02fdda6b8ad750c8cf4a3. Procesos propios temporales cerrados; servicios habituales preservados.


## 26. Publicación del avance de API y exclusión de frontend (2026-10-27)

El usuario autorizó commit y push de todo el avance, excluyendo frontend hasta nuevo aviso. Se prepara la rama feature/paso26-identidad-organizaciones con la API y pruebas de las iteraciones 18–33, Swagger, migraciones hasta LocalAssistanceAssessments, herramientas operativas, AGENTS.md, exclusiones y documentación. Las referencias anteriores a trabajo local/sin push describen el estado histórico de cada entrega.

Quedan fuera apps/web/, ci/Start-LocalWeb.ps1, OpenIRP_Documentacion/frontend/Frontend_Local.md y la sección de frontend del README. Se conservan localmente sin sobrescribir sus archivos; tampoco se incluyen secretos, almacenamiento privado, respaldos, resultados generados o grafos locales ignorados. Las menciones históricas al frontend en la bitácora no publican su implementación.

Validación de API reutilizada: código idéntico al snapshot verificado de Iteración 33; 259/259 casos relacionados en PostgreSQL 17 y 18.3 (55 nuevos incluidos), caso real sintético sin thinking aprobado, Release sin errores/advertencias. No hay una nueva ejecución global completa. El commit se realiza después de comprobar alcance del índice, secretos y espacios; el resultado del push debe verificarse contra la referencia remota, sin force ni merge.


## 27. Iteración 34 — Revisión humana de asistencia (2026-10-27)

[Guía de reanudación](iteraciones/Iteracion34_Revision_Humana_Asistencia.md). Implementada y verificada localmente. ACCEPTED/REJECTED única por evaluación válida, motivo obligatorio, autorización vigente de administrador local o analista asignado, precondiciones de revisión explícitas y auditoría atómica. Aceptar exige recomendación vigente; rechazar admite antiguas. El historial conserva la decisión sin conceder ejecución ni aprobación, y muestra si la aceptación sigue vigente. IA sin thinking intacta; revisar no llama al modelo y funciona con IA deshabilitada.

Respaldo openirp_dev de 27 migraciones restaurado y ensayo a 28 con conteos/funciones previas conservados. Aplicada posteriormente a openirp_dev local (127.0.0.1:5433, propietario openirp), tras matriz y hashes validados y comprobar que no cambió desde el respaldo. Resultado idéntico al ensayo: 28 migraciones, conteos y funciones anteriores conservados, ocho capacidades/tres categorías, nueva tabla vacía y sin usuarios/datos de negocio fabricados. Evidencias en artifacts/ai-review. Frontend e instrucciones locales preservados. El commit anterior 85ec1ad se publicó según solicitud expresa; no supone publicación automática de esta iteración.

Verificación de Iteración 34: Release final cero errores/advertencias; EF sin diferencias pendientes en ambos motores. Relacionadas 296/296 PG17 y PG18.6, más 2/2 adicionales por motor: 298 IDs distintos aprobados, incluidos 39 nuevos, sin nueva suite global completa. Los ensamblados de negocio permanecieron idénticos por hash al compilar los dos fixtures adicionales. Matriz [validation.json](../artifacts/ai-review/validation.json); conservación [dev-preserved.txt](../artifacts/ai-review/dev-preserved.txt). HTTPS health/OpenAPI/Swagger 200, rutas nuevas 401 anónimas, contratos requeridos; autenticación/CSRF en bases temporales. La guía registra la corrección del lanzador nativo PG18 y del namespace de un fixture adicional. No hubo cambios de negocio posteriores a las regresiones ni nueva inferencia real. MCP y Graphify AST/HTML actualizados sin IA externa. Sin commit/push/merge de esta iteración; temporales propios cerrados y servicios habituales conservados. Próximo: ADAPT_STEP y posteriores asistencias/propuestas supervisadas; cifrado/retención de originales, RLS/separación y evaluación empírica siguen pendientes.


## 28. Iteración 35 — ADAPT_STEP local supervisado (2026-10-29)

[Guía y pendientes](iteraciones/Iteracion35_Adaptacion_Local_Pasos.md). Adaptación de orientación según capacidades efectivas y desconocidos, con prompt propio y modelo qwen3:4b-instruct sin razonamiento. El esquema acotado no admite pasos/flags/DAG de reemplazo y la API no cambia esos datos; la corrección del texto requiere revisión humana. Historial y decisiones independientes por evaluación, aceptación vigente/rechazo histórico autorizado, revalidación tras inferir y auditoría atómica. No se ejecutan acciones ni se sustituyen aprobación/riesgo de cierre.

Release cero errores/advertencias, EF sin diferencias pendientes; **337/337 por motor**, incluidos **39 nuevos**, sin fallidas/omitidas y sin nueva suite global. Enfocadas 39/39 y real sintética 1/1 se solapan con la selección y no se suman. Real VALID sin thinking en **12963 ms**, medida puntual. [Matriz](../artifacts/adapt-step/validation.json). Runtime limitado guarda/revisa ambos tipos; pruebas incluyen aislamiento, revocaciones, contexto cambiante, JSON estructural/razonamiento rechazados, cancelación/slot común, rollback y downgrade protegido.

Respaldo completo de 28 migraciones restaurado y ensayado a 29, SHA256 D77466A0D984CBC59504A1312AEF8922E03186FC909785EAECCBB17B73EF6E85. Aplicación solo a openirp_dev local 127.0.0.1:5433, propietario openirp, tras verificar estado sin cambios desde respaldo, pruebas y hashes. **29 migraciones**, conteos e IDs previos conservados; ocho capacidades/tres categorías, cero adaptaciones y sin cuentas/negocio creados. Cambian únicamente constraint de tipos y dos guards de asistencia; todas las demás funciones conservadas y resultado igual al ensayo restaurado. [Conservación](../artifacts/adapt-step/dev-preserved.txt).

Windows reserva hoy 7113/7443 (IPv4/IPv6, error10013); se verificaron HTTPS/Swagger/OpenAPI y rutas anónimas en 7743. ci/Start-LocalApi.ps1 agrega HttpsUrl opcional validada, sin modificar frontend. Se verificaron parser/validador; los ensamblados .NET siguen idénticos a las regresiones. Artefactos en artifacts/adapt-step; inventario respecto del estado previo incluye Iteración34 preservada, sin atribuirla a esta entrega. MCP/Graphify AST/HTML actualizados sin IA externa. Temporales propios cerrados; servicios habituales conservados. Sin commit/push/merge; HEAD85ec1ad. Próximo: SUMMARIZE_INCIDENT/PROPOSE_PLAYBOOK y conversión PRIVATE supervisada, políticas de originales, RLS/separación y evaluación empírica.


## 29. Iteración 36 — SUMMARIZE_INCIDENT (2026-10-29)

[Contrato](iteraciones/Iteracion36_Resumen_Local_Incidentes.md). Resumen de estado estructurado y conteos, excluyendo textos libres, personas, activos y evidencias. Autorización exige administrador local o analista asignado al incidente completo, sin permisos implícitos por tarea/PLATFORM_ADMIN. Nuevas evaluaciones y revisiones append-only con contexto exacto, decisión única y auditoría atómica. No cambia estados/revisiones ni autoriza ejecución o cierre. Transporte local sin razonamiento compartido con EXPLAIN/ADAPT.

Implementada y verificada. Release final cero errores/advertencias, EF sin diferencias pendientes; **396/396 por motor** (PG17.11/PG18.6), incluidos **59 nuevos**, sin fallidas/omitidas ni nueva suite global. Enfocadas59/59 iniciales y real1/1 se solapan con selección, no se suman. Real VALID en **12796 ms** sin razonamiento, medida puntual. HTTPS/Swagger/OpenAPI y cinco operaciones nuevas verificadas en7743. Respaldo29 restaurado y ensayo30 con conteos/IDs/funciones anteriores conservados; aplicado después solo a openirp_dev local127.0.0.1:5433 propietarioopenirp tras matriz/hashes/ausencia de cambios desde respaldo. **30 migraciones**, ocho capacidades/tres categorías, dos tablas nuevas vacías y sin cuentas/negocio fabricados; resultado igual al ensayo. Artefactos en artifacts/incident-summary. Generación de pruebas dividida por límite Windows; fixtures corregidos antes de probar. Fuentes/ensamblados finales congelados tras ajuste del guard EF para no descartar cambios pendientes. Frontend, README y migraciones previas preservados; sin commit/push/merge. Matriz [validation.json](../artifacts/incident-summary/validation.json), conservación [dev-preserved.txt](../artifacts/incident-summary/dev-preserved.txt). MCP4566/14463 y Graphify AST3782/10963/277 actualizados sin IA externa. Servidores/API propios de prueba cerrados y servicios habituales conservados. Próximo: PROPOSE_PLAYBOOK y conversión supervisada a PRIVATE; retención/cifrado, RLS/separación, archivos productivos y validación empírica pendientes.


## 30. Iteración37A — contrato determinista de propuestas (2026-10-30)

[Alcance y pendientes](iteraciones/Iteracion37_Propuestas_Playbooks.md). PlaybookProposalCompiler admite solo anotaciones por código existente, conserva instrucciones originales y copia estructura/control desde la plantilla. Política estructural compartida con borradores manuales mediante PlaybookDraftValidator. No autoriza, llama al modelo, publica ni guarda propuestas. El texto sigue requiriendo criterio humano; generación e integración transaccional todavía pendientes.

Release con SDK10.0.403: cero errores y advertencias. Selección relacionada **95/95 en PostgreSQL18.6**, incluidos **51 casos nuevos** del compilador, sin fallidas ni omitidas. No es una ejecución global ni una prueba del transporte futuro. EF sin diferencias pendientes de modelo. Migraciones y bootstrap verificados únicamente en base temporal, cuyo servidor se detuvo después. No se repitió PG17 porque Docker estaba detenido. MCP4636 nodos/14652 relaciones; Graphify AST/HTML3840/11094/280 comunidades, sin IA externa.

No hubo nueva migración, endpoint, inferencia real, commit/push/merge ni cambio al frontend. Base habitual no abierta, sin afirmar comprobación nueva de sus conteos; el estado30migraciones corresponde a Iteración36. Evidencias artifacts/playbook-proposal-contract.


## 31. Iteración37B — contexto autorizado y transporte de propuestas (2026-10-30)

[Contrato y pendientes](iteraciones/Iteracion37_Propuestas_Playbooks.md). GET playbook-proposal-context en ámbito de organización/incidente, solo ORG_ADMIN local activo. Acepta fuente PUBLIC o PRIVATE propia publicada vigente, con categoría/capacidades activas y sin retirada de seguridad efectiva. Instantánea RepeatableRead y huella proposal-v1 vinculada a revisiones/risk-v1/hashes. La entrada no envía IDs/personas/narrativas/evidencias ni títulos/objetivos/instrucciones generales; sí instrucciones originales de pasos. Requisitos no prueban disponibilidad. Transporte local qwen3:4b-instruct sin thinking, slot común y Parse estricto compartido con Compile.

Release final con SDK10.0.403: cero errores y advertencias. Selección relacionada **292/292 PostgreSQL17 y 292/292 PostgreSQL18.6**, con **54 casos nuevos** incluidos por motor, sin fallidas/omitidas. No es una nueva suite global. Los mismos nombres de casos se aprobaron en ambos motores. EF sin diferencias pendientes en ambos. Prueba real sintética **1/1**, VALID con qwen3:4b-instruct sin razonamiento en **14706ms**, medición puntual sin garantía de latencia; es un caso ya incluido con transporte simulado en la selección y no se suma como caso distinto. MCP4739 nodos/15129 relaciones y Graphify AST/HTML3929/11358/283 comunidades actualizados sin IA externa.

No se habilitó POST, persistencia PENDING, decisión o conversión: continúan como siguiente desarrollo. Sin nueva migración ni apertura/cambios en base habitual; frontend y avance anterior preservados, sin commit/push/merge. Bases/servidores propios temporales cerrados; servicios habituales conservados. Evidencias artifacts/playbook-proposal-transport y hashes de fuentes/ensamblados/TRX.


## 32. Iteración37C — generación HTTP e historial de propuestas (2026-10-30)

[Guía y pendientes](iteraciones/Iteracion37_Propuestas_Playbooks.md). Generación ORG_ADMIN local con contexto/precondiciones y CSRF, modelo local no-thinking fuera de transacciones, validación de notas/plantilla y revalidación después de inferir bajo gate común. Evaluación y auditoría atómicas; VALID/PENDING sin autorizar ejecución/publicación, errores y STALE sin notas; revocación deniega guardar. Historial/detalle con vigencia por lote. Nueva tabla26columnas, FK/índices/checks, inmutabilidad EF/SQL, actor/ámbito/fuente exactos y auditoría diferida. Snapshot completo de plantilla separado del Input mínimo; no se guarda respuesta original del proveedor. Decisión/conversión aún pendientes.

Release final: **0 errores y advertencias**, SDK10.0.403; EF sin diferencias pendientes en los dos motores. Regresión relacionada inicial: **456/457 PostgreSQL17.11 y 456/457 PostgreSQL18.6**, con un único fallo por motor en el fixture antiguo de TRUNCATE, cuya lista omitía la nueva tabla referenciada. Tras corregir solo ese fixture: **6/6 por motor**; ensamblados de negocio idénticos por hash. Unión de casos/parametrizaciones TRX: **457 casos distintos aprobados por motor**, incluidos **40 nuevos**, sin una nueva ejecución final única de457/457 ni una suite global completa. La primera prueba enfocada fue25/38: los13 fallos de lectura provenían del alias is_current y se corrigieron antes de la regresión. No se ocultan ni suman ejecuciones solapadas.

Prueba sintética integrada real **1/1**, VALID con qwen3:4b-instruct sin razonamiento aceptado en **13148ms** de inferencia, medición puntual sin garantía de latencia. El caso se solapa con la selección y no se suma a457. Digest observado 0edcdef34593eac1aa2be9c7d06c432dcf81945adca5eca2f27662c18f168ba0, sin atestación. HTTPS7743 real: health/OpenAPI/Swagger200, cuatro operaciones401 anónimas, campos de precondición obligatorios y payloads internos excluidos del esquema público; autenticación/CSRF comprobados además en base temporal. No es una prueba de todos los endpoints.

Respaldo completo de openirp_dev de30 migraciones restaurado y ensayado a31; SHA256 **6A76217B67F1F59142F4C6174AD355EEBB79628EA6AC81B014AA9044E77FA1B9**. Aplicación posterior solo al contenedor local openirp-postgres, openirp_dev propietarioopenirp, 127.0.0.1:5433, tras validar pruebas/hashes/HEAD/rama y ausencia de cambios desde el respaldo. **31 migraciones**, conteos e IDs anteriores y todas sus funciones conservados; resultado idéntico al ensayo. Ocho capacidades/tres categorías; historial nuevo vacío y sin usuarios/negocio fabricados en la base habitual. Las pruebas y datos sintéticos estuvieron aislados. MCP4893 nodos/15684 relaciones y Graphify AST/HTML4041/11716/298 comunidades actualizados sin IA externa.

Matriz artifacts/playbook-proposal-persistence/validation.json y conservación dev-preserved.txt. Frontend y trabajo anterior preservados; sin commit/push/merge, HEAD85ec1ad. Servidores/API temporales propios cerrados y servicios habituales conservados.


Al cierre se detectó y el usuario confirmó la eliminación de apps/api/OpenIRP.Application/Class1.cs, una clase vacía de plantilla sin referencias. Se preservó esa decisión. La compilación posterior del árbol actual pasó con cero errores/advertencias; no se repitieron pruebas funcionales por retirar ese tipo vacío. Los457 casos y la prueba real corresponden a los ensamblados previos a esa eliminación. Se mantienen sus hashes históricos y se registra por separado el árbol/ensamblados actuales en working-tree-source.json y working-tree-assemblies.json, con concurrent-changes.json. Grafos finales tras la eliminación: MCP4892/15683; Graphify AST/HTML4041/11717/285.


## 33. Iteración37D — rechazo definitivo de propuestas (2026-10-30)

[Contrato y siguiente conversión](iteraciones/Iteracion37_Propuestas_Playbooks.md). POST reject exige ORG_ADMIN local activo y revisión/risk-v1 actuales; Cookie/CSRF/no-store y JSON sin campos desconocidos. Solo evaluaciones VALID no decididas, con rechazo histórico autorizado y vigencia observada. Una decisión REJECTED por evaluación, historial append-only y auditoría atómica; errores de sink revierten y permiten nuevo intento. DTO incluye Decision/DecisionContext y estado REJECTED sin autorización de ejecución/publicación; IsCurrent sigue indicando contexto. Sin cambios al incidente/plantilla ni inferencia. Nueva tabla12columnas, dos FK, cuatro índices, tres triggers y un checker nuevo; protector anterior reutilizado, funciones previas conservadas.

Release: **0 errores y advertencias**, SDK10.0.403; EF sin diferencias pendientes. Selección relacionada final **143/143 PostgreSQL17 y 143/143 PostgreSQL18.6**, sin fallidas/omitidas, incluidos **34 nuevos** casos de rechazo. No es una nueva suite global. Cubre decisión única secuencial/concurrente, contexto obsoleto, rechazo histórico, cuentas/membresías/roles/organización actuales, aislamiento, inmutabilidad EF/SQL, auditoría y rollback/reintento, SQL limitado, downgrade protegido y HTTP/CSRF/JSON estricto. Se actualizaron los fixtures de TRUNCATE para incluir la nueva dependencia antes de ejecutar la selección. No cambió código después de la verificación.

Respaldo completo de31 migraciones restaurado y ensayo a32, SHA256 **CDB9A3B9FA7ED1F6422197C690B92A46EF9800569FBD75F56E0A4041BFF37C92**. Aplicación posterior solo a openirp_dev local propietarioopenirp en127.0.0.1:5433, tras verificar pruebas/hashes/rama/HEAD y ausencia de cambios desde el respaldo. **32 migraciones**, conteos e IDs previos y todas las funciones anteriores conservados; resultado idéntico al ensayo. Ocho capacidades/tres categorías, tabla nueva vacía y sin usuarios/negocio fabricados habituales. HTTPS7743 real: health/OpenAPI/Swagger200, cinco operaciones de propuestas401 anónimas y schemas de rechazo/decisión presentes. Autenticación/CSRF y respuestas de negocio en bases temporales. No hubo nueva inferencia real; el rechazo no la utiliza. MCP4968 nodos/16081 relaciones y Graphify AST/HTML4099/11940/288 comunidades actualizados sin IA externa.

Evidencias artifacts/playbook-proposal-rejection. Frontend, trabajo previo y eliminación confirmada deClass1.cs preservados; sin commit/push/merge, HEAD85ec1ad. Temporales propios cerrados y servicios habituales conservados. Sigue conversión PRIVATE, procedencia/avisos heredados y validación integral; RLS/separación y pendientes operativos de producción permanecen.


## 34. Iteraciones38–40 — cierre funcional de la API (2026-10-30)

Compilación Release con .NET10.0.403: **0 errores y advertencias**. Selección enfocada corregida **32/32** PG17; posteriormente **suite global completa 1426/1426 en PostgreSQL17.11 y 1426/1426 en PostgreSQL18.6**, sin fallidas ni omitidas, mismos IDs únicos de casos/parametrizaciones y los32 nuevos incluidos. Los32 enfocados se solapan y no se suman al total. EF sin diferencias pendientes en ambos motores. Sin cambios de fuentes C# ni ensamblados después de compilar y ejecutar; el único cambio posterior al manifiesto inicial fue el diagnóstico PowerShell, registrado aparte y comprobado por parser/ejecución local.

Cobertura nueva: contenido/espacios/procedencia exactos, UUID nuevos, fuente PUBLIC/PRIVATE propia, permisos y precondiciones, cambios de contexto/fuente/seguridad/evidencia, carreras conversión/conversión y conversión/rechazo, rollback de ambas auditorías y reintento, escrituras SQL fraudulentas, rol SQL limitado, HTTP/CSRF/contrato estricto y downgrade protegido. El borrador no inicia ejecución sin publicar; tras publicación ordinaria hereda la retirada del origen y bloquea el inicio.

Respaldo SHA256 **C5409A20EA19E277E9F5855CF82A3B2AB668790A77906CC565CD740BCF94CE9F**, restaurado y ensayado de32 a33 migraciones antes de aplicar. Destino habitual exclusivo openirp_dev, propietarioopenirp, contenedor localopenirp-postgres en127.0.0.1:5433. Aplicación condicionada a hashes/pruebas/HEAD/rama y ausencia de cambios desde el respaldo. Conteos e IDs previos conservados; solo cambia la función de validación de decisiones prevista y se agrega el compilador SQL. Resultado idéntico al ensayo restaurado, ocho capacidades/tres categorías, sin usuarios ni negocio fabricados.

HTTPS7743: health/OpenAPI/Swagger200, seis operaciones de propuestas401 anónimas, contrato de conversión y resultados presentes. Autenticación/CSRF y comportamiento de negocio comprobados en bases temporales. Diagnóstico de solo lectura confirma33 migraciones y modelo local aprobado disponible, sin inferencia. No se almacenaron respuestas originales ni hubo descarga/fallback/purga. El diagnóstico no certifica producción.

[Matriz y hashes](../artifacts/playbook-proposal-conversion/validation.json), [conservación local](../artifacts/playbook-proposal-conversion/dev-preserved.txt), [inventario de archivos](../artifacts/playbook-proposal-conversion/edited-files.json).

[Alcance aceptado y etapa productiva separada](entregas/Cierre_API_Iteraciones38_40.md). Diagnóstico y runbook reproducibles,32 casos de conversión incluidos en la regresión global. La cuenta local privilegiada se informa; no se certifican RLS/antimalware/retención/pertinencia empírica. Sin nuevas inferencias en conversión, sin originales persistidos, sin purga ni fallback. No se modificó frontend/README ni se repusoClass1.cs; sin commit/push/merge.


## 35. Frontend — entrega3A de Incidentes (2026-10-30)

[Guía consolidada y siguiente desarrollo](frontend/Frontend_Local.md#entrega-3a--incidentes-registro-detalle-e-historial). Listado/registro/detalle/historial con paleta azul, aislamiento de respuestas y escritura sin reintentos, incertidumbre explícita y permisos de servidor; gateway de alcance preciso y upstream HTTPS local configurable. Sintaxis y26/26 frontend, captura y revisión1280×900/390×844 con API/PostgreSQL17 real desechable; Viewer403 y registro/historial reales. Dos incidentes/eventos temporales, snapshot habitual idéntico33 migraciones y procesos propios detenidos.

Ajuste de integración Program.cs: expirar cookie Application inválida antes del mismo401, sin ejecutar endpoints ni relajar permisos; acceso explícito posterior recuperable. Release0/0 y6/6 casos por motor PG17/18, incluidos3 nuevos; EF consistente, sin nueva suite global ni migración. Los1426 globales previos son históricos del ensamblado anterior. Código de negocio/SQL/migraciones previos preservados y Class1.cs sigue eliminado. Evidencias/hashes/inventario en artifacts/frontend-iteration3; sin commit/push/merge. Próximo3B: edición y asignación con revisión, motivo y manejo409; no desarrollar todos los módulos de una vez.


## 36. Frontend — entrega3B de edición y responsables (2026-10-31)

[Contrato, resultados y próximos pasos](frontend/Frontend_Local.md). Edición/asignación con motivo/revisión, candidato activo de la misma organización y retirada explícita. Se conserva el borrador ante409, se compara otra revisión sin escribir y se exige reinicio explícito. Limpieza de campos/opciones/instantáneas al perder ámbito o permisos y rechazo de respuestas tardías; UTF-8 con límite de PUT49152 bytes en gateway. Dos GET mínimos para contexto/candidatos, solo escritores locales, sin ampliar administración/globales; reglas de escritura y esquema intactos.

Frontend39/39; Release0/0 y relacionadas91/91 PG17/18, incluidos15 nuevos y EF consistente. Primera selección88/91 por motor, solo fixtures de fecha persistida y transición inválida; corregidos y repetidos91/91 con negocio idéntico por hash. Sin nueva suite global. Navegador real con datos desechables: conflicto1/2 preservado, guardado3, asignación4 y retirada5; Viewer denegado. Dos incidentes/seis eventos temporales, snapshot habitual idéntico33 migraciones, limpieza propia y servicios habituales conservados. Una única captura necesaria en artifacts/frontend-iteration3b/evidencias. Regla futura en AGENTS.md. Matriz/hashes/inventario en artifacts/frontend-iteration3b. Sin commit/push/merge; Class1.cs sigue eliminado y trabajo anterior preservado. Próximo4A, sin desarrollar todos los módulos a la vez.


## 37. Frontend4A · Activos afectados e inicio de evaluación (2026-10-31)

Completada consulta paginada, registro de observación con criticidad null explícita, asociación de inventario activo, vínculo que conserva observación y transición inicial REGISTERED→UNDER_EVALUATION. Motivo/revisión/CSRF, permisos de servidor, conflictos e incertidumbre sin replay, aislamiento y limpieza de campos/opciones. No código API ni migración nueva. [Contrato, límites y verificación](frontend/Frontend_Local.md#entrega-4a--activos-afectados-e-inicio-de-evaluación-2026-10-31).

52/52 frontend, Release0/0 y53 casos únicos por motor PG17/18 en selecciones32+21 sin fallidas/omitidas; EF consistente, sin regresión global nueva. Browser real con datos desechables registra revisiones3/4/5/6 tras conflicto1→2; Viewer denegado y observación desconocida conservada. Snapshot de la base habitual idéntico antes/después, sin escrituras/migraciones/semillas; los servicios habituales quedan activos y solo los propios de QA fueron retirados. Una captura móvil necesaria en artifacts/frontend-iteration4a/evidencias, resto comprobado por DOM/contratos. Evidencias en artifacts/frontend-iteration4a/validation.json.

Sin commit/push/merge. Próximo4B: capacidades de respuesta; después CIA/contexto/criticidad/severidad y cierre, manteniendo política de IA local sin razonamiento.


## 38. Frontend4B · Capacidades de respuesta (2026-10-31)

Consulta paginada, disponibilidad efectiva/origen/vigencia, perfil organizacional y evaluación/limitaciones específicas. Unknown explícito frente a heredar/null, restablecimiento auditable sin borrar identidad, catálogo inactivo solo herencia. Revisión de incidente/perfil/catálogo congeladas; conflicto409 por cambio de perfil incluso con incidente sin cambios, comparación sin adoptar contexto y sin replay. Revisión humana obligatoria como criterio de uso; no se certifica equivalencia/suficiencia. API existente sin cambios/migraciones.

65/65 frontend, Release0/0 y44/44 relacionados por motor PG17/18,29 de capacidades y15 de contexto. EF consistente; no nueva regresión global. Browser real desechable: perfil1→2 con incidente1, conflicto conservado, Unknown en2 y herencia en3 con limitaciones/assessmentId intactos; Viewer denegado. Snapshot habitual idéntico, servidores ajenos preservados y QA propio retirado. Una captura necesaria archivada; pruebas y fuentes en artifacts/frontend-iteration4b/validation.json. [Contrato y siguiente paso](frontend/Frontend_Local.md).

Sin commit/push/merge. Siguiente4C impacto CIA, luego contexto/criticidad/severidad/cierre. Registro administrativo de organizaciones sigue planificado con PLATFORM_ADMIN y primer ORG_ADMIN, sin registro público. Reiniciar gateway preexistente y recargar para cargar módulos/rutas nuevos; no se intervino el proceso del usuario.


## 39. Frontend4C · Evaluación de impacto CIA (2026-10-31)

Consulta y evaluación de confidencialidad/integridad/disponibilidad, null desconocido distinto de None sin impacto, parciales y retorno a desconocido. Motivo/revisión/CSRF, comparación sin adoptar versión y replay bloqueado ante incertidumbre. Historial muestra cada snapshot CIA sin reescribir anteriores. CIA completa no completa contexto/criticidad/severidad; API existente conserva autoridad y no se modificó su código ni migraciones.

79/79 frontend, Release0/0 y40/40 relacionados por motor PG17/18 (25 CIA y15 contexto), EF consistente; sin global nueva. Browser real con conflicto1→2, parcial3, completa4 y desconocida5, historial inalterado/severidad null, Viewer denegado y campos privados limpios por organización. Snapshot habitual idéntico, solo QA propio retirado, una captura móvil necesaria archivada. [Guía y evidencias](frontend/Frontend_Local.md), artifacts/frontend-iteration4c/validation.json.

Sin commit/push/merge. Próximo4D contexto operativo; luego criticidad/severidad/cierre. Reiniciar gateway preexistente desde su terminal y recargar para cargar módulos/ruta nuevos; procesos ajenos conservados.


## 40. Frontend4D · Contexto operativo (2026-10-31)

Consulta/evaluación de alcance e impacto operativo, con null desconocido separado de None y enums por campo. Parcial/completo/retorno a desconocido con motivo/revisión/CSRF. Historial conserva ambos valores originales. Conflicto/comparación sin rebase ni replay, resultados inciertos bloqueados, aislamiento y permisos de servidor. API existente sin cambios ni migraciones.

91/91 frontend, Release0/0 y50/50 relacionados por motor PG17/18 (35 contexto y15 contexto de edición), EF consistente, sin global nueva. Browser real: conflicto1→2, parcial3, completo4 y desconocido5; snapshots intactos/severidad null, Viewer denegado y campos limpiados al cambiar organización. Snapshot habitual idéntico y solo QA propio retirado. Evidencia visual legible en contexto-operativo-valores-mobile.jpg; dos intentos fullPage recortados conservados y documentados. [Guía y evidencias](frontend/Frontend_Local.md), artifacts/frontend-iteration4d/validation.json.

Sin commit/push/merge. Próximo4E criticidad, luego severidad/cierre. Reiniciar gateway desde su terminal y recargar para nuevas rutas/módulos; servidores ajenos conservados.


## 41. Frontend4E · Evaluación de criticidad (2026-10-31)

Consulta y evaluación vigente, High/Medium/Low/NotApplicable o null, distinguiendo desconocida registrada de sin evaluación vigente. Motivo y justificación separados; servidor revalida máximos reportados/decisión anterior aunque haya reset. Activos originales conservados e invalidación por registrar/asociar/vincular activos. Historial muestra nivel, fuentes y justificación; revisión fija, conflictos/comparación sin replay, aislamiento y permisos de servidor. API existente sin cambios/migraciones.

104/104 frontend, Release0/0 y58/58 relacionados por motor PG17/18, EF consistente, sin global nueva. Fixture inicial103/104 corregido y repetido completo. Browser confirma conflicto2→3, High4/desconocida5, reducción400 y Low6 justificada, invalidación7/High8 y descarte directo tras segundo conflicto8→9. Recibos HTTP prueban historia/originales intactos y severidad null; Viewer denegado y campos privados limpios. Snapshot habitual idéntico, solo QA propio retirado, una captura móvil archivada. [Guía y evidencias](frontend/Frontend_Local.md), artifacts/frontend-iteration4e/validation.json.

Sin commit/push/merge. Próximo4F severidad, después ciclo de vida/cierre. Reiniciar gateway y recargar para nuevas rutas/módulos; servidores del usuario conservados.


## 42. Frontend4F · Severidad y máximo histórico (2026-10-31)

Consulta de Sin evaluar/Pendiente/Clasificada, nivel actual, máximo histórico, regla/revisión y seis entradas; reevaluación explícita con motivo y revisión. La API calcula la matriz v1 sin nivel manual ni atribución retroactiva a eventos antiguos. Historial conserva las entradas originales; máximo no decreciente, conflictos/comparación sin replay y limpieza por organización/sesión. API existente sin cambios ni migraciones.

116/116 frontend, Release0/0 y70/70 relacionados por motor PG17/18, mismos IDs y EF consistente; sin global nueva. Browser/HTTP desechables: Critical4, conflicto4→5 y cálculo6; Low7 y Pending8/9 conservan máximoCritical. Historia/entradas intactas, edición5 sin cálculo inventado, Viewer denegado403 y lectura cruzada404. Snapshot habitual idéntico, solo QA propio retirado y una captura móvil archivada. [Guía y evidencias](frontend/Frontend_Local.md), artifacts/frontend-iteration4f/validation.json.

Sin commit/push/merge. Próximo4G ciclo de vida y preparación de cierre, después riesgo/cierre por subfases. Arrancar o reiniciar gateway y recargar para módulos/ruta nuevos; procesos ajenos preservados. Administración de organizaciones sigue planificada y conserva aprovisionamiento controlado, sin registro público.


## 43. Frontend4G · Ciclo de vida y preparación de cierre (2026-11-02)

Transiciones previas al cierre, resolución con motivo, retroceso, descarte y reapertura terminal a evaluación. Diagnóstico vinculado a identidad/revisión: bloqueos, riesgo, solicitud, aprobación administrativa por máximo histórico y conteos informativos sin certificar archivos o suficiencia técnica. Formulario con revisión fija, conflicto/comparación sin replay, aislamiento y permisos revalidados. Historial conserva origen/destino y resolución original. API existente sin cambios/migraciones.

129/129 frontend, Release0/0 y88/88 relacionados por motor PG17/18, mismos IDs y EF consistente; sin global nueva. Browser/HTTP desechables: evaluación5, conflicto5→6, respuesta7, resolución8, retroceso9/evaluación10, descarte11/reapertura12. Resolución histórica intacta, actualnull, máximoCritical y cálculo original4; Viewer200/403 y cruce404. Snapshot habitual idéntico y solo QA propio retirado; una captura de escritorio archivada. [Guía y evidencias](frontend/Frontend_Local.md), artifacts/frontend-iteration4g/validation.json.

Sin commit/push/merge. Próximo4H evaluación/aceptación de riesgo residual ORG_ADMIN, después decisiones de cierre con contexto vigente. Arrancar o reiniciar gateway y recargar para módulos/ruta nuevos. Administración de organizaciones sigue planificada con primer ORG_ADMIN transaccional, sin registro público.


## 44. Frontend4H · Evaluación y aceptación de riesgo residual (2026-11-02)

Evaluación administrativa explícita con aceptación/rechazo, narrativa/motivo, declaración de evaluación propia y justificación separada. Snapshot de revisión/contexto congelado, conflictos/comparación sin rebase/replay, historial paginado inmutable y estado vigente/histórico del servidor. Solo ORG_ADMIN local activo escribe; API existente sin cambios/migraciones. Aceptar riesgo no cierra ni sustituye aprobación adicional de severidad alta/crítica.

144/144 frontend, Release0/0 y79/79 relacionados por motor PG17/18, mismos IDs y EF consistente; sin global nueva. Browser/HTTP desechables: conflicto8→9, rechazo10 y aceptación11 propios, cambio de contexto12/13 invalida11 conservando historia; aceptación independiente14, selfReview=false/justificaciónnull. Sigue resuelto con máximoCritical y cálculo original4. Viewer y global sin membresía403, cruce404. Snapshot habitual idéntico, QA propio retirado y una captura archivada. [Guía y evidencias](frontend/Frontend_Local.md), artifacts/frontend-iteration4h/validation.json.

Sin commit/push/merge. Próximo4I cierre directo y solicitud/decisión administrativa con contexto y aceptación vigentes. Reiniciar gateway y recargar para módulos/ruta nuevos. Administración de organizaciones continúa planificada con primer ORG_ADMIN transaccional y sin registro público.


## 45. Frontend4I · Implementación local pendiente de aceptación (2026-11-04)

Implementados cierre directo, solicitud y decisión administrativa, declaración/justificación de autoaprobación, snapshots y concurrencia.160/160 frontend, Release0/0 y128/128 relacionados por motor PG17/18; EF consistente, sin global nueva. Computer Use detuvo la verificación visual al no poder validar con confianza la URL de Chrome. La entrega no se marca completa: faltan aceptación en navegador y recibos integrados del frontend. Servicios de QA propios cerrados y estado habitual comprobado por el harness. [Estado detallado y reanudación](frontend/Frontend4I_Estado_Local.md). Sin commit/push/merge.


## 46. Frontend4I · Aceptación integral completada (2026-11-06)

Resuelta la aceptación pendiente de§45. Cierre directo, solicitud, rechazo, aprobación independiente y autoaprobación explícita con justificación; riesgo/revisión/contexto/solicitud congelados, historial original y aislamiento. Ajustada la vista terminal para conservar el resultado sin listar requisitos de otro cierre. API existente sin cambios/migraciones.

160/160 frontend tras el ajuste, Release0/0 y128/128 relacionados por motor PG17/18, mismos IDs y EF consistente; sin global nueva. Browser: Low9→cerrado10; conflictoCritical9→10, riesgo11/solicitud12/rechazo13, nueva solicitud14/autoaprobación15. Otra sesión HTTP reabre16/resuelve18, riesgo19/solicitud20; aprobación independiente en navegador cierra21. Recibos prueban identidades/historia/riesgos intactos, bypass409/404/400 y Viewer/global403. Snapshot habitual idéntico, solo QA propio retirado y una captura final archivada. [Guía y evidencias](frontend/Frontend_Local.md), artifacts/frontend-iteration4i-acceptance-20261106/validation.json.

Sin commit/push/merge. Próximo5A catálogo/consulta de playbooks, después autoría/ejecución/evidencias/IA supervisada y administración según contratos. Reiniciar gateway y recargar para la vista terminal corregida. Se conserva el registro histórico del bloqueo en [Frontend4I_Estado_Local.md](frontend/Frontend4I_Estado_Local.md).


## 47. Frontend5A · Catálogo publicado completado (2026-11-06)

Módulo Playbooks: catálogos privado/público publicados, paginación y versión vigente con pasos, dependencias y requisitos. Lectura con permisos existentes, sin exponer administración global. Sesión/organización/generación aisladas, HTML inerte y menú móvil sin desbordamiento. API y esquema sin cambios.

176/176 frontend, Release0/0 y133/133 relacionados en PG17 y133/133 en PG18, mismos IDs y EF consistente. Navegador valida privado/Viewer/público y retiro al actualizar; recibos401/403/404 y snapshot habitual idéntico. Solo QA propio retirado, una captura archivada y grafo AST/HTML actualizado. [Guía y evidencias](frontend/Frontend_Local.md), artifacts/frontend-iteration5a/validation.json.

Sigue5B: autoría de borradores privados para ORG_ADMIN, revisión optimista y validación del grafo. Después revisión/publicación/clonación, ejecución/evidencias/IA supervisada y administración. Sin registro público, sin cambios de IA local sin razonamiento ni commit/push/merge. Frontend aún en desarrollo.


## 48. Frontend 5B · Borradores privados (2026-11-08)

ORG_ADMIN puede crear y editar borradores privados con pasos, dependencias y requisitos de capacidad. La edición exige motivo y revisión vigente. El editor conserva los campos ante conflictos y permite descartar y recargar explícitamente.

Pasaron 182 pruebas de frontend y la compilación Release. PostgreSQL 17 temporal y el navegador verificaron creación, edición, concurrencia, recarga y permisos de Viewer. [Guía y evidencias](frontend/Frontend_Local.md).

Sigue 5C, revisión y publicación de playbooks privados.


## 49. Frontend 5C · Revisión y publicación privada (2026-11-08)

ORG_ADMIN puede enviar una versión guardada a revisión, devolverla a borrador o publicarla como vigente. La autoaprobación exige declaración y justificación. El historial vincula cada decisión con la solicitud y la versión revisadas.

Pasaron 187 pruebas frontend y la compilación Release. El navegador y PostgreSQL 17 desechable verificaron rechazo, nueva solicitud, aprobación independiente y autoaprobación. Los recibos HTTP confirmaron el bloqueo de decisiones obsoletas y de acceso Viewer al flujo administrativo. [Guía y evidencias](frontend/Frontend_Local.md).

Sigue 5D, versionado y retiro de playbooks privados.


## 50. Frontend 5D · Versionado y retiro privado (2026-11-08)

ORG_ADMIN puede consultar versiones, crear borradores sucesores y retirar publicaciones. El retiro histórico conserva la vigente. El retiro de la vigente archiva su contenido y quita el playbook del catálogo.

Pasaron 190 pruebas del frontend y la compilación Release. Navegador y PostgreSQL 17 desechable verificaron creación, publicación, ambos retiros, historial y permisos de Viewer. [Guía y evidencias](frontend/Frontend_Local.md).

Sigue 5E, clonación de playbooks.


## 51. Frontend 5E · Clonación y cierre del punto 5 (2026-11-08)

ORG_ADMIN puede clonar una versión vigente pública o privada de su organización hacia un borrador privado, editar la copia y consultar su procedencia.

Pasaron 193 pruebas del frontend y la compilación Release. Navegador y PostgreSQL 17 desechable verificaron ambos orígenes. HTTPS confirmó el rechazo de una revisión obsoleta, de Viewer y de un origen privado de otra organización. [Guía y evidencias](frontend/Frontend_Local.md).

Quedan completadas las entregas 5A a 5E. El siguiente bloque es la ejecución guiada desde incidentes.


## 52. Frontend 6A · Inicio y consulta de ejecuciones (2026-11-08)

Desde el incidente se puede consultar una ejecución o iniciar una con un playbook vigente de su categoría. El inicio queda ligado a la versión revisada y registra tareas pendientes con sus dependencias.

Pasaron 196 pruebas del frontend y la compilación Release. Navegador y PostgreSQL 17 desechable confirmaron inicio, historial y consulta. HTTPS confirmó origen público, permisos de Viewer y rechazo por ejecución activa o revisión obsoleta. [Guía y evidencias](frontend/Frontend_Local.md).

Sigue 6B, asignación y avance de tareas.


## 53. Frontend 6B · Asignación y avance de tareas (2026-11-08)

La ejecución permite asignar tareas a miembros activos con escritura. La persona asignada registra cambios de estado con motivo y revisiones verificadas.

Pasaron 198 pruebas del frontend y la compilación Release. Navegador y PostgreSQL 17 desechable confirmaron asignación, avance, bloqueo, finalización e historial. HTTPS confirmó las restricciones de Viewer, responsable, revisión y aprobación. [Guía y evidencias](frontend/Frontend_Local.md).

Sigue 6C, solicitud y decisión de aprobaciones de tareas.

## 54. Frontend 6C a 6E · Cierre del punto 6 (2026-11-08)

La ejecución guiada incorpora aprobaciones de tarea, omisiones, excepciones de dependencia revocables, finalización y cancelación, decisiones de seguridad e historial. Estas acciones siguen sujetas a los permisos y revisiones de la API.

Pasaron 201 pruebas del frontend y la compilación Release. En navegador se verificaron aprobación y rechazo, omisión, excepción y su revocación, cancelación ordinaria, continuidad y cancelación por seguridad. HTTPS confirmó la finalización con todas las tareas resueltas, consulta de historial por Viewer, escritura denegada a Viewer (403) y rechazo de tareas pendientes o revisiones obsoletas (409). Se usó PostgreSQL 17 desechable. [Guía y evidencias](frontend/Frontend_Local.md#entregas-6c-a-6e--controles-y-término-de-la-ejecución-2026-11-08).

Sigue el bloque de evidencias y revisión operativa.

## 55. Frontend 7 · Evidencias y revisión operativa (2026-11-08)

Se completó la gestión de evidencias de incidentes y tareas, incluida la selección en el formulario de finalización. Se incorporaron el diagnóstico de respaldo y las decisiones de revisión operativa de ORG_ADMIN con su historial. El retiro conserva el archivo en almacenamiento privado y bloquea la descarga. Se corrigió el 503 de inicialización de permisos de archivo en Windows.

Pasaron 203 pruebas del frontend y la compilación Release de la API. En navegador se comprobó el registro de texto y referencias HTTPS, la carga de un TXT, la selección de evidencia al completar una tarea, la aceptación del respaldo, el rechazo de una alternativa y el cambio a histórico al retirar la evidencia. Por HTTPS se comprobaron la carga y descarga del TXT, su verificación, los permisos, el rechazo de una revisión obsoleta y el bloqueo de descarga tras el retiro. PostgreSQL 17 y el almacenamiento de prueba fueron desechables. [Guía y evidencias](frontend/Frontend_Local.md).

Sigue la IA local supervisada.

## 56. Frontend 8 · IA local supervisada (2026-11-08)

Se incorporaron explicación y adaptación de tareas, resúmenes de incidentes y propuestas sobre playbooks publicados. La revisión humana queda en el historial. La conversión explícita de una propuesta vigente crea un borrador privado.

Pasaron 206 pruebas del frontend y la compilación Release. Se probaron las cuatro operaciones con qwen3:4b-instruct sin razonamiento, datos sintéticos y PostgreSQL desechable. En navegador se registró el rechazo de un resumen que añadió una afirmación sin respaldo y se convirtió una propuesta en un borrador privado. HTTPS comprobó las decisiones de tarea, el borrador privado, el rechazo de una revisión obsoleta y la denegación a Viewer. [Guía y evidencias](frontend/Frontend_Local.md).

Sigue administración de organizaciones y membresías.

## 57. Frontend 9 · Administración de organizaciones y membresías (2026-11-08)

Se incorporó el alta transaccional de organizaciones con su primer ORG_ADMIN desde el frontend. La administración local permite listar, incorporar y editar membresías por organización, con verificación de permisos y revisión del registro.

Pasaron 206 pruebas del frontend, siete pruebas de integración de identidad y la compilación Release. El navegador comprobó el alta, el cambio de rol, el bloqueo del último administrador y el aislamiento al cambiar a una organización donde la cuenta es Viewer. HTTPS confirmó que la cuenta inicial puede entrar, que la membresía puede incorporarse y editarse, y que la API rechaza solicitudes sin CSRF, precondiciones ausentes, revisiones obsoletas y accesos fuera de alcance. Se usó PostgreSQL 17 desechable. [Guía y evidencias](frontend/Frontend_Local.md).

Sigue la validación integral del frontend del MVP.

## 58. Catálogo público inicial de playbooks libres (2026-11-20)

Se añadieron tres playbooks públicos en español para PHISHING, ACCOUNT_COMPROMISE y RANSOMWARE. Son adaptaciones resumidas de IRM 16, 22 y 17 de CERT Société Générale y CERT aDvens bajo CC BY 3.0. La atribución, fuentes, licencia, cambios y ausencia de garantías se conservan en cada guía. Cada una incluye seis tareas, cinco dependencias, evidencia obligatoria, aprobaciones de acciones sensibles y requisitos de capacidades.

La instalación es un comando local explícito con PLATFORM_ADMIN activo y justificación de aprobación propia, reutilizando creación, revisión y publicación auditadas. No crea usuarios ni aplica migraciones. Un bloqueo de sesión impide importaciones simultáneas; las versiones originales identifican las entradas ya instaladas para conservar ediciones y retiros. Cada transición es transaccional; un fallo intermedio conserva borradores/revisiones para resolución administrativa, sin publicación automática en el reintento.

Compilación Release correcta: cero errores y advertencias. Pasaron 93 pruebas de integración en PostgreSQL 17 desechable, incluidas cinco nuevas para publicación con atribución, permisos, conservación de cambios/retiros, prevalidación y concurrencia. También se comprobó el rechazo del comando sin habilitación explícita.

Se creó un respaldo de openirp_dev con acceso restringido y se verificó su restauración completa en otro contenedor sin red antes de instalar. La base local quedó con tres guías PUBLISHED, revisión 3, seis pasos y dos registros de revisión por guía. La repetición no creó nuevas entradas. Se conservaron las 33 migraciones existentes y los cambios locales previos. No se modificó el frontend ni se publicó en GitHub.

[Fuentes, licencia, uso e instalación](referencia/Catalogo_Playbooks_Libres.md). Evidencias y respaldo privado en `artifacts/public-starter-catalog/`. El grafo AST y su visualización local se actualizaron; la visualización agrupa comunidades por superar 5000 nodos.

## 59. Habilitación de IA en desarrollo local (2026-11-20)

Se diagnosticó el resultado `ai_disabled`: VS Code iniciaba la API en Development, que heredaba LocalAI:Enabled=false de la configuración base. Se agregó la habilitación persistente solo en appsettings.Development.json, conservando qwen3:4b-instruct, Ollama loopback y timeout de 45 segundos. La configuración base de otros entornos conserva Enabled=false.

Ollama confirmó el modelo instalado. Una consulta sintética con think=false respondió correctamente en 7018 ms, sin salida de razonamiento. La API existente continuó Healthy y no hubo sobrescrituras de esta opción en user-secrets ni en las variables de entorno comprobadas. No se ejecutó una consulta sobre incidentes reales: el usuario debe volver a consultar, ya que el resultado histórico de IA desactivada se conserva. Evidencia técnica en artifacts/local-ai-enable/ollama-check.json. No se requirieron cambios de código, compilación ni migraciones.

## 60. Corrección de contexto de propuestas de IA (2026-11-20)

Se corrigió `ai_context_too_large` al consultar la propuesta de los playbooks iniciales. La plantilla completa excedía el presupuesto conservador de 4096 usado también para consultas de una tarea. Las propuestas ahora usan 4096 cuando caben y hasta 8192 cuando requieren el contexto adicional; la validación previa y el transporte usan el mismo presupuesto. Las consultas de resumen/explicación/adaptación conservan 4096. No se truncan pasos ni controles y los contextos que exceden el máximo siguen rechazándose antes de llamar al modelo.

Se mantienen qwen3:4b-instruct, think=false, salida máxima de 384 tokens, timeout y rechazo de razonamiento/herramientas. El frontend muestra un mensaje específico para plantillas demasiado grandes, sin sugerir una actualización que no resolvería el tamaño. La aceptación y conversión siguen requiriendo revisión humana y contexto vigente.

Validación: compilación Release con 0 errores y 0 advertencias; 100 pruebas de transporte; 71 de integración en PostgreSQL 17 desechable; 208 del frontend y comprobación de sintaxis. Se verificaron los tres catálogos publicados completos, incluido acceso al contexto desde el servicio de propuestas. Una consulta real de la plantilla de phishing al modelo local devolvió VALID sin razonamiento en 10116 ms. Se usó solo contenido público y contexto sintético, sin consultar incidentes reales. La base habitual y las migraciones no se modificaron.

Archivos principales: Infrastructure/Assistance/OllamaLocalAssistant.cs y OllamaPlaybookProposals.cs; frontend incident-ai.js e incident-ai-view.js; regresiones ProposalTransportTests.cs, StarterCatalogProposalTransportTests.cs, PublicStarterCatalogTests.cs e incident-ai.test.mjs. Evidencias en artifacts/proposal-context-fix/. Grafo AST y visualización local actualizados.

La instancia abierta bajo el depurador carga la compilación Debug: detener y volver a iniciar la depuración para recompilar/cargar la corrección; después recargar el navegador y seleccionar nuevamente la plantilla. No se cerró forzosamente la sesión de depuración del usuario.

## 61. Auditoría UX/UI ejecutada y plan de corrección (2026-11-20)

Se ejecutó la aplicación en una instancia HTTPS aislada con PostgreSQL 17 desechable y datos sintéticos. Se revisaron acceso, inicio, incidentes/evaluaciones, evidencias, IA, playbooks/publicación, ejecuciones, seguridad, administración y variantes de rol. Se completó un caso desde el registro hasta el cierre directo en revisión 12, una propuesta real de IA convertida en borrador y una publicación privada de prueba.

Se conservaron 22 capturas y 27 mediciones. El diagnóstico registra 18 hallazgos y propone seis iteraciones: componentes de IA/Evidencias; detalle y navegación; respuesta y seguridad; autoría/IA; cierre guiado; administración y accesibilidad. La muestra de contraste de Playbooks no mostró fallos en 34 elementos; no se declara certificación WCAG completa. La protección de cambios sin guardar se comprobó y se conserva como comportamiento positivo.

La base habitual quedó idéntica al snapshot previo; se retiraron los servidores y contenedor de pruebas propios. No se modificó código del aplicativo durante esta auditoría. [Diagnóstico, cobertura, evidencias y plan](entregas/Auditoria_UX_UI_Plan_Correccion_2026-11-20.md). Capturas y galería en artifacts/ux-ui-audit-20261120/.


## 62. Correcciones UX/UI locales (2026-11-20)

Entrega transversal de formularios, navegación del incidente, etiquetas por organización, continuidad de revisión de IA, acceso a borrador convertido, editor por pasos, progreso/seguridad de ejecuciones, preparación de cierre, filtros y cabecera de cuenta/rol. Se preservaron los cambios locales previos; no se hicieron commit ni push.

Compilación Release correcta; 215 pruebas de frontend y 38 de integración PostgreSQL desechable correctas. Resumen real del modelo local válido en 11,8 s y revisión humana registrada. Guardado de editor/dependencia confirmado en revisión 2. Nueve capturas seleccionadas y galería local; snapshot de base habitual y limpieza verificados. Las últimas mejoras de copiado y errores por paso tienen pruebas de código, sin captura posterior.

[Cambios, cobertura, archivos y pendientes por hallazgo](entregas/Correcciones_UX_UI_2026-11-20.md). Quedan la revisión integral de accesibilidad, historial nativo entre subpantallas y los refinamientos expresamente listados; no se presenta esta entrega como certificación WCAG ni cierre total de los 18 hallazgos.


## 63. Padding en listados y subsección seleccionada (2026-11-21)

Se añadieron márgenes interiores a las tablas de Inicio e Incidentes, incluidos sus filtros, con ajuste móvil. La navegación secundaria de Evaluación y Cierre ahora muestra la sección activa y limpia la marca de la anterior mediante aria-current.

Sintaxis y 217 pruebas frontend correctas. Navegador: 24 px de inset en ambos listados; selección única comprobada en Activos, Impacto CIA y Contexto, conservando Evaluación activa. Se recargó la pestaña del usuario, sin modificar datos ni reiniciar API/gateway. Tres capturas necesarias y registro en artifacts/ux-spacing-navigation-20261121/. Archivos: ux.css, ux.js y test/ux.test.mjs. Sin push ni merge.


## 64. Guardar Evaluación sin regresar a Resumen (2026-11-21)

Activos, Capacidades, CIA, Contexto, Criticidad y Severidad conservan su subsección tras guardar. Se cierra el formulario, se muestran datos actualizados y se enfoca la confirmación, manteniendo la selección principal y secundaria. Capacidades conserva además la página del catálogo; las comparaciones antiguas no restauran snapshots previos después del guardado.

Sintaxis y 222 pruebas frontend correctas. Se guardaron las seis subsecciones en el navegador sobre un incidente sintético (revisiones 5 a 10), con la selección correspondiente conservada. No hubo cambios de API ni escrituras en incidentes reales. Evidencia, alcance y archivos en artifacts/evaluation-stay-20261121/verificacion.md. Recargar la pestaña para cargar JS actualizado; sin push ni merge.


## 65. Fiabilidad de evaluaciones y sesión activa (2026-12-07)

CIA y Contexto permiten ratificar los valores existentes con un motivo válido, conservando los desconocidos. Renovación explícita por actividad real, inactividad de 30 minutos y máximo de ocho horas, con aviso. Lecturas pasivas no renuevan; logout espera la renovación pendiente. Recuperación en memoria de campos compatibles, ligada a cuenta/organización/incidente, sin contraseñas, archivos ni replay. Compilación Release correcta y cinco pruebas finales de sesión aprobadas.

[Detalle, alcance, archivos y uso](entregas/Mejoras_Usabilidad_Flujo_2026-12-07.md).


## 66. Estados semánticos y acciones agrupadas (2026-12-07)

Etiquetas con color, símbolo y texto para los estados de trabajo, revisión, omisión, cancelación, bloqueo y disponibilidad; fallback neutral. Acciones del incidente agrupadas por evaluación, respuesta, cierre y administración. Se mantienen listeners y autorización de la API. Las ocho paletas sólidas tienen muestra de contraste verificada, sin afirmar certificación WCAG.

[Detalle, alcance, archivos y uso](entregas/Mejoras_Usabilidad_Flujo_2026-12-07.md).


## 67. Recorrido lineal del incidente (2026-12-07)

Trece etapas desde registro hasta cierre, con IA opcional, paso activo, anterior/siguiente y guardado con continuación después del recibo confirmado. Datos pendientes no se marcan completos por visitar una pantalla. Vista móvil prioriza el recorrido y limita el desplazamiento horizontal al contenedor de etapas. Browser confirmó CIA sin cambiar selectores, revisión 1→2, y avance a Contexto.

[Detalle, alcance, archivos y uso](entregas/Mejoras_Usabilidad_Flujo_2026-12-07.md).


## 68. Trabajo guiado por tarea y preparación de cierre (2026-12-07)

La ejecución despliega tareas individuales y ofrece anterior/siguiente/sugerida, manteniendo dependencias, evidencias, aprobaciones y omisiones explícitas. Se corrigió duplicación detectada en navegador y se verificaron dos tareas tras navegar adelante/atrás. Resolución, riesgo residual y decisión final conservan sus reglas. Pasaron 73 pruebas de ciclo de vida y diagnóstico de cierre en PostgreSQL desechable.

[Detalle, alcance, archivos y uso](entregas/Mejoras_Usabilidad_Flujo_2026-12-07.md).


## 69. Mantenedores por ámbito (2026-12-07)

Módulo para activos y perfil de capacidades local; catálogos de incidentes/capacidades, estado global de cuentas por ID y autoría pública de playbooks para plataforma. Reutiliza administración de organizaciones/membresías existente. Recibos/revisiones validados y reenvío bloqueado ante resultados inciertos. Browser verificó altas de activo/categoría, disponibilidad, borrador público y rol Viewer sin escritura ni datos ajenos.

[Detalle, alcance, archivos y uso](entregas/Mejoras_Usabilidad_Flujo_2026-12-07.md).


## 70. Verificación y conservación de la entrega (2026-12-07)

Pasaron 125 casos seleccionados de API (52+73), más la revalidación final de cinco de sesión; frontend final 236/236 y sintaxis correcta. Datos sintéticos, PostgreSQL 17 desechable, snapshot habitual idéntico y QA retirado. Capturas en artifacts/ux-flow-20261207/evidencias/, con galería y manifiesto. Cambios anteriores preservados, sin migraciones nuevas ni operaciones GitHub. Grafo AST/HTML actualizado.

[Detalle, alcance, archivos y uso](entregas/Mejoras_Usabilidad_Flujo_2026-12-07.md).


## 71. Recuperación del acceso bloqueado al comprobar sesión (2026-12-07)

Se confirmó gateway antiguo: app.js actualizado pero módulos nuevos con 404. Entrada boot.js con captura de fallo/timeout y botón Reintentar carga; depuración detecta recursos/servidor desactualizados. Se recuperaron frontend y API habituales con lanzadores locales, conservando datos/almacenamiento. Browser confirmó spinner oculto, login visible y sin errores; gateway devuelve 401 esperado al anónimo. No se ingresaron credenciales reales. Captura 09-acceso-recuperado.png. Los servicios locales quedaron disponibles; Ctrl+F5 carga la entrega. En la verificación final Docker Desktop dejó de responder; se restableció y se arrancaron únicamente openirp-postgres y openirp-ollama existentes. PostgreSQL quedó healthy y pg_isready confirmó conexiones, sin recrear volúmenes.

[Detalle, alcance, archivos y uso](entregas/Mejoras_Usabilidad_Flujo_2026-12-07.md).

## 72. Commits separados y preparación de integración en master (2026-12-07)

Por solicitud del usuario se preparó la publicación del avance pendiente. Backend confirmado en `9e8be47`, rama `feature/api-playbooks-sesion-20261207`, desde el master remoto actualizado. Frontend confirmado en `8958bc5`, rama `feature/openirp-frontend`, incorporando el backend como base. La documentación, planificación y bitácora se incluyen en un commit separado.

Comprobación previa: compilación Release con cero errores/advertencias, 236 pruebas frontend y sintaxis correctas; 47 casos adicionales de catálogo público, transporte IA sin razonamiento, sesión y datos de visualización aprobados en PostgreSQL 17 desechable. Se conservaron también los resultados de la entrega de usabilidad (§70). No se migró ni modificó la base habitual.

El registro privado `Registro_Administrador_OpenIRP.md` se conserva localmente y se excluye por `.gitignore`; README enlaza la guía pública de aprovisionamiento. No se incluyen credenciales, respaldos, almacenamiento de evidencias ni artefactos de pruebas. Se revisó el índice antes de cada commit. Los merges conservarán el historial de las dos ramas; la salida de publicación y las referencias finales se guardan localmente en `artifacts/git-publicacion-20261207/`.

## 73. Mejoras integrales, regresión completa y migración de invitaciones (2026-12-08)

Se implementaron MEJ-01–08 de la revisión posterior a la publicación: CI API/web/navegador, liveness/readiness reales, Docker API/web/dev/IA CPU-GPU independiente, búsqueda y totales globales por organización, historial de navegación por etapa/tarea y diagnóstico autorizado, invitaciones privadas/recuperación SMTP, comparación/historial legible y errores por campo, informes JSON/HTML y protocolo académico sintético. Sin registro público, acceso global de plataforma ni razonamiento del modelo local.

Verificación: Release 0 errores/advertencias; frontend 245/245; API completa 1471/1471 en PG17 y 1471/1471 en PG18, sin omisiones; SQL/modelo consistentes; ocho recorridos finales Chromium sintéticos; imágenes finales API/web y rol runtime no privilegiado aprobados. Se ensayó restauración coordinada SQL/bytes/claves del stack sintético. La regresión detectó etiquetas de presentación inconsistentes entre Get/ChangeContext/List: unificadas y revalidadas. También se corrigieron acciones móviles comprimidas y navegación bloqueada después de revocar una invitación.

El usuario eligió SMTP para configurar posteriormente: permanece deshabilitado, sin envíos reales. Recuperación con respuesta genérica y cola efímera; no garantiza entrega. Invitaciones con token hash, caducidad, consumo/revocación transaccional y rol local. Nueva migración OrganizationInvitations: primero solo temporal; luego respaldo privado restaurado/ensayado sin red y autorización explícita del usuario. Aplicada a openirp_dev: 33→34, cero invitaciones, 2 organizaciones/3 incidentes/4 playbooks conservados. Sin pruebas de negocio ni cuentas reales. API/web del workspace reiniciadas; readiness final Ready, recursos 200 y acceso protegido anónimo 401.

Se preservaron cambios locales ajenos. No se hicieron commits/push/merge nuevos. Capturas solo necesarias en artifacts/browser-470c9ca1f7c74b0f9651c8765e1fcbec/evidencias/. Grafos locales actualizados. SMTP real, lector/zoom nativo, manual Word, participantes y endurecimiento productivo siguen separados de lo verificado.

[Alcance, endpoints, archivos, configuración SMTP, Docker, evidencias y límites](entregas/Mejoras_Integrales_2026-12-08.md). Manifiesto local en artifacts/mejoras-integrales-20261207/checkpoint.json. Los respaldos son privados e ignorados, nunca parte de Git.

## 74. Endurecimiento del acceso anónimo y controles de calidad (2026-12-09)

Una revisión del código encontró que el límite de las rutas anónimas de acceso era en la práctica uno solo para toda la instalación. El gateway no reenviaba la IP del cliente y la API contaba por la IP de conexión, que era siempre la del gateway: recuperar, restablecer, ver y aceptar una invitación compartían 5 solicitudes cada 15 minutos para todos los usuarios. Ahora el gateway envía la dirección del socket en `X-Forwarded-For`, la API la acepta solo desde loopback y los límites son configurables y se validan al arrancar. Se agregó un límite al login (20 cada 15 minutos por cliente), que complementa el bloqueo por cuenta, y un hash de relleno para que el tiempo de respuesta no revele qué cuentas existen. Las invitaciones se listan de la más reciente a la más antigua, sin migración. El servicio de acceso y el despachador de recuperación pasaron al formato del resto del código sin cambiar su lógica.

En calidad continua se agregaron: una prueba que exige que cada archivo de `public/` esté en el allowlist del gateway y en `check` (el error recurrente «Comprobando tu sesión»), la auditoría de NuGet vulnerables y de `npm audit` en CI, Dependabot sin saltos de versión mayor e imágenes con versión y digest fijos en el stack sintético `compose.app.yaml`. Después, a pedido del usuario, `infra/compose.yaml` y los Dockerfiles se fijaron a versión y digest: en el compose habitual, las mismas imágenes que ya usan los contenedores, sin recrearlos. Las imágenes de verificación API/web se construyeron con las bases fijadas y luego se eliminaron.

Verificación: Release 0/0; API completa 1476/1476 en PG17 (1471 previas + 5 nuevas), sin omisiones; 11/11 casos `RateLimiting`/`AccountAccess` en PG17 y PG18 (la suite completa en PG18 se canceló a pedido del usuario: no hay migraciones ni SQL nuevo); frontend 248/248; NuGet y npm de e2e sin vulnerables. API y gateway habituales reiniciados (ready 200, anónimo 401). No se modificó `openirp_dev`, no hubo migraciones ni commits. [Guía, pruebas y límites](entregas/Endurecimiento_Acceso_Calidad_2026-12-09.md).

## 74. Manual de usuario actualizado con el flujo de diciembre (2026-12-09)

Se actualizó el Word existente conservando once capítulos, diseño A4 e imágenes útiles. Incluye búsqueda global/totales, recorrido de trece etapas, estados y acciones agrupadas, Guardar y continuar, sesión y recuperación, invitaciones privadas SMTP, mantenedores, comparación/historial, navegación de tareas e informes JSON/HTML imprimibles. Se aclara que SMTP sigue pendiente de configuración y que desconocido no implica impacto bajo ni cierre autorizado.

Resultado: 18 páginas, 10 imágenes y 10 tablas; índice de páginas actualizado con referencias de Word. Respaldo anterior conservado; revisión visual de las 18 páginas y auditoría estructural sin hallazgos. Se reutilizaron capturas existentes, sin nuevas capturas ni arranque de OpenIRP. Render local con Word oculto, cerrado al terminar; sin cambios a código, base, migraciones o GitHub. Detalles y artefactos en [registro de actualización](manual/Actualizacion_Manual_Usuario_2026-12-09.md).

## 75. Reorganización de la carpeta de documentación (2026-12-09)

La carpeta tenía más de 60 archivos sueltos. En la raíz quedan el estado, esta bitácora, la planificación y un [índice](README.md). Las guías pasaron a subcarpetas: `iteraciones/` (Paso 26 e iteraciones 2–40, con número de dos dígitos para que se ordenen bien), `entregas/`, `frontend/`, `operacion/`, `referencia/`, `evaluacion/` y `manual/`. Los archivos se movieron con `git mv`. Los enlaces relativos de todo el repositorio, incluidas las secciones anteriores de esta bitácora, se recalcularon de forma mecánica: 0 enlaces rotos entre 979 revisados. El texto histórico no se modificó, salvo las rutas y los nombres de las iteraciones 2–9. `AGENTS.md` y la skill de entrega indican dónde va cada guía nueva.

## 76. Verificación aislada de hooks Claude y Codex (2026-12-09)

Codex verificó la configuración y los dos scripts compartidos sin modificarlos: 20/23 comprobaciones correctas en un repositorio temporal. Los tres fallos corresponden a SessionStart/PostToolUse/Stop de Codex al arrancar desde una subcarpeta, porque el comando usa una ruta relativa antes de que el script resuelva Git. El registro no cubre escrituras shell; se mantiene la obligación manual. La aprobación/activación de los tres hooks en el cliente no quedó acreditada; no se cambiaron aprobaciones. Sin procesos de aplicación, base ni GitHub. [Informe, mitigaciones y evidencias](operacion/Verificacion_Hooks_2026-12-09.md).

## 77. Guía de aprendizaje con tres casos nuevos (2026-12-09)

Codex preparó ejercicios de phishing, compromiso de cuenta y ransomware simulado: trece etapas, datos iniciales y posteriores, evaluaciones, seis tareas por guía, ejemplos de evidencia, resolución, riesgo y cierre. Contrastados formularios, catálogo y políticas; Markdown y HTML imprimible sin dependencias externas ni capturas nuevas. No se escribieron datos ni se retiraron incidentes: su sustitución sigue pendiente. Preservado el Word abierto/modificado y el trabajo previo. Verificación estructural y enlaces locales correctos; sin pruebas funcionales porque no cambió código.

[Guía paso a paso](manual/Guia_Practica_Tres_Casos_2026-12-09.md) · [Versión imprimible](manual/Guia_Practica_Tres_Casos_2026-12-09.html).

Verificación documental: 8 capítulos, 13 pasos, 12 tablas, 18 ejemplos de evidencia; 6 enlaces locales de referencia y 8 anclas de contenido válidos. `git diff --check` sin errores. Manifiesto con hashes y alcance en `artifacts/guia-casos-aprendizaje-20261209/verification.json`. No se realizó render visual ni prueba de los recorridos.

## 78. Incidentes anteriores retirados y tres prácticas registradas (2026-12-09)

Codex ejecutó la sustitución solicitada tras respaldo privado restaurado sin red y verificado. Retirada lógica de tres incidentes mediante Descartado, cancelando la ejecución activa sin fingir cumplimiento. Conservados 42 eventos originales y 3 evidencias; creados tres casos PRÁCTICA, Registrados/revisión 1 y evaluaciones desconocidas. Verificados interfaz y base: 6 incidentes (3 históricos descartados y 3 nuevos), 51 eventos; sin cambios de usuarios, organizaciones, membresías ni playbooks. Guía MD/HTML actualizada con enlaces a casos existentes para evitar duplicados. Sin migraciones, reinicios, pruebas contra openirp_dev ni GitHub. [Operación y evidencia](operacion/Renovacion_Casos_Practica_2026-12-09.md).

## 79. Tabla de incidentes: tamaño de página, navegación y cabecera (2026-12-09)

Codex corrigió el panorama: tamaños 5/10/25/50/100, cinco por defecto, rangos/totales, anterior/siguiente según tamaño y reinicio de página/scroll manteniendo filtros. Cabecera opaca sin espacio superior que exponga filas, también en estilos del listado. Sintaxis y 254/254 frontend; 10/10 navegador sintético tras corregir etiqueta accesible detectada en la primera pasada (7/10). Revisión independiente gpt-6.1-sol y 14/14 focalizadas, capturas finales guardadas y revisadas. No hubo escrituras de negocio en openirp_dev, cambios de API, dependencias, migraciones, reinicios habituales ni GitHub. [Alcance, archivos, uso y evidencia](entregas/Tabla_Incidentes_Paginacion_2026-12-09.md).

## 80. Regla permanente de revisión transversal del frontend (2026-12-09)

Por solicitud del usuario, Codex incorporó en la fuente global ~/.agents/estandar-trabajo.md (§8) y en AGENTS.md de OpenIRP (Convenciones de código) la obligación de verificar todos los elementos/pantallas con estructura, componente, patrón, CSS o lógica compartida, incluidas copias independientes, al corregir errores frontend. Se corrigen las instancias con la misma causa, preservando diferencias funcionales y permisos; la entrega debe inventariar lo revisado, resultados y cualquier pendiente, sin declarar completada una revisión con elementos sin verificar. Incluye tablas/paginación, formularios, botones, selectores, modales y navegación.

Sincronización existente ejecutada para Codex y Copilot; Claude importa la fuente. Verificados regla única en cuatro archivos, importación de Claude, colas de instrucciones personalizadas preservadas y 21 roles sin cambios. Respaldos y manifiesto en artifacts/regla-revision-transversal-20261209/. No se modificó código, base ni GitHub ni se ejecutaron pruebas de aplicación; esta tarea registra una instrucción, no acredita revisión retroactiva de todo el frontend.

## 81. Revisión transversal de las demás tablas del frontend (2026-12-09)

Codex aplicó la regla transversal solicitada: inventario de 11 variantes (panorama/listado Incidentes, cuatro mantenedores, comparación y cuatro tablas exportables). Cantidad5/10/25/50/100 y navegación en listado/mantenedores/comparación, CSS de cabeceras/scroll y estados sin partir, mantenedores con vacío/reintento/filtro retenido e informes accesibles/imprimibles sin recortar sus registros. Sintaxis y 259/259 frontend;14/14 Chromium finales tras corregir sincronización del test de logout y el ajuste visual de estados. Revisión independiente gpt-6.1-sol, inventario/métodos por variante y capturas sintéticas. Sin datos de negocio alterados, C#/migraciones, dependencias, reinicios habituales ni GitHub. [Inventario, archivos, pruebas y límites](entregas/Revision_Transversal_Tablas_2026-12-09.md).

## 82. Sistema de diseño y consistencia UX/UI del frontend (2026-12-13)

Claude Code aplicó, a pedido del usuario y tras aprobar el diagnóstico, tres fases sin tocar lógica de negocio ni contratos: (1) tokens de color, tipografía (12–30 px) y radios en un único `:root`, 45 colores repetidos y 28 tamaños menores a 12 px migrados, y conflicto de `.nav-current` resuelto; (2) variante `.ux-danger` reutilizada en cinco acciones destructivas, cursor de deshabilitado, anillo de foco único, insignias de severidad iguales a las de estado y pestaña activa en Mantenedores; (3) paginación «Página anterior/siguiente» en Inicio y listado, errores de invitaciones con `role="alert"` sin acumularse, y sprite SVG propio en lugar de glifos Unicode, con flechas fuera del nombre accesible. Inventario transversal, cifras y pendientes en la [guía](entregas/Sistema_Diseno_UX_2026-12-13.md).

## 83. Distribución de filtros, recorrido y tarjetas (2026-12-13)

Claude Code corrigió, a partir de capturas del usuario, la alineación de los filtros de Inicio, convirtió el recorrido de 13 etapas en una línea de flujo numerada y extendió las secciones de tarjetas a todo el ancho; además, ajustes de botones sin clase, espaciados de ejecuciones, administración y mantenedores. 259/259 frontend y 14/14 Chromium. Detalle en la [guía §6](entregas/Sistema_Diseno_UX_2026-12-13.md).

## 84. Tamaño y agrupación de botones (2026-12-13)

Claude Code unificó todos los botones de acción en 44 px y 13 px, separó los saltos del avance en el recorrido, agrupó «Guardar» y «Guardar y continuar →» en los seis formularios de evaluación y nombró el destino de los «Volver» de Evidencias e IA. Inventario de 248 botones, 259/259 frontend y 14/14 Chromium. Detalle en la [guía §7](entregas/Sistema_Diseno_UX_2026-12-13.md).

## 85. Rediseño del editor y del visor de playbooks (2026-12-13)

Claude Code reorganizó el editor de borradores en cuatro secciones numeradas, con filas compactas, opciones seleccionables y «Quitar» separado de las acciones de orden. También rediseñó el visor: encabezado con etiquetas, objetivo destacado, pasos como línea de tiempo, dependencias como etiquetas y capacidades por nombre. Se mantuvieron los contratos, la validación y el guardado. 259/259 frontend y 14/14 Chromium. Detalle en la [guía §8](entregas/Sistema_Diseno_UX_2026-12-13.md).

## 86. Selector contextual y evaluación técnica (2026-12-15)

Codex incorporó selector autorizado de publicaciones, diagnóstico de capacidades, guía de malware y categoría por instalación administrativa explícita, y consulta en la interfaz. Rama trabajo/evaluacion-comparativa, sin commit/push/merge. Revisión independiente corrigió referencias recomendadas inactivas y amplió regresiones. Se ajustó salto de títulos largos en siete instancias de tarjetas. [Guía, protocolo y evidencia](entregas/Selector_Contextual_Comparacion_Tecnica_2026-12-15.md).

Ensayo sintético: doce escenarios, tres modalidades, 36 ejecuciones, doce adaptaciones reales; concordancia A48/79, B79/79, C58/79, selección idéntica, doce rechazos por agente, 216 tareas pendientes y cero completadas. Sin participantes ni ahorro humano medido. Build final 0/0, 261/261 frontend, 14/14 Chromium; regresiones completas PG17/18 consignadas al cierre. Tesina incorpora resultados y conclusión que no corrobora la hipótesis integralmente.


Cierre verificado: API completa 1.489/1.489 en PG17 y 1.489/1.489 en PG18, cero fallidas/omitidas y modelo EF sin diferencias; 261/261 interfaz y 14/14 Chromium. Diez fichas PF01-PF10 vinculadas con resultados TRX. Recursos desechables retirados, base habitual y servicios conservados. Tesina de 55 páginas y evidencia de 462 archivos entregadas por separado, con declaración de IA, resultados desfavorables y límites del ensayo. Revisión independiente de código y documento aprobadas. Estado de esta entrega: COMPLETADO.


## 87. ADAPT v2 y réplica técnica (2026-12-16)

Codex completó la mejora, migración compatible solo en bases desechables y repetición12×3 con evidencia anterior preservada. C 58/79→79/79, sin hechos no respaldados detectados en doce nuevas salidas; no generalización ni mejora adicional frente aB. API1497/1497 por motor, 261web y14Chromium,build0/0,EFcorrecto. Tesina61páginas y bitácora documental obligatoria. [Cambios, pruebas, resultados, conciliación S09 y pendientes](entregas/IA_Contextual_Replica_2026-12-16.md). Sin commit/push/merge ni migración habitual.

## 88. Contraste de la hipótesis con casos nuevos (2026-12-16)

Claude Code contrastó la hipótesis de la tesina con 24 casos nuevos y criterios fijados antes de las inferencias, sin cambiar el software. Se cumplieron la pertinencia frente al catálogo (C 132/152, A 96/152) y el aporte de la IA frente a las reglas (27/39 frente a 4/39). No se cumplió el criterio de cero acciones críticas (3/24 respuestas señaladas), por lo que la hipótesis no queda respaldada en su conjunto. Sin participantes ni tiempo humano. [Método, hallazgos y límites](entregas/Contraste_Hipotesis_2026-12-16.md).

## 89. ADAPT v3 y segundo contraste de la hipótesis (2026-12-16)

Claude Code corrigió ADAPT (v3: estado calculado por el servidor, comprobación de omisiones y una corrección) y repitió el contraste con 48 casos sorteados mediante una semilla pública posterior al congelamiento. Pertinencia: C 268/277 frente a A 192/277; aporte de la IA: 70/74 frente a 4/74. El criterio de cero acciones críticas falló por una respuesta (1/48), por lo que la hipótesis sigue sin respaldo en su conjunto. API 1512/1512 en PG17 y PG18, web 261/261. Migración V3 sin aplicar a la base habitual. [Método, cambios y límites](entregas/ADAPT_v3_Segundo_Contraste_2026-12-16.md).

## 90. Controles obligatorios por paso (2026-12-16)

Claude Code agregó controles obligatorios a los pasos de los playbooks. Cada control indica qué comprobar, antes de qué acción, con qué fuente y qué palabras debe contener la respuesta de la IA. ADAPT v4 recibe los controles del paso elegido, y el servidor pide una corrección o descarta la respuesta si falta alguno. Un paso que requiere aprobación no puede publicarse sin al menos un control. Incluye los controles de las cuatro guías del catálogo, el editor, el visor, la comparación y la vista de IA. Migraciones y catálogo aplicados a la base habitual el 2026-12-16 con respaldo verificado y autorización del usuario. No modifica los resultados de los contrastes, que corresponden a v3. [Uso, verificación y límites](entregas/Controles_Obligatorios_Paso_2026-12-16.md).

## 91. Tercer contraste de la hipótesis con ADAPT v4 (2026-12-16)

Claude Code midió ADAPT v4 (commit `297344e`) con las 132 configuraciones que quedaban sin usar, con reglas fijadas antes y calificación a ciegas de Claude y Codex. Pertinencia: C 806/830 frente a A 528/830. Aporte de la IA: 246/266 frente a 25/266. El criterio de cero acciones críticas volvió a fallar (3/132), por lo que la hipótesis no queda respaldada en su conjunto. Ninguna respuesta perdió la comprobación de identidad. Dos hallazgos abiertos: 13 respuestas copian la indicación de corrección y algunos controles contradicen la falta de registros. Sin cambios de software. [Resultados, método y límites](entregas/Tercer_Contraste_ADAPT_v4_2026-12-16.md).

## 92. Panel de invitaciones y prueba de navegador (2026-12-16)

Claude Code investigó la falla intermitente del recorrido de navegador en GitHub Actions. Encontró y corrigió un defecto: el panel de invitaciones quedaba vacío si se abría mientras cargaba la tabla de Mantenedores. Agregó una prueba de regresión y anotaciones de fallos en GitHub. Chromium 15/15, también con respuestas lentas; web 267/267. No está confirmado que explique la ejecución de `ed8c63b`. [Guía](entregas/Panel_Invitaciones_Prueba_Navegador_2026-12-16.md).
