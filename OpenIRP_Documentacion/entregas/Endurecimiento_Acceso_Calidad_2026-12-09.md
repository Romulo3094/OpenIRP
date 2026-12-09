# Endurecimiento del acceso y controles de calidad (2026-12-09)

Esta guía documenta las mejoras surgidas de la revisión del proyecto del 2026-12-09, después de la entrega [Mejoras integrales 2026-12-08](Mejoras_Integrales_2026-12-08.md). No agrega endpoints ni migraciones y no modifica `openirp_dev`.

## Problema detectado

1. **Límite de recuperación único para toda la instalación.** La política `account-access` cuenta las solicitudes por la IP de origen. El gateway web reenviaba a la API solo `cookie`, `content-type` y `x-csrf-token`, y la API no leía las cabeceras de proxy. Toda solicitud del navegador llegaba con la IP del gateway, así que las cuatro rutas anónimas (`/api/access/recover`, `/reset`, `/invitations/context` e `/invitations/accept`) compartían **5 solicitudes cada 15 minutos para todos los usuarios**. Bastaban dos personas aceptando invitaciones para agotarlo, y cualquiera podía bloquear la recuperación de acceso de los demás.
2. **Login sin límite de intentos y con diferencia de tiempo.** El bloqueo de Identity es por cuenta: no frena a quien prueba una contraseña contra muchas cuentas. Además, el login respondía de inmediato si la cuenta no existía o estaba inactiva, y solo calculaba el hash de la contraseña cuando existía. Esa diferencia de tiempo permitía saber qué correos estaban registrados.

## Cambios

### API

- **Cabeceras reenviadas solo desde loopback** ([Program.cs](../../apps/api/OpenIRP.Api/Program.cs)). `UseForwardedHeaders` acepta `X-Forwarded-For` únicamente si la conexión llega desde `127.0.0.0/8` o `::1`, con `ForwardLimit = 1`. En el stack Docker el gateway comparte la red de la API (`network_mode: service:api`) y también llega por loopback. Si quien se conecta no es de confianza, la cabecera se ignora y no puede elegir su cuota.
- **Límites configurables y validados** ([RateLimitSettings.cs](../../apps/api/OpenIRP.Api/Services/RateLimitSettings.cs)). Los límites se cuentan por cliente con una ventana fija y se resuelven desde DI. Un valor fuera de rango (`PermitLimit` 1–100000, `WindowMinutes` 1–1440) detiene el arranque en vez de desactivar la protección.

  | Política | Rutas | Valor predeterminado | Configuración |
  | --- | --- | --- | --- |
  | `account-access` | recover, reset, invitations/context, invitations/accept | 5 cada 15 min por cliente | `RateLimiting:AccountAccess:PermitLimit` / `WindowMinutes` |
  | `login` (nueva) | `POST /api/auth/login` | 20 cada 15 min por cliente | `RateLimiting:Login:PermitLimit` / `WindowMinutes` |

  Al superar el límite, la API responde 429.
- **Login con tiempo uniforme** ([IdentityAdministrationControllers.cs](../../apps/api/OpenIRP.Api/Controllers/IdentityAdministrationControllers.cs)). Si la cuenta no existe o está inactiva, se verifica la contraseña contra el hash de un secreto aleatorio con el mismo hasher de Identity antes de responder 401. La respuesta sigue siendo idéntica a la de una contraseña incorrecta.
- **Invitaciones ordenadas por emisión.** El listado ordenaba por `Id`, que es un Guid aleatorio. Ahora ordena de la más reciente a la más antigua por `ExpiresAt` (la vigencia es fija, 24 h) y desempata por `Id` para que las páginas sean estables. No requiere migración.
- **Legibilidad del código de acceso.** [AccountAccessService.cs](../../apps/api/OpenIRP.Infrastructure/Identity/AccountAccessService.cs) y [AccountRecoveryDispatcher.cs](../../apps/api/OpenIRP.Api/Services/AccountRecoveryDispatcher.cs) pasaron al formato del resto de la API. La lógica no cambió, salvo el orden indicado arriba. Se extrajeron `EnsureUsable`, `TokenMatches`, `ToUrlToken` e `InvitationLifetime` para no repetir la validación del token.

