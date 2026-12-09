# Correcciones UX/UI de OpenIRP · 2026-11-20

Se implementó una entrega transversal local sobre `feature/openirp-frontend`, preservando los cambios que existían antes de esta tarea. No se hicieron commit, push ni merge. La auditoría original se conserva como evidencia histórica; esta entrega registra cambios posteriores.

## Resultado por hallazgo

| Hallazgo | Corrección aplicada y alcance |
|---|---|
| UX-01 | Controles compartidos para formularios estáticos y dinámicos; selectores de 45 px y áreas de texto de al menos 100 px en la muestra medida. Botones ordinarios con objetivo mínimo de 44 px. |
| UX-02 | Estado, severidad, responsable y categoría antes de las acciones; siguiente acción explícita y acciones completas en sección plegable. |
| UX-03 | Navegación interna persistente, evaluación por secciones y retorno al mismo incidente. Enlace copiable del caso que revalida sesión/organización al recargar. **Pendiente:** historial nativo Atrás/Adelante por subpantalla; el enlace actual identifica el caso y restaura su resumen. |
| UX-04 | Etiquetas aditivas de categoría y responsable en lecturas y recibos de escritura; nombre de versión en ejecuciones y correo permitido en tareas. Copiado de ID propio y de miembros ya autorizados; incorporación explica cómo obtenerlo. Se mantiene el alta por ID, sin búsqueda global por correo ni invitaciones. |
| UX-05 | Tras una generación o decisión confirmada, se consultan historial y detalle autorizado. El historial no habilita decisiones por sí solo. Si falla la relectura se conserva el recibo y se bloquea el reenvío hasta actualizar. |
| UX-06 | La conversión confirmada ofrece Abrir borrador privado y utiliza el editor existente en la organización actual. |
| UX-07 | Recorrido visible Resolución/requisitos → Riesgo residual → Decisión de cierre, requisitos con accesos directos y diagnóstico completo plegable. La transición empieza sin destino seleccionado. No se fusionan autorizaciones ni se ejecutan transiciones automáticas. |
| UX-08 | Avisos de retirada/seguridad en ámbar con texto explícito; cancelaciones destructivas distinguidas de las decisiones ordinarias. |
| UX-09 | Nombre de guía, conteo/progreso de tareas y acciones de avance identificables. Asistencia y decisiones adicionales se agrupan; las dependencias y aprobaciones siguen controladas por la API. Omitir una tarea cuenta en el progreso informativo y no certifica suficiencia. |
| UX-10 | Pasos plegables, resumen por código/fase/posición, subir/bajar con teclado, selectores de referencias, guardado accesible y errores locales de paso asociados al campo. Comparación con instrucciones originales de IA solo si coincide exactamente el contexto consultado. **Pendiente:** comparación completa entre versiones y asociación por fila de todos los errores globales/dependencias del servidor. |
| UX-11 | Cabecera móvil compacta y metadatos antes del menú en el resumen. Sin desbordamiento horizontal en muestras de 320/390 px. El estado se midió a 587 px en 390 y 643 px en 320, antes de añadir el control final de copiado de ID. Son medidas de esa revisión, no una medición de toda pantalla posible. |
| UX-12 | Traducción de roles, estados de tareas/conteos y valores de entrada de IA; se mantienen códigos en contratos y detalles técnicos. **Pendiente:** inventario completo de mensajes técnicos de todas las rutas excepcionales. |
| UX-13 | Búsqueda por título y estado en la página de incidentes; búsqueda por título en páginas de playbooks. El alcance visible indica que no consulta otras páginas. Reinicio de filtros al cambiar de organización; capacidades en cuadrícula adaptable. |
| UX-14 | Ayudas asociadas para país y contraseña inicial; mostrar/ocultar contraseña con estado accesible. Las ayudas quedan fuera de la etiqueta para no alterar el nombre accesible del campo. |
| UX-15 | Enlace Saltar al contenido, foco visible, navegación con nombres/estado y regiones de estado vacías conservadas. **Pendiente:** lector de pantalla, zoom 200/400 %, revisión WCAG completa y matriz de teclado en todos los flujos. No se declara certificación de accesibilidad. |
| UX-16 | Avisos vacíos sin franja decorativa; paginadores de IA y evidencias sin utilidad inmediata se ocultan. Los controles vuelven a aparecer cuando hay más páginas. |
| UX-17 | Anchos de lectura/formulario, diagnóstico e historial plegables y separación de detalles técnicos. **Pendiente:** presentación uniforme de autores reconocibles y comparación expandible de cada tipo de evento histórico. |
| UX-18 | Correo de la cuenta y rol de la organización activa en cabecera; cambio probado de administrador a lector. La API solo devuelve roles propios de organizaciones activas. Esto informa la interfaz; no sustituye autorización del servidor. |

