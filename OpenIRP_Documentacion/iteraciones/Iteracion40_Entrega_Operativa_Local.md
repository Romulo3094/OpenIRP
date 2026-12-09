# Iteración40 — entrega y comprobación operativa local

Fecha:2026-10-30. **Completada para el MVP funcional local.** [Runbook](../entregas/API_MVP_Entrega_Local.md).

Se agregó ci/Test-LocalApiReadiness.ps1: diagnóstico de solo lectura de SDK10, Docker local/bindings loopback, identidad/versiones/migraciones de PostgreSQL, health/OpenAPI HTTPS y disponibilidad del modelo aprobado. Rechaza URL remota antes de acceder a servicios, no sigue redirecciones ni usa proxy. No muestra credenciales ni arranca/provisiona/migra/infiere/repara/purga. Parser y ejecución local comprobados.

Resultado de entrega:33 migraciones, PostgreSQL17.11 habitual y tag qwen3:4b-instruct disponible en Ollama loopback. El digest observado es una identificación, no una atestación. Se mantiene think=false y /no_think en el transporte; el diagnóstico no invoca el modelo. HTTPS7743 health/OpenAPI/Swagger200. La API de smoke propia y servidores temporales se detienen; los contenedores habituales se conservan.

Respaldo completo32 migraciones SHA256 **C5409A20EA19E277E9F5855CF82A3B2AB668790A77906CC565CD740BCF94CE9F**, restaurado/ensayado a33 en servidor aislado. Antes de aplicar se validaron fuente/ensamblados/TRX/SQL, HEAD/rama, destino y ausencia de cambios habituales. Tras aplicar, resultado exactamente igual al ensayo: conteos e IDs previos conservados; solo cambia el checker de decisión previsto y se agrega el compilador. No se crean cuentas ni negocio sintético; ocho capacidades/tres categorías permanecen.

El perfil habitual utiliza propietario privilegiado; productionRoleSeparationPending lo hace visible. Las pruebas con cuenta SQL limitada validan guards/privilegios acotados, sin afirmar que RLS/separación operativa ya esté desplegada. Cero registros FILE habituales: no se fabrica almacenamiento para simular un diagnóstico. El diagnóstico offline de archivos ya disponible requiere la raíz privada real, enumera metadatos/temporales sin borrar y no sustituye respaldo coordinado de bytes/metadatos, integridad física ni antimalware.

Evidencias de HTTPS/diagnóstico: D:/Desarrollos/OpenIRP/artifacts/api-completion-http-dd8052c5c8f74d93b0561606f9f76117. [Matriz verificable](../../artifacts/playbook-proposal-conversion/validation.json). [Aceptación y límites productivos](../entregas/Cierre_API_Iteraciones38_40.md). Frontend/README preservados; Class1.cs sigue eliminado por decisión del usuario; sin commit/push/merge.
