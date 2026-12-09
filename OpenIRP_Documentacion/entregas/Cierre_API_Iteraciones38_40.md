# Cierre de la API — Iteraciones38–40

Fecha:2026-10-30, America/Santiago. Workspace D:\Desarrollos\OpenIRP, rama feature/paso26-identidad-organizaciones. **MVP funcional local cerrado y verificado.** Frontend excluido y eliminación de Class1.cs preservada. Sin commit/push/merge.

| Iteración | Entrega final | Evidencia de aceptación | Estado |
|---|---|---|---|
|38|Conversión explícita ORG_ADMIN de propuesta VALID/PENDING vigente a nuevo borrador PRIVATE, procedencia/controles intactos y decisión/auditoría atómicas.|32 casos nuevos incluidos en ambas suites globales; carreras, aislamiento, rollback, SQL limitado, publicación y retirada heredada. [Contrato](../iteraciones/Iteracion38_Conversion_Propuestas_PRIVATE.md).|Completada|
|39|Regresión global de negocio en dos motores, contratos HTTP/CSRF y consistencia EF.|1426/1426 PostgreSQL17.11 y 1426/1426 PostgreSQL18.6, una ejecución global final por motor, sin fallidas/omitidas. [Resultados](../iteraciones/Iteracion39_Regresion_Global_API.md).|Completada|
|40|Diagnóstico local, respaldo/restauración/migración verificada, Swagger y guía de entrega.|Base habitual33 migraciones, datos conservados, HTTPS real200 y rutas protegidas401, modelo aprobado presente sin inferencia. [Operación](../iteraciones/Iteracion40_Entrega_Operativa_Local.md).|Completada|

## Matriz funcional del MVP

| Área | Entregado y verificado | Límite de la evidencia |
|---|---|---|
|Identidad/organizaciones|Bootstrap offline controlado, primer administrador transaccional, evitar último administrador inactivo, autorización local/aislamiento/auditoría.|Sin registro público ni acceso implícito global.|
|Catálogos/activos/incidentes|Capacidades, activos, contexto, impacto/CIA y severidad matrizv1, ciclo de vida e historial.|Datos incompletos conservan Pending/severity=null; pertinencia empírica no certificada.|
|Playbooks/ejecución|Borradores, revisión/publicación, clonación/procedencia, dependencias, tareas y aprobaciones.|Conversión no publica/ejecuta; cambios ordinarios requieren su autorización.|
|Omisiones/excepciones/seguridad/cierre|Decisiones independientes, revocación, avisos heredados, evaluación/aceptación vigente ORG_ADMIN en todos los cierres.|HIGH/CRITICAL conserva aprobación adicional; ninguna asistencia autoriza cierre.|
|Evidencias|TEXT/REFERENCE/FILE privadas; RESTRICTED solo ORG_ADMIN local; retirada/verificación/diagnóstico.|PDF/PNG/JPEG/TXT hasta10MB; conservación sin purga; diagnóstico no es antimalware ni certifica integridad física.|
|IA local supervisada|EXPLAIN_STEP, ADAPT_STEP, SUMMARIZE_INCIDENT y PROPOSE_PLAYBOOK, contexto/versiones/historial/decisión y conversión PRIVATE.|qwen3:4b-instruct, think=false y /no_think; sin fallback/cloud ni nuevas inferencias para convertir. Validación estructural no garantiza corrección técnica.|
|Contrato/operación local|Swagger/OpenAPI, HTTPS local, suite global de dos motores, respaldo restaurado/ensayado y diagnóstico reproducible.|Ejecución sobre bases temporales; no crea cuentas ni negocio habitual.|

## Evidencias de entrega

Compilación Release con .NET10.0.403: **0 errores y advertencias**. Selección enfocada corregida **32/32** PG17; posteriormente **suite global completa 1426/1426 en PostgreSQL17.11 y 1426/1426 en PostgreSQL18.6**, sin fallidas ni omitidas, mismos IDs únicos de casos/parametrizaciones y los32 nuevos incluidos. Los32 enfocados se solapan y no se suman al total. EF sin diferencias pendientes en ambos motores. Sin cambios de fuentes C# ni ensamblados después de compilar y ejecutar; el único cambio posterior al manifiesto inicial fue el diagnóstico PowerShell, registrado aparte y comprobado por parser/ejecución local.

