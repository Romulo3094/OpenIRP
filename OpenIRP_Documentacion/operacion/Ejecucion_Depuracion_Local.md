# Ejecución y depuración local de OpenIRP

Guía para Windows y VS Code. Abrir la raíz `D:\Desarrollos\OpenIRP`, no solamente `apps/web`.

## Preparación

Requiere .NET 10 SDK, Node.js 24+, PowerShell 7, Docker y la extensión C# de Microsoft (`ms-dotnettools.csharp`). Comprobar el certificado existente con `dotnet dev-certs https --check --trust`. Si falta un certificado confiable, prepararlo explícitamente con `dotnet dev-certs https --trust`.

La API local usa el contenedor `openirp-postgres`, base `openirp_dev`, usuario `openirp`, publicado exclusivamente en `127.0.0.1:5433`. Debe estar activo y tener las migraciones revisadas aplicadas. Los lanzadores no migran ni crean cuentas. Antes de modificar una base con datos se debe obtener y verificar un respaldo; consultar [administración local](../iteraciones/Paso26_Administracion_Local.md).

Para preparar infraestructura nueva, copiar `infra/.env.example` a `infra/.env` y establecer un `POSTGRES_PASSWORD` propio; no publicar ese archivo. Compose usa el volumen externo `openirp_ollama_data`, que se prepara con `docker volume create openirp_ollama_data` si aún no existe. Desde `infra`, `docker compose up -d postgres` inicia solo PostgreSQL. El Compose completo incluye Ollama con GPU NVIDIA (`gpus: all`); no es necesario activar ni descargar un modelo para abrir la aplicación. No cambiar credenciales o recrear volúmenes de una instalación existente como solución a errores de inicio.

## VS Code: F5

1. Elegir **OpenIRP: API + Web (local HTTPS)** en Ejecutar y depurar.
2. Pulsar F5. Las tareas compilan y esperan la disponibilidad de los servicios.
3. El depurador C# inicia directamente `OpenIRP.Api.dll` mediante `request: launch`; no busca procesos por nombre ni PID. Detener cualquier API previa que ocupe 7743 antes de F5. El frontend de este repositorio ya activo en 7744 se reutiliza sin terminarlo.
4. Swagger se abre en `https://localhost:7743/swagger` fuera de Production. El frontend se abre en `https://localhost:7744/`. Ambos usan el navegador predeterminado de Windows, sin forzar Edge o Chrome.

Los puntos de interrupción C# se usan desde VS Code. Al usar el navegador predeterminado, JavaScript se inspecciona con sus herramientas de desarrollo (F12); el perfil no inicia una sesión de depuración JavaScript propia de Edge. También existe **API: iniciar y depurar (local HTTPS)** para iniciar únicamente la API y abrir Swagger. `.vscode/` sigue siendo configuración local ignorada por Git.

## Conexión privada para depurar

`ci/Prepare-LocalDebug.ps1` comprueba Docker y el destino local, prepara `.openirp-data/debug/api.env` y limita su carpeta al usuario actual de Windows. Contiene temporalmente la conexión con contraseña; no abrirlo en capturas, copiarlo a documentación ni versionarlo. `.openirp-data/` está ignorado por Git. El archivo se regenera antes de cada arranque y la tarea `cleanup-debug-environment` lo elimina al terminar la depuración.

Si VS Code se cierra abruptamente antes de ejecutar la limpieza, se puede retirar solo ese archivo con `./ci/Prepare-LocalDebug.ps1 -Cleanup`. No borra evidencias ni otros datos de `.openirp-data`. El resto de los lanzadores de terminal continúa pasando la conexión en el entorno, sin ese archivo. Los perfiles F5 son exclusivamente Development; Production se ejecuta por el procedimiento separado y no publica Swagger.

La apertura del navegador del perfil completo se ejecuta después del mensaje HTTPS de la API. VS Code utiliza una breve sesión auxiliar Node para invocar el navegador predeterminado y termina esa sesión auxiliar inmediatamente; la API sigue bajo el depurador C#. Las cuentas y migraciones no se modifican.

## Terminales separadas

Desde la raíz, ejecutar en PowerShell 7:

```powershell
./ci/Start-LocalApi.ps1
```

En otra terminal:

```powershell
./ci/Start-LocalWeb.ps1
```

Los valores predeterminados son API 7743 y web 7744. Para otros puertos usar `-HttpsUrl https://localhost:7751` en la API y `-Port 7752 -ApiBaseUrl https://localhost:7751` en web. `npm start` desde `apps/web` utiliza el mismo lanzador web.

La apertura se realiza una vez por arranque, después del mensaje de disponibilidad. Si Windows no puede abrir el navegador, el servidor sigue funcionando y se muestra una advertencia con la URL. Cambiar el navegador predeterminado desde Configuración de Windows → Aplicaciones → Aplicaciones predeterminadas.

Para automatización sin ventanas, ambos scripts aceptan `-NoBrowser`. El bootstrap no abre ningún navegador.

## Entorno y Swagger

`Start-LocalApi.ps1 -EnvironmentName Staging` usa Staging sin que un perfil Development lo sustituya. El entorno predeterminado respeta `DOTNET_ENVIRONMENT`, luego `ASPNETCORE_ENVIRONMENT`, y finalmente Development. El script establece ambos para el proceso hijo y restaura los valores anteriores al terminar.

Swagger y `/openapi/v1.json` están disponibles en Development, Staging y Testing. En Production no se publican ni se intenta abrir Swagger, incluso sin `-NoBrowser`. `-NoBrowser` solo suprime ventanas: no modifica permisos ni rutas. Esta guía y el gateway web son para desarrollo local; iniciar con `-EnvironmentName Production` no constituye un despliegue productivo validado. Los lanzamientos fuera de estos scripts dependen del IDE; el perfil HTTPS también indica `launchUrl: swagger` para IDEs que respetan `launchBrowser`.

## Detener y resolver errores

Detener los depuradores y finalizar `run-web` y `run-api-local (Postgres Docker)` desde Terminal → Finalizar tarea; en terminales manuales, Ctrl+C. Con el perfil directo, detener la depuración termina su API. Los servidores iniciados manualmente por otras tareas se detienen desde sus propias terminales. PostgreSQL y Ollama se conservan.

Si aparece un puerto ocupado, comprobar primero su proceso propietario y reutilizar la instancia o detenerla desde su terminal. No finalizar procesos ajenos. Los perfiles actuales no usan `attach`; si aparece un aviso de proceso inexistente, comprobar que se seleccionó el perfil actualizado y no una configuración antigua del área de trabajo. Si las tareas ya estaban activas al cambiar estos archivos, terminarlas desde VS Code y volver a iniciar F5 para cargar la nueva configuración.

Para comprobar el frontend: `npm --prefix apps/web run check` y `npm --prefix apps/web test`. Las pruebas integradas de API necesitan una base de pruebas aislada; nunca dirigirlas a `openirp_dev`. Los runners `ci/Test-IdentityDocker.ps1` y `ci/Test-IdentityLocal.ps1` preparan destinos desechables según la guía de administración.

## Primera cuenta

No hay usuario ni contraseña predeterminados. Seguir [Registro del administrador de OpenIRP](../Registro_Administrador_OpenIRP.md). La cuenta de plataforma y el administrador de cada organización tienen permisos diferentes.
