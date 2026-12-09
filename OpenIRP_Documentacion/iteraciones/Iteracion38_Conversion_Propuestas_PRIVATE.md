# Iteración38 — conversión de propuestas a borrador PRIVATE

Fecha:2026-10-30, America/Santiago. Rama feature/paso26-identidad-organizaciones, workspace D:\Desarrollos\OpenIRP. Parte del cierre descrito en Cierre_API_Iteraciones38_40.md.

## Contrato

POST `/api/organizations/{organization}/incidents/{incident}/playbook-proposals/{assessment}/convert` exige ORG_ADMIN local activo, cuenta activa/sin lockout, organización/membresía activas, Cookie/CSRF y precondiciones. ConvertPlaybookProposal admite exclusivamente expectedIncidentRevision, expectedPlaybookRevision, expectedRiskContext, expectedProposalContext y reason(no vacío, máximo2000, sin NUL). Los dos valores numéricos son explícitos JsonRequired; campos extra, incluida elección de otro ámbito, se rechazan.

Copiar revisión/risk-v1 desde DecisionContext y SourceRevision/ContextToken(proposal-v1) desde el GET de evaluación vigente. La evaluación debe ser VALID/PENDING, no decidida y mantener contexto/fuente elegibles: versión publicada vigente PUBLIC o PRIVATE propia, misma categoría activa, capacidades referenciadas activas, sin retirada de seguridad efectiva. Perder vigencia impide convertir; el rechazo histórico sigue disponible con sus precondiciones actuales.

## Resultado y transacción

La operación no llama al modelo. Bajo el gate común y una sola transacción se revalidan actor/contexto, se compilan las notas contra la plantilla exacta, se crean playbook/versión/grafo privados, se registra la decisión CONVERTED y ambas auditorías(playbook.cloned y ai.proposal.converted). Cualquier fallo revierte grafo, decisión y auditorías. Un rechazo previo impide convertir; dos conversiones o conversión/rechazo concurrentes tienen un ganador único por evaluación.

El destino siempre pertenece a la propia organización, inicia con revisión/versión1, estadoDRAFT y sin versión publicada. Devuelve TargetPlaybookId, TargetVersionId y ContentHash inicial. No concede publicación, ejecución ni cierre. Debe seguir revisión/publicación ordinaria y las autorizaciones del flujo operativo.

Se conservan título/categoría/objetivo/instrucciones generales, fases/posiciones, pasos, flags, requisitos/niveles y dependencias. Las notas se agregan conservando instrucciones originales y espacios validados; no se truncan ni se modifica su sentido mediante normalización silenciosa. El materializador compartido de grafos mantiene el Trim anterior para operaciones manuales, mientras la conversión conserva el texto exacto del compilador. Los UUID de pasos/aristas/requisitos son nuevos.

## Procedencia y SQL

El nuevo playbook conserva SourceVersionId, SourceRevision y CloneReason inmutables del origen. security_ancestors ya recorre la procedencia de playbook y versión, por lo que la retirada de seguridad del origen se hereda incluso después de publicar el derivado. No se copia contenido privado de otra organización.

Migración20261030210850_PlaybookProposalConversions agrega tres columnas anulables a decisiones existentes(target_playbook_id,target_version_id,content_hash), FK compuesta a versión de destino e índices de referencia/unicidad. El check conserva REJECTED con destino/hash nulos y admite CONVERTED solo con destino/hash y vigencia true. Las decisiones REJECTED existentes no se reescriben.

app.compiled_playbook_proposal(uuid) reconstruye el contenido inicial esperado desde plantilla/notas inmutables. ContentHash es SHA-256 del texto JSONB canónico calculado por PostgreSQL, no certificación técnica ni hash de bytes de un archivo. La decisión conserva el hash inicial; un borrador puede editarse después mediante el flujo manual autorizado sin reescribir esa historia.

Se amplía app.check_playbook_proposal_decision() manteniendo sus comprobaciones de rechazo. Para conversión exige contexto actual, destino PRIVATE nuevo/DRAFT1, propietario/procedencia correctos, contenido completo equivalente al compilador y auditorías en la misma escritura. La comprobación usa los xmin del borrador, versión, decisión y auditorías, compatible con el savepoint de SaveChanges de EF, en vez de asumir que los xmin coinciden con el identificador de la transacción principal. No requiere otra conexión ni una transacción anidada. Down bloquea perder conversiones; permite conservar rechazos al retirar solo esta ampliación cuando no hay conversiones.

## Verificación

Compilación Release con .NET10.0.403: **0 errores y advertencias**. Selección enfocada corregida **32/32** PG17; posteriormente **suite global completa 1426/1426 en PostgreSQL17.11 y 1426/1426 en PostgreSQL18.6**, sin fallidas ni omitidas, mismos IDs únicos de casos/parametrizaciones y los32 nuevos incluidos. Los32 enfocados se solapan y no se suman al total. EF sin diferencias pendientes en ambos motores. Sin cambios de fuentes C# ni ensamblados después de compilar y ejecutar; el único cambio posterior al manifiesto inicial fue el diagnóstico PowerShell, registrado aparte y comprobado por parser/ejecución local.

Cobertura nueva: contenido/espacios/procedencia exactos, UUID nuevos, fuente PUBLIC/PRIVATE propia, permisos y precondiciones, cambios de contexto/fuente/seguridad/evidencia, carreras conversión/conversión y conversión/rechazo, rollback de ambas auditorías y reintento, escrituras SQL fraudulentas, rol SQL limitado, HTTP/CSRF/contrato estricto y downgrade protegido. El borrador no inicia ejecución sin publicar; tras publicación ordinaria hereda la retirada del origen y bloquea el inicio.

Respaldo SHA256 **C5409A20EA19E277E9F5855CF82A3B2AB668790A77906CC565CD740BCF94CE9F**, restaurado y ensayado de32 a33 migraciones antes de aplicar. Destino habitual exclusivo openirp_dev, propietarioopenirp, contenedor localopenirp-postgres en127.0.0.1:5433. Aplicación condicionada a hashes/pruebas/HEAD/rama y ausencia de cambios desde el respaldo. Conteos e IDs previos conservados; solo cambia la función de validación de decisiones prevista y se agrega el compilador SQL. Resultado idéntico al ensayo restaurado, ocho capacidades/tres categorías, sin usuarios ni negocio fabricados.

HTTPS7743: health/OpenAPI/Swagger200, seis operaciones de propuestas401 anónimas, contrato de conversión y resultados presentes. Autenticación/CSRF y comportamiento de negocio comprobados en bases temporales. Diagnóstico de solo lectura confirma33 migraciones y modelo local aprobado disponible, sin inferencia. No se almacenaron respuestas originales ni hubo descarga/fallback/purga. El diagnóstico no certifica producción.

[Matriz y hashes](../../artifacts/playbook-proposal-conversion/validation.json), [conservación local](../../artifacts/playbook-proposal-conversion/dev-preserved.txt), [inventario de archivos](../../artifacts/playbook-proposal-conversion/edited-files.json).

La primera selección enfocada detectó el supuesto incorrecto sobre xmin y savepoints(21/32 iniciales). Se corrigió antes de la selección enfocada final32/32 y de la suite global. Las fuentes/ensamblados y SQL corregidos se registran por hash. No se aplicó SQL fallido a la base habitual.

El cierre global, matriz de aceptación y operación local están en las iteraciones39–40 del documento de cierre. Se preservan frontend, trabajo anterior y eliminación deClass1.cs; sin commit/push/merge. No se habilita almacenamiento de originales IA ni se afirma certificación de producción.
