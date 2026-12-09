# API OpenIRP — entrega y operación local del MVP

Fecha:2026-10-30, America/Santiago. Estado de aceptación y resultados en Cierre_API_Iteraciones38_40.md; no es certificación de producción. Frontend excluido.

## Arranque y acceso

Desde PowerShell7 en D:\Desarrollos\OpenIRP, con PostgreSQL/Ollama locales configurados:

```powershell
$env:LocalAI__Enabled='true'
./ci/Start-LocalApi.ps1 -HttpsUrl https://localhost:7743
```

Swagger: https://localhost:7743/swagger/index.html. OpenAPI: /openapi/v1.json. El puerto es explícito porque Windows reservó7113/7443 en verificaciones anteriores; no se alteran reservas ni la configuración del frontend.

El primer PLATFORM_ADMIN se aprovisiona por el comando offline controlado descrito en Paso26_Administracion_Local.md, con verificación fuera de banda. El operador puede invocar ./ci/Start-LocalApi.ps1 -Bootstrap; pide credenciales mediante entrada segura. No hay registro público, seeding de usuarios ni migración automática al arrancar. La organización y su primer ORG_ADMIN se crean mediante el flujo administrativo existente. Las verificaciones de entrega no crean cuentas ni incidentes en openirp_dev.

## Comprobación de solo lectura

```powershell
./ci/Test-LocalApiReadiness.ps1 -RequireApi -CheckLocalAi -AsJson
```

Inspecciona SDK, Docker local, binding PostgreSQL, identidad/versiones/migraciones, health/OpenAPI y disponibilidad del tag aprobado. No arranca servicios, aprovisiona, migra, infiere, repara ni purga. Nunca imprime credenciales. Sin RequireApi admite que la API esté apagada y lo informa; no significa que esté sirviendo tráfico. Comprueba la presencia del modelo, no su calidad/latencia ni atestación. El salto de comprobación de certificado corresponde solo al HTTPS local de desarrollo.

El perfil local usa el propietario de la base; el diagnóstico informa superuser/bypassRls y productionRoleSeparationPending. El rol SQL limitado se verifica en bases de prueba, pero no se debe confundir con separación de credenciales/RLS operados en producción.

## Operaciones del MVP

Identidad/organizaciones y auditoría; catálogos/capacidades/activos; registro, evaluaciones y severidad determinista; ciclo de vida/cierre; playbooks privados/públicos, publicación y procedencia; ejecuciones/tareas/aprobaciones/omisiones/excepciones; evidencias TEXT/REFERENCE/FILE y RESTRICTED; riesgo residual y controles de cierre. Los contratos y autorizaciones están en las guías por iteración y OpenAPI.

IA local: EXPLAIN_STEP, ADAPT_STEP, SUMMARIZE_INCIDENT y propuestas PROPOSE_PLAYBOOK sobre plantilla. Solo qwen3:4b-instruct, think=false y /no_think; no fallback/cloud. Una inferencia por proceso sin cola; timeout predeterminado45s, configurable1–90; fallo seguro y operación manual. No existe garantía de latencia ni verificación semántica automática. Las respuestas originales del proveedor no se almacenan.

Propuestas: GET de contexto, POST de generación e historial/detalle. Solo ORG_ADMIN local decide. Rechazo definitivo y conversión PRIVATE usan precondiciones, decisión única y auditoría atómica; la conversión no infiere de nuevo. El borrador mantiene instrucciones/flags/requisitos/dependencias y procedencia, y necesita revisión/publicación ordinaria antes de ejecutarse. No se sustituye ninguna aprobación o aceptación de riesgo de cierre.

## Archivos, respaldo y recuperación

PDF/PNG/JPEG/TXT hasta10MB por archivo; acceso privado y RESTRICTED reservado al ORG_ADMIN local. Retirada conserva bytes y bloquea la descarga; no hay purga automática. Diagnóstico offline existente:

```powershell
./ci/Inspect-EvidenceStorage.ps1 -RootPath 'D:\Desarrollos\OpenIRP\.openirp-data\evidence' -OutputPath 'D:\Desarrollos\OpenIRP\artifacts\diagnostico-nuevo.json'
```

RootPath debe ser la ubicación privada real y existir; el reporte no sobrescribe archivos. El diagnóstico enumera metadatos/objetos/temporales sin eliminarlos; no certifica integridad física ni antimalware. Una base sin registros FILE puede tener el almacenamiento aún sin crear. No se crea un almacén ficticio para simular un resultado.

Los respaldos anteriores a migración se conservan bajo artifacts y fueron restaurados/ensayados en un servidor aislado. No son una política productiva de copias: con FILE existentes hacen falta respaldo coordinado de metadatos y bytes privados, control de acceso y un ensayo de recuperación. Los Down con datos históricos protegidos se niegan a perder registros. No ejecutar DDL ad hoc sobre una base con datos para evitar sus guards.

## Verificación reproducible

```powershell
./ci/Test-IdentityDocker.ps1
./ci/Test-IdentityLocal.ps1
```

Usan servidores/bases temporales y generan TRX bajo artifacts; no reutilizan openirp_dev para datos de prueba. El runner nativo inicia pg_ctl oculto con salidas separadas para evitar heredar pipes del servidor. Se conserva la base habitual, los procesos ajenos y los volúmenes. Los resultados exactos están en la [matriz de cierre](Cierre_API_Iteraciones38_40.md), con hashes de código/ensamblados/TRX: suite global 1426/1426 por motor,33 migraciones habituales y HTTPS/Swagger verificados.

Pendientes de una entrega productiva: RLS/separación de credenciales, secrets/TLS/custodia, antimalware real, retención y restauración operadas, observabilidad/objetivos de carga, y evaluación empírica con usuarios/casos reales. No se habilitan originales IA sin políticas de claves/cifrado/retención. El frontend se desarrollará/publicará cuando el usuario lo indique.