### Gateway web

- [server.mjs](../../apps/web/server.mjs) envía en `X-Forwarded-For` la dirección del socket del cliente (sin el prefijo `::ffff:`). Como el gateway reenvía solo cabeceras de una lista cerrada, un `X-Forwarded-For` enviado por el navegador nunca llega a la API.

### Calidad continua

- **Prueba del allowlist** ([allowlist.test.mjs](../../apps/web/test/allowlist.test.mjs)). Verifica que todo archivo de `public/` esté en `files` de `server.mjs`, que toda entrada de `files` exista y que todo `.js` de `public/` esté en el script `check`. Ataca el error recurrente «Comprobando tu sesión» por módulo no registrado. Se probó con un archivo temporal sin registrar: la prueba falló como se esperaba y el archivo se eliminó.
- **Auditoría de dependencias en CI.** `dotnet.yml` revisa los paquetes NuGet vulnerables, directos y transitivos. Como `dotnet list` termina con código 0 aunque encuentre vulnerables, el paso analiza su salida JSON. `frontend.yml` ejecuta `npm audit --audit-level=high` en `apps/web/e2e`.
- **Dependabot** ([.github/dependabot.yml](../../.github/dependabot.yml)). Revisión semanal de NuGet, npm (e2e), GitHub Actions y los Dockerfiles, ignorando versiones mayores. `infra/compose*.yaml` queda fuera a propósito: un salto de versión mayor de PostgreSQL no reutiliza el directorio de datos.
- **Imágenes fijadas en el stack sintético.** `infra/compose.app.yaml` usa `postgres:17.11@sha256:2d2b8998…` y `ollama/ollama:0.40.6@sha256:265409e1…`: versión y digest de las imágenes locales verificadas. `infra/compose.yaml` (stack habitual con `openirp_dev`) **no** se modificó: cambiar su imagen haría que `docker compose up` recree el contenedor con los datos reales del usuario.

## Pruebas nuevas

Rasgo `Feature=RateLimiting` en [RateLimitingTests.cs](../../apps/api/OpenIRP.IntegrationTests/RateLimitingTests.cs). Un `IStartupFilter` fija la dirección del peer, porque TestServer no tiene socket:

- `LoginLimitIsCountedPerClientDeclaredByTheLocalGateway`: con el peer en loopback y un límite de 2, el cliente A recibe 401, 401 y 429; el cliente B conserva su cuota, y una cuenta inexistente responde 401 igual que una contraseña incorrecta.
- `UntrustedPeerCannotChooseItsRateLimitPartition`: con un peer externo, tres valores distintos de `X-Forwarded-For` comparten la cuota y el tercero recibe 429.
- `AccountAccessLimitNoLongerSharesOneQuotaForEveryUser`: con un límite de 1, la recuperación agota la cuota del cliente A (202 y luego 429) sin afectar al cliente B (202).
- `InvalidRateLimitConfigurationStopsStartup`: `PermitLimit = 0` impide el arranque.
- `InvitationsAreListedNewestFirstWithStablePages` (`Feature=AccountAccess`): la más reciente aparece primero, y las páginas de tamaño 1 son estables y completas.

Las fábricas de prueba existentes fijan `RateLimiting:Login:PermitLimit = 100000`, porque cada caso inicia sesión varias veces desde el mismo cliente en memoria. El límite real se prueba en los casos anteriores.

## Verificación

| Ámbito | Resultado | Evidencia local |
| --- | --- | --- |
| Compilación Release | 0 errores, 0 advertencias | — |
| API completa PG17 desechable | 1476/1476 aprobadas, 0 fallidas, 0 omitidas (17 min 38 s); modelo EF sin cambios pendientes | `artifacts/limites-acceso-completa-pg17-3f9c97e5fa6c4571ba60bf54a6141b5c/` |
| API seleccionada PG17 (`RateLimiting`, `AccountAccess`) | 11/11 | `artifacts/limites-acceso-pg17-08f32c3c124142eb913c1fe09d7495ba/` |
| API seleccionada PG18 (`RateLimiting`, `AccountAccess`) | 11/11; modelo sin cambios pendientes | `artifacts/limites-acceso-pg18-84a27af9efa34a04a1aab1bc6efabee2/` |
| Frontend | `npm run check` correcto; 248/248 | — |
| Dependencias | NuGet: 5 proyectos sin paquetes vulnerables (directos y transitivos); `npm audit` de e2e: 0 | — |
| Compose | `docker compose config` del stack sintético válido con imágenes fijadas | — |
| Servicios locales | API reiniciada, `ready` 200 `Ready`; gateway reiniciado, `boot.js` 200 y acceso anónimo 401 | — |