Cobertura nueva: contenido/espacios/procedencia exactos, UUID nuevos, fuente PUBLIC/PRIVATE propia, permisos y precondiciones, cambios de contexto/fuente/seguridad/evidencia, carreras conversión/conversión y conversión/rechazo, rollback de ambas auditorías y reintento, escrituras SQL fraudulentas, rol SQL limitado, HTTP/CSRF/contrato estricto y downgrade protegido. El borrador no inicia ejecución sin publicar; tras publicación ordinaria hereda la retirada del origen y bloquea el inicio.

Respaldo SHA256 **C5409A20EA19E277E9F5855CF82A3B2AB668790A77906CC565CD740BCF94CE9F**, restaurado y ensayado de32 a33 migraciones antes de aplicar. Destino habitual exclusivo openirp_dev, propietarioopenirp, contenedor localopenirp-postgres en127.0.0.1:5433. Aplicación condicionada a hashes/pruebas/HEAD/rama y ausencia de cambios desde el respaldo. Conteos e IDs previos conservados; solo cambia la función de validación de decisiones prevista y se agrega el compilador SQL. Resultado idéntico al ensayo restaurado, ocho capacidades/tres categorías, sin usuarios ni negocio fabricados.

HTTPS7743: health/OpenAPI/Swagger200, seis operaciones de propuestas401 anónimas, contrato de conversión y resultados presentes. Autenticación/CSRF y comportamiento de negocio comprobados en bases temporales. Diagnóstico de solo lectura confirma33 migraciones y modelo local aprobado disponible, sin inferencia. No se almacenaron respuestas originales ni hubo descarga/fallback/purga. El diagnóstico no certifica producción.

[Matriz y hashes](../../artifacts/playbook-proposal-conversion/validation.json), [conservación local](../../artifacts/playbook-proposal-conversion/dev-preserved.txt), [inventario de archivos](../../artifacts/playbook-proposal-conversion/edited-files.json).

## Etapa productiva separada

No quedan funcionalidades pendientes del alcance local descrito arriba. La certificación/despliegue productivo requiere un entorno y una operación definidos: RLS/separación efectiva de credenciales propietario/migrador/runtime; custodia de claves/secrets/TLS; antimalware real; retención y recuperación operadas; métricas/alertas/objetivos de carga y evaluación empírica con casos reales. El diagnóstico detecta que el perfil local usa un propietario privilegiado y lo informa expresamente.

Los originales IA continúan deshabilitados hasta definir política de claves/cifrado/retención. No se presenta una comprobación local como certificación productiva ni se inventan resultados de antimalware o rendimiento. [Guía para arrancar y probar](API_MVP_Entrega_Local.md).


Actualización posterior — [Frontend entrega3A](../frontend/Frontend_Local.md#entrega-3a--incidentes-registro-detalle-e-historial): corrección mínima de integración en Program.cs para expirar la cookie de una cuenta inválida antes de devolver401. Sin migración ni ampliación de permisos. Nuevo build Release0/0 y selección6/6 por motor PG17/18(incluidos3 casos nuevos), sin repetir suite global. Las1426/1426 y hashes de este documento corresponden al corte anterior; la evidencia del árbol posterior se guarda separada en artifacts/frontend-iteration3/validation.json.


Actualización de integración Frontend3B(2026-10-31): GET edit-context/assignees acotados a escritores locales para soportar edición/asignación existente, sin ampliar listado administrativo ni permisos globales. Sin migraciones/cambios de reglas de escritura. Release0/0, relacionadas91/91 por motor PG17/18 y frontend39/39; no nueva suite global. Evidencia actual separada en artifacts/frontend-iteration3b/validation.json y alcance en Frontend_Local.md.
