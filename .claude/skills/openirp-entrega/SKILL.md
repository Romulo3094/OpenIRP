---
name: openirp-entrega
description: Checklist de cierre de una entrega/iteración de OpenIRP - compilación, pruebas, documentación (bitácora, planificación, guía específica, Frontend_Local, README), evidencias en artifacts/ y actualización del grafo. Usar al terminar cualquier cambio funcional antes de reportarlo como terminado.
---

# Cierre de entrega OpenIRP

Principio: **ningún control se declara probado sin evidencia verificable**. Reportar cifras exactas, límites y lo que no se probó.

## 1. Verificación técnica

| Ámbito | Comando | Criterio |
|---|---|---|
| API | `dotnet build apps/api/OpenIRP.slnx -c Release` | 0 errores, 0 advertencias |
| API integración | skill `openirp-test-pg` (Features afectadas; suite completa PG17+PG18 en cierres de iteración) | sin fallidas ni omitidas |
| Modelo EF | incluido en el runner (`has-pending-model-changes`) | sin diferencias |
| Web | `npm --prefix apps/web run check` y `npm --prefix apps/web test` | todas aprobadas |
| Web nuevo módulo | agregado en `package.json` → `check`, en `server.mjs` → `files`, y prueba en `apps/web/test/` | |
| App real | skill `openirp-run`, si el cambio es visible | recorrido descrito |

Si `openirp_dev` cambió: evidencia de `openirp-migracion` (respaldo, restauración y conteos).

## 2. Evidencias

- Carpeta `artifacts/<entrega>/` (nombre kebab-case con fecha `YYYYMMDD` cuando aplique): TRX, logs, `verificacion.md`.
- Capturas **solo si son necesarias**, en `artifacts/<entrega>/evidencias/`. Datos sintéticos únicamente.
- `artifacts/` está ignorado por Git: es evidencia local.

## 3. Documentación (en español, tono factual)

1. **Guía específica** en `OpenIRP_Documentacion/iteraciones/IteracionNN_<Tema>.md` (dos dígitos) o `OpenIRP_Documentacion/entregas/<Tema>_<YYYY-MM-DD>.md`, enlazada en `OpenIRP_Documentacion/README.md`: alcance, contratos/endpoints, permisos, controles, verificación con cifras, archivos tocados, límites/pendientes, uso.
2. **`Bitacora_Desarrollo_OpenIRP.md`**: nueva sección `## <n+1>. <Título> (<YYYY-MM-DD>)` al final, 1–3 párrafos breves + enlace a la guía. Leer la última sección para continuar la numeración.
3. **`OpenIRP_Planificacion_Integral.md`**: nueva sección numerada al final con el mismo resumen y la trazabilidad respecto de la planificación.
4. **`frontend/Frontend_Local.md`**: si cambió el frontend, sección `## <Entrega> (<fecha>)`.
5. **`README.md`**: solo si cambia cómo se usa/ejecuta el proyecto o un hito visible.
6. **`Estado_Proyecto.md`** (siempre): actualizar Estado rápido, Pendientes, Errores conocidos (síntoma/causa/solución) y agregar una línea al Registro de sesiones.
7. Si cambian rutas API: `operacion/Swagger_Local.md` si corresponde.

No reescribir secciones históricas: agregar correcciones como nuevas entradas.

## 4. Grafo de código

```powershell
graphify update .
graphify export html
```

Además, reindexar codebase-memory si hubo cambios estructurales relevantes (`index_repository`).

## 5. Git

No hacer commit, push ni merge sin solicitud explícita. Si se pide: rama de feature, revisar el índice (sin `.openirp-data/`, `artifacts/`, `.env`, dumps, `Registro_Administrador_OpenIRP.md`), commits separados API / web / docs con mensajes `feat(api|web): …` o `docs: …` en español.

## 6. Informe final al usuario

Breve: qué cambió, cifras de verificación, ruta de evidencias, qué debe hacer para verlo (p. ej. reiniciar API, Ctrl+F5) y pendientes explícitos.