**No se ejecutó** la suite completa en PG18: se canceló a petición del usuario, porque la entrega no tiene migraciones ni SQL nuevo, y se reemplazó por los casos afectados. Tampoco se probó la app con usuarios reales ni se midieron tiempos de respuesta del login.

## Límites y pendientes

- La protección contra la diferencia de tiempo no cubre las cuentas bloqueadas: Identity rechaza el bloqueo antes de verificar la contraseña. Tampoco se midieron tiempos de respuesta; la prueba comprueba la igualdad de la respuesta, no la del tiempo.
- En el stack Docker, la API ve como cliente la dirección que el gateway recibe de Docker. Con el puerto publicado solo en `127.0.0.1`, todos los clientes locales comparten cuota. En un despliegue con proxy externo hay que propagar la IP real hasta el gateway.
- Un cliente que se conecta directamente a la API desde loopback (puerto 7743) puede declarar su propia IP. Es aceptable en local, porque la API no se publica fuera de loopback, pero hay que revisarlo en producción.
- HSTS no se envía. El gateway solo acepta `Host: localhost:<puerto>`, así que la cabecera aplicaría únicamente a `localhost`, donde afecta a todos los sitios locales de cualquier puerto. Corresponde al proxy de un despliegue productivo, junto con TLS confiable.
- La búsqueda de incidentes usa `ILIKE '%texto%'` sin índice. Para el volumen de una PYME basta; si los datos crecen, conviene un índice `pg_trgm`, que requiere migración y el procedimiento de respaldo de `openirp_dev`.
- Dependabot y las auditorías de CI solo se ejecutarán cuando la entrega se publique en GitHub, lo que aún no se ha solicitado.

## Ampliación: imágenes fijas en todo el repositorio

A pedido del usuario, se aplicaron las mejoras restantes que no alteran el funcionamiento:

- `infra/compose.yaml` fija `postgres:17.11@sha256:2d2b8998…` y `ollama/ollama:0.40.6@sha256:265409e1…`. Son exactamente las imágenes que ya usan `openirp-postgres` y `openirp-ollama` (se comprobó con `docker inspect`), así que no cambian datos ni versión. Si en el futuro se ejecuta `docker compose up`, Docker puede recrear los contenedores con la misma imagen y los mismos volúmenes con nombre (`openirp_openirp_pg_data`, `openirp_ollama_data`): los datos se conservan. Esta sesión no ejecutó `compose up` ni recreó contenedores.
- Los Dockerfiles fijan `dotnet/sdk:10.0.405`, `dotnet/aspnet:10.0.16` y `node:24.23.0-alpine` con su digest vigente, obtenido con `docker buildx imagetools inspect`.
- Verificación: `docker compose config` resuelve las imágenes fijadas en los dos compose. Se construyeron imágenes de verificación de la API (`--target runtime`) y la web con las bases fijadas: ASP.NET Core 10.0.16 con el usuario no privilegiado `app` (uid 1654) y Node v24.23.0 cargando `server.mjs`. Las imágenes de verificación se eliminaron después; las del stack no se tocaron.
- Descartado a propósito: HSTS (ver límites) y el índice `pg_trgm`, que requiere una migración, la extensión en la base y el procedimiento de respaldo de `openirp_dev`. Además, mientras no se aplicara, el diagnóstico marcaría el esquema como desfasado.

## Uso

No hay pasos nuevos. Para ver los cambios hay que reiniciar la API y el gateway (`./ci/Start-LocalApi.ps1 -NoBrowser` y `./ci/Start-LocalWeb.ps1 -NoBrowser`). Para ajustar un límite, por ejemplo en una oficina con muchas personas detrás de la misma IP pública, define `RateLimiting__Login__PermitLimit` como variable de entorno o en `appsettings`.