## Validación verificable

- Compilación Release de la solución: 0 errores, 0 advertencias. Compilación posterior del proyecto de integración: 0 errores/advertencias.
- Frontend: **215/215** pruebas y comprobación de sintaxis. Incluye relectura de IA, fallo después de recibo confirmado, respuesta tardía tras cambio de organización, enlaces limitados a identificadores y localización de errores de paso.
- PostgreSQL 17 desechable: **38/38** pruebas, sin omisiones. Incluye las tres nuevas pruebas de visualización/aislamiento, regresiones de conversión de propuestas y asignación de incidentes. Resultado TRX en `artifacts/ux-ui-fixes/tests/context-tests.trx`.
- Dos sesiones aisladas de API/gateway/PostgreSQL. Se aplicaron migraciones exclusivamente al clúster temporal; no se añadió migración para estas etiquetas.
- Navegador: acceso, metadatos de incidente, navegación, consulta y decisión humana de resumen local, tareas/progreso, requisitos de cierre, campos de evidencia, seguridad, editor/guardado, filtros, cambio a lector y ayudas de creación de organización.
- Consulta real a qwen3:4b-instruct: resultado válido en **11,8 s**, revisión humana aceptada sin reabrir historial. Se mantuvo `think=false`. La revisión no autorizó cierre, publicación ni ejecución.
- Editor: guardado de segundo paso y dependencia por selección, confirmado como revisión 2 en la primera sesión temporal.
- Recarga de enlace de incidente verificada con sesión vigente. La validación de permiso ajeno usa pruebas de API; no se afirma una prueba visual de todas las combinaciones de Atrás/Adelante.
- Los últimos controles de copiado de ID y la asociación de errores por paso se comprobaron mediante sintaxis/pruebas de comportamiento; no están incluidos en las capturas previas de la sesión visual.

No se repitieron todos los recorridos de la API ni la matriz completa de roles, ficheros binarios, alta severidad y doble aprobación. Las reglas del servidor se conservaron; los 38 casos seleccionados no sustituyen toda la suite del repositorio.

## Evidencias y archivos

[Galería de esta entrega](../../artifacts/ux-ui-fixes/galeria.html) · [Galería anterior](../../artifacts/ux-ui-audit-20261120/galeria.html). Las nueve capturas están en `artifacts/ux-ui-fixes/evidencias/`, con manifiesto SHA-256. Son locales e ignoradas por Git; conservar esa carpeta junto con el informe.

Frontend: `ux.js`, `ux.css`, `app.js`, `index.html`, `incident-view.js`, `incident-ai.js`, `incident-ai-view.js`, `incident-execution-view.js`, `execution-controls-view.js`, vistas de workflow/riesgo/cierre, `playbook-draft-view.js`, `playbook-drafts.js`, `administration-view.js`, `server.mjs`, `package.json` y `test/ux.test.mjs`.

API: contratos `IIncidentService`, `IExecutionService`, `IIdentityAdministration`; servicios `IncidentService`, `IncidentExecutionService`, `IncidentExecutionReadService` e `IdentityAdministration`; nuevas regresiones en `UxDisplayTests.cs`. Las etiquetas se resuelven dentro del ámbito ya autorizado y las transacciones existentes.

Copias de los archivos previos a esta entrega: `artifacts/ux-ui-fixes/before/`. Los cambios anteriores de catálogo e IA, la documentación, el archivo privado de administración y el bloqueo de Word no se descartaron.

## Para probar en la instalación habitual

1. Reiniciar la API local para cargar los campos aditivos de visualización.
2. Reiniciar el gateway web con `ci/Start-LocalWeb.ps1 -NoBrowser`: incorpora los recursos permitidos `/ux.js` y `/ux.css`.
3. Recargar el navegador. Comprobar selección de organización, cuenta/rol y un incidente existente. Ninguna migración nueva es necesaria por estas correcciones.

Los servidores de QA se cerraron y no se dejaron conectados a la base habitual. No se detuvo el depurador del usuario ni se configuraron permisos globales nuevos.
