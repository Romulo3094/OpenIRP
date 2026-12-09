# Mejoras de usabilidad, flujo guiado y mantenedores · 2026-12-07

Implementación local sobre feature/openirp-frontend. Se revisó primero la bitácora (§61–64) y se preservaron las modificaciones anteriores. Las seis iteraciones autorizadas se implementaron y comprobaron. Esta entrega incorpora además el bloqueo de acceso comunicado durante el desarrollo.

## 1. Guardado y sesión

- CIA admite confirmar los mismos valores con un motivo válido. Contexto operativo tenía el mismo bloqueo y se corrigió también. Desconocido sigue siendo null; no se inventa ausencia de impacto ni se completa la clasificación por guardar un motivo.
- La sesión tiene 30 minutos de inactividad y un máximo absoluto de ocho horas. Renovación explícita por actividad reciente de teclado, puntero o formulario, con la pestaña visible; las lecturas y sondeos no renuevan. Se conserva validación de cuenta/security stamp en cada solicitud, CSRF, cookies HttpOnly/Secure/SameSite y permisos de organización.
- Aviso cuando quedan menos de dos minutos; botón para continuar. El logout espera cualquier renovación pendiente y bloquea renovaciones nuevas antes de cerrar la sesión.
- Configuración: Session:IdleMinutes (5–120, predeterminado 30), Session:AbsoluteHours (1–24, predeterminado 8). No se agrega un mantenedor web de esta política de seguridad.
- Recuperación explícita de campos en memoria para registro de incidente y evaluaciones CIA, contexto, criticidad y severidad. Está vinculada a cuenta, organización y ruta del incidente; no reenvía comandos y debe revisarse antes de guardar. No guarda contraseñas, archivos ni almacenamiento persistente del navegador. Una recarga completa pierde ese borrador; cerrar sesión voluntariamente o cambiar de cuenta/organización lo limpia.

## 2. Estados y acciones

Se incorporaron componentes de etiquetas con texto, símbolo y color para pendiente, en curso, completado/aprobado, revisión, omisión, cancelación/retiro, bloqueo/rechazo y desconocido. Incluye valores de severidad y de disponibilidad. Un estado nuevo sin correspondencia usa tratamiento neutral, en vez de aparentar éxito. Omitido y completado tienen tratamientos diferentes.

Las acciones del detalle se agrupan en Evaluar, Responder, Resolver y cerrar y Administrar el registro. Las acciones técnicas y la leyenda son desplegables. Se mantienen los botones de la aplicación y sus listeners/autorizaciones existentes.

## 3. Recorrido del incidente

Registro → Activos → Capacidades → Impacto CIA → Contexto → Criticidad → Severidad → Respuesta y tareas → Evidencias → IA supervisada (opcional) → Resolución → Riesgo residual → Cierre.

Cada etapa muestra su estado y el paso actual. Anterior y Siguiente navegan sin ejecutar transiciones. Guardar y continuar avanza solo después de un guardado confirmado, con aumento de revisión del mismo incidente y sección; Guardar conserva la sección. El acceso a respuesta urgente sigue disponible, sujeto a las reglas de la API.

Las etapas consultivas usan Por revisar cuando no hay un diagnóstico suficiente en la consulta actual. Visitar una pantalla no certifica su finalización. Una evaluación parcial puede continuar mostrando Pendiente. El enlace del incidente conserva el acceso a su resumen; no se implementó historial nativo por subpantalla.

En móvil el recorrido precede al detalle y usa una lista horizontal de pasos para no desplazar todo el formulario con trece tarjetas verticales. Se conservan nombre accesible, foco y selección del paso.

## 4. Tareas y cierre

La ejecución ofrece Tarea anterior, Tarea siguiente y Ver tarea sugerida. Las instrucciones y acciones se despliegan por tarea, manteniendo evidencia, aprobaciones, omisiones, excepciones y asistencia contextual. La sugerencia considera orden/dependencias; no autoriza trabajo ni considera que una omisión demuestre el cumplimiento de un predecesor.

Se detectó y corrigió una duplicación al cambiar de tarea directamente: se comprobó en navegador que avanzar y volver mantiene dos filas para una ejecución de dos tareas. El recorrido final conserva resolución → riesgo residual → decisión de cierre y las comprobaciones del servidor, incluidas las de alta severidad.

## 5. Mantenedores

| Rol/ámbito | Operaciones |
|---|---|
| Plataforma | Categorías de incidentes y catálogo de capacidades: crear, editar y activar/desactivar. |
| Plataforma | Estado de cuenta existente por ID: activar/desactivar con confirmación; conserva el bloqueo del último administrador. No ofrece directorio global ni registro público. |
| Plataforma | Autoría de playbooks públicos reutilizando el editor, revisión, publicación, versiones y retiro existentes. El alcance público se anuncia explícitamente. |
| ORG_ADMIN local | Crear/editar/retirar activos y configurar disponibilidad/notas de capacidades de su organización. |
| Miembros lectores | Consulta del inventario autorizado, sin botones de escritura. |
| Administración existente | Acceso a alta de organizaciones con primer administrador y administración de membresías, sin duplicar esos formularios. |

Los mantenedores validan ámbito, paginación y recibos de escritura. Una revisión/resultado incierto no se reenvía automáticamente: se conservan campos y se exige consultar antes de intentar guardar de nuevo. Los catálogos y retiros conservan referencias históricas; no se añade borrado físico. Los estados internos, matriz de severidad y transiciones no se convierten en catálogos editables libremente.

