---
name: openirp-migracion
description: Procedimiento controlado para crear y aplicar migraciones EF Core de OpenIRP a la base habitual openirp_dev, con respaldo, restauración aislada verificada y conteos antes/después. Usar cuando se agregue una migración o haya que modificar openirp_dev.
disable-model-invocation: true
---

# Migración controlada de openirp_dev

`openirp_dev` contiene datos reales de trabajo del usuario. **Ningún paso que escriba en ella se ejecuta sin confirmación explícita del usuario en esta sesión.**

## 1. Crear y validar la migración (sin tocar openirp_dev)

```powershell
dotnet ef migrations add <NombrePascalCase> --project apps/api/OpenIRP.Infrastructure --startup-project apps/api/OpenIRP.Api --context OpenIrpDbContext
```

- Revisar el `.cs` generado: guards SQL, triggers append-only, FK compuestas con `organization_id`, sin pérdidas de datos.
- Validar en PostgreSQL desechable 17 y 18 con la skill `openirp-test-pg` (incluye `has-pending-model-changes`).

## 2. Respaldo verificado

```powershell
./.claude/skills/openirp-migracion/scripts/Backup-VerifyDev.ps1 -Label <entrega>
```

Comprueba destino (`openirp-postgres`, 127.0.0.1:5433, `openirp_dev`, dueño `openirp`), toma `pg_dump -Fc` + SHA-256, restaura en contenedor `--network none` y compara conteos de todas las tablas e historial de migraciones. Si no imprime `RESPALDO VERIFICADO`, **detenerse**.

## 3. Script incremental para revisión

```powershell
dotnet ef migrations script <UltimaAplicada> <Nueva> --idempotent --project apps/api/OpenIRP.Infrastructure --startup-project apps/api/OpenIRP.Api --configuration Release -o artifacts/<entrega>-dev-<guid>/<Nueva>.sql
```

Mostrar al usuario un resumen del SQL y **pedir confirmación** para aplicar.

## 4. Aplicar (solo tras confirmación)

La conexión se arma en memoria desde el contenedor; nunca se imprime ni se guarda la contraseña:

```powershell
$cfg=@{}; (docker inspect openirp-postgres | ConvertFrom-Json)[0].Config.Env | % { $p=$_.Split('=',2); $cfg[$p[0]]=$p[1] }
$env:ConnectionStrings__OpenIRP = "Host=127.0.0.1;Port=5433;Database=openirp_dev;Username=openirp;Password=$($cfg.POSTGRES_PASSWORD)"
try { dotnet ef database update --project apps/api/OpenIRP.Infrastructure/OpenIRP.Infrastructure.csproj --startup-project apps/api/OpenIRP.Api/OpenIRP.Api.csproj --context OpenIrpDbContext }
finally { Remove-Item Env:\ConnectionStrings__OpenIRP -ErrorAction SilentlyContinue }
```

## 5. Verificación posterior

- Conteos después: las tablas existentes deben conservar sus filas; solo cambian tablas nuevas o las justificadas. Guardar `after-counts.json` en la misma carpeta (reutilizar el SQL de conteos del script).
- Arrancar la API (`openirp-run`) y comprobar `/api/health` y una lectura autenticada si el usuario lo permite.
- Registrar en la guía de la entrega: nombre de migración, número total de migraciones, ruta de evidencia, "datos conservados".

## Prohibido

- Recrear volúmenes, cambiar credenciales o `docker compose down -v` como solución.
- Aplicar a otra base que no haya sido inspeccionada.
- Versionar o adjuntar el `.dump` (contiene datos privados; `artifacts/` está ignorado por Git).
