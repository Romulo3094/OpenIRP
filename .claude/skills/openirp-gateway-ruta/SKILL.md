---
name: openirp-gateway-ruta
description: Guía para incorporar un endpoint o módulo nuevo de OpenIRP de punta a punta - controlador .NET, servicio con permisos por organización, allowlist del gateway web (server.mjs), cliente *-api.js validador, vista y pruebas. Usar al agregar o modificar rutas de API consumidas por el frontend o al crear archivos JS/CSS nuevos en apps/web/public.
---

# Endpoint nuevo de punta a punta

Antes de codificar, localizar un caso análogo con el grafo (`search_graph`, `trace_path`) y copiar su patrón; el proyecto es muy consistente.

## Backend (apps/api)

1. **Contrato** en `OpenIRP.Application/<Módulo>/I<Servicio>.cs` (records de solicitud/respuesta, códigos de error).
2. **Implementación** en `OpenIRP.Infrastructure/<Módulo>/`:
   - Autorización en cada operación: membresía activa + rol en **esa** organización. PLATFORM_ADMIN no obtiene acceso implícito a datos de tenants.
   - Escrituras: transacción, `expectedRevision` (409 si está obsoleta), motivo obligatorio cuando corresponda, evento de auditoría append-only en la misma transacción.
   - Nunca confiar en organización/rol enviados por el cliente.
3. **Controlador** en `OpenIRP.Api/Controllers/`: ruta bajo `/api/organizations/{organization}/…`, CSRF en escrituras, mapeo de errores a 400/403/404/409.
4. **Pruebas** en `OpenIRP.IntegrationTests/` con `[Trait("Feature", "<Nombre>")]`: positivo, rol insuficiente, otro tenant, revisión obsoleta y anónimo 401. Ejecutar con `openirp-test-pg`.
5. Migración si hay esquema nuevo → `/openirp-migracion`.

## Gateway (apps/web/server.mjs)

El gateway **niega todo lo que no esté en la lista permitida**. Por cada ruta:
- Archivo estático nuevo → entrada en `const files = new Map([...])` (si falta: 404 y la app se queda en «Comprobando tu sesión»).
- Ruta API → regex anclada con `uuid` en la sección de patrones y su rama en `resolveRoute(url, method)`. Devolver el método permitido o `null`; rechazar query no esperada (`url.search ? null : …`) o validar la paginación con `boundedQuery`.
- Ajustar `bodyLimit` si el cuerpo supera 8192 bytes (PUT 49152, comandos 32768, borradores 1 MB, archivos 10 MB).
- Pruebas en `apps/web/test/gateway.test.mjs`: permitido, método incorrecto, query extra, UUID inválido.

## Cliente y vista (apps/web/public)

- `<módulo>-api.js`: valida **todas** las entradas (`isUuid`, revisiones enteras seguras, longitudes) y **todas** las respuestas (organización/incidente coinciden, cursores crecientes y sin duplicados). Una respuesta inválida lanza error y no se muestra.
- Escrituras: CSRF renovado, sin reintentos automáticos. Timeout/5xx = confirmación incierta: bloquear el reenvío y pedir que se consulte antes de volver a guardar.
- `<módulo>-view.js`: insertar texto con `textContent` (nunca `innerHTML` con datos), etiquetas y errores asociados, foco visible, estados con `ux.js`, y descartar respuestas tardías tras cambiar de organización o sesión.
- Registrar el archivo en `package.json` → script `check` y en `server.mjs` → `files`.
- Prueba `apps/web/test/<módulo>.test.mjs`. Ejecutar `npm --prefix apps/web run check` y `npm --prefix apps/web test`.

## Cierre

Seguir `openirp-entrega` (documentación, Swagger_Local si hay rutas nuevas, evidencias y grafo).