## 6. Bloqueo «Comprobando tu sesión»

El gateway habitual servía el app.js nuevo, pero devolvía 404 para módulos recién incorporados. El módulo de acceso nunca se inicializaba. Se agregó boot.js como entrada pequeña y estable: un fallo de importación o una comprobación inicial estancada muestran una región de error con Reintentar carga. El arranque tiene un límite de 20 segundos para abandonar la espera silenciosa.

Start-LocalWebDebug.ps1 ahora comprueba los recursos y la fecha del servidor en ejecución. Si pertenecen al mismo workspace pero están desactualizados, reinicia ese gateway; si el puerto pertenece a otro servicio, lo conserva. Se recuperó el frontend habitual. Al quedar la API sin servicio durante la recuperación, se levantó con Start-LocalApi.ps1 -NoBrowser, sin bootstrap ni migraciones, conservando .openirp-data/evidence.

La comprobación real posterior mostró checking oculto, formulario de login visible y sin mensaje de error. /api/organizations devuelve 401 al cliente anónimo por el gateway, como corresponde; no se usaron credenciales reales. Los servicios habituales quedaron disponibles en https://localhost:7743 y https://localhost:7744. Los PID/logs de los lanzadores quedan bajo artifacts/ux-flow-20261207/; para volver a iniciar otro perfil F5 deben liberarse los puertos de las instancias actuales.

## 7. Verificación

- Release: cero errores y advertencias.
- Frontend: 236 pruebas aprobadas y comprobación de sintaxis correcta. Incluye CIA/contexto sin cambios, orden de tareas, recuperación entre ámbitos, renovación/logout, arranque fallido y timeout. La autoría pública conserva los límites de tamaño de la privada (1 MB por borrador), rechaza exceso y consultas no admitidas.
- PostgreSQL 17 desechable: 52 pruebas seleccionadas de sesión, CIA, inventario/publicación/visualización y 73 de workflow/diagnóstico de cierre. Cinco casos de sesión se repitieron tras el ajuste final del validador: todos correctos. Son 125 casos seleccionados, más esa repetición, no toda la suite de API.
- Navegador sintético: registro; CIA sin cambiar selectores (revisión 1→2) y continuación a Contexto; alta de activo; cambio de disponibilidad de respaldos; alta de categoría global; guardado de borrador público; navegación tarea a tarea; cambio a organización Viewer sin botones de edición ni datos ajenos; móvil a 390×844 sin desbordamiento del documento. El contenedor interno de pasos se desplaza horizontalmente de forma intencional.
- Renovaciones reales POST /api/auth/session/activity respondieron 200 durante el trabajo del navegador; los relojes de prueba verificaron inactividad, máximo absoluto y revocación.
- Los servidores, almacenamiento y PostgreSQL de QA se retiraron. El snapshot de la base habitual permaneció idéntico antes/después de la prueba aislada. No se agregaron migraciones ni registros de negocio reales. Al cierre Docker Desktop dejó de responder y los contenedores habituales quedaron detenidos; se restableció el servicio y se arrancaron únicamente los dos contenedores existentes de OpenIRP, conservando sus volúmenes. El mapa local AST/HTML se actualizó; su visualización usa comunidades agregadas por superar los 5.000 nodos.
- Se preservaron permisos, archivos privados, trabajo local y el modelo de IA local sin razonamiento. No se hizo commit, push ni merge.

La muestra de contraste de las ocho paletas está registrada en contrast.json. No es una certificación WCAG completa ni una prueba con todos los lectores de pantalla. Las capturas intermedias se conservan como trazabilidad y se diferencian de las finales en la galería.

## 8. Archivos y evidencias

- API: Program.cs; nuevo Controllers/SessionController.cs; nuevo IntegrationTests/SessionExperienceTests.cs.
- Frontend: nuevos boot.js, workbench.js, maintenance.js y session-activity.js; ux.js/ux.css; app.js; index.html; server.mjs; formularios CIA/contexto y vista de ejecución; editor/contratos de borradores; package.json y pruebas.
- Arranque: ci/Start-LocalWebDebug.ps1.
- Documentación: esta guía, Bitacora_Desarrollo_OpenIRP.md, OpenIRP_Planificacion_Integral.md y Frontend_Local.md.
- Evidencias: artifacts/ux-flow-20261207/, incluidas capturas, TRX, logs y galeria.html; copias previas en before/. Estos artefactos son locales e ignorados por Git.

## 9. Uso de la entrega

1. Abrir https://localhost:7744 y recargar con Ctrl+F5 para reemplazar el arranque anterior.
2. Iniciar sesión y seleccionar una organización. Mantenedores muestra las operaciones autorizadas por el rol.
3. Registrar/abrir un incidente y avanzar por el recorrido. Elegir Guardar para permanecer o Guardar y continuar para pasar al siguiente paso después de confirmar.
4. En una ejecución, revisar una tarea a la vez y completar sus requisitos reales.
5. Resolver, evaluar el riesgo residual y decidir el cierre con los permisos correspondientes.

Si se inicia desde cero: ./ci/Start-LocalApi.ps1 -NoBrowser y ./ci/Start-LocalWeb.ps1 -NoBrowser, en terminales separadas. Si ya hay instancias ejecutándose, usar esas instancias o detenerlas antes de iniciar un perfil nuevo. Una base ya migrada no necesita ninguna migración nueva por esta entrega.
