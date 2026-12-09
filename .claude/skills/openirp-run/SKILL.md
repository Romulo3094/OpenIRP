---
name: openirp-run
description: Arranca o reutiliza el entorno local de OpenIRP (PostgreSQL/Ollama en Docker, API HTTPS 7743, gateway web 7744) y verifica que la app cargue. Usar cuando haya que ejecutar, ver en navegador, capturar o comprobar un cambio en la app real.
---

# Ejecutar OpenIRP localmente

Servicios habituales: `openirp-postgres` (127.0.0.1:5433, `openirp_dev`), `openirp-ollama` (127.0.0.1:11435), API `https://localhost:7743` (Swagger en `/swagger` fuera de Production), web `https://localhost:7744`.

## 1. Diagnóstico (solo lectura)

```powershell
docker ps --format '{{.Names}} {{.Status}} {{.Ports}}'
Get-NetTCPConnection -State Listen -LocalPort 7743,7744 -ErrorAction SilentlyContinue | Select LocalPort,OwningProcess
pwsh -NoProfile -File ci/Test-LocalApiReadiness.ps1 [-RequireApi] [-CheckLocalAi]
```

`Test-LocalApiReadiness.ps1` comprueba SDK .NET 10, destino Docker, identidad de la base, migraciones aplicadas vs. repo y (opcional) API/modelo IA. No modifica nada.

## 2. Infraestructura

- Si los contenedores existen pero están detenidos: `docker start openirp-postgres openirp-ollama`. Esperar `docker exec openirp-postgres pg_isready -U openirp -d openirp_dev`.
- Si Docker Desktop no responde, pedir al usuario que lo reinicie o reiniciarlo solo con su consentimiento. **Nunca** recrear volúmenes, `compose down -v` ni cambiar credenciales.
- Si `Test-LocalApiReadiness` reporta migraciones pendientes: no arrancar sobre un esquema desfasado; usar `/openirp-migracion`.

## 3. Arrancar (reutilizar si ya hay instancias)

Si 7743/7744 ya escuchan y pertenecen a este workspace, reutilizarlos. Si el proceso es ajeno, no terminarlo: informar y usar otros puertos.

En segundo plano (`run_in_background`), terminales separadas:

```powershell
pwsh -NoProfile -File ci/Start-LocalApi.ps1 -NoBrowser            # -HttpsUrl https://localhost:<p> para otro puerto
pwsh -NoProfile -File ci/Start-LocalWebDebug.ps1                  # reutiliza 7744 o lo reinicia si sus recursos están desactualizados
# alternativa: pwsh -NoProfile -File ci/Start-LocalWeb.ps1 -NoBrowser -Port <p> -ApiBaseUrl https://localhost:<api>
```

- Nunca usar `-Bootstrap` si ya existe una cuenta (crea el primer administrador de forma interactiva).
- Los lanzadores no migran ni crean usuarios. La IA local se controla con `LocalAI:Enabled` (activada en `appsettings.Development.json`).
- La API bajo el depurador de VS Code (F5) carga la compilación Debug: tras cambiar C#, hay que reiniciar la depuración.

## 4. Verificar

```powershell
Invoke-RestMethod https://localhost:7743/api/health
Invoke-WebRequest https://127.0.0.1:7744/boot.js -Headers @{Host='localhost:7744'} -SkipCertificateCheck -NoProxy   # 200 JS
```

- Un módulo JS nuevo debe estar en el `Map files` de `apps/web/server.mjs`; si no, el gateway responde 404 y la app queda en «Comprobando tu sesión».
- Anónimo en `/api/organizations` → 401 es lo esperado.
- Recordar al usuario **Ctrl+F5** para cargar los recursos nuevos.

## 5. Navegador y evidencias

- No ingresar credenciales reales. Para recorridos con datos, usar una API/gateway/PostgreSQL desechables con cuentas sintéticas, o pedir al usuario que inicie sesión.
- Capturas solo cuando sean necesarias, en `artifacts/<entrega>/evidencias/`, junto al registro de verificación.
- Al terminar, detener solo los procesos que esta sesión inició; conservar los del usuario y los contenedores habituales.
