# Tabla de incidentes y paginación · 2026-12-09

**COMPLETADO.** Corrección local del Panorama de incidentes solicitado por el usuario. Se preservaron cambios previos de documentación/Word y los seis incidentes existentes. Sin commit, push, merge, nuevas dependencias, migraciones ni reinicios habituales.

## Problema y resultado

El panorama pedía siempre 50 elementos. Con seis resultados no había una página vecina: Anterior y Siguiente estaban deshabilitados correctamente, pero faltaban tamaño seleccionable y total de páginas. Ahora usa cinco por defecto y admite 5, 10, 25, 50 y 100, conservando los filtros. El rango muestra «Registros 1–5 de 6» y la cabecera «Página 1 de 2». Anterior y Siguiente usan el tamaño elegido y nextSkip del servidor; se deshabilitan en los extremos y durante carga.

El padding superior del contenedor dejaba ver filas por encima de la cabecera pegajosa. Se retiró el espacio vertical interior, conservando margen horizontal; cabecera opaca, orden de capas aislado y bordes separados evitan solapamiento visual. La corrección de estilos también alcanza el listado Incidentes; su paginación propia conserva el contrato anterior de 50. El selector nuevo pertenece al panorama de Inicio.

Cambiar tamaño vuelve a la primera página y mantiene filtros/orden. Buscar y limpiar filtros mantienen el tamaño elegido. Cambiar organización elimina filtros del ámbito anterior; cerrar sesión limpia también el tamaño. Una respuesta de una consulta anterior no reemplaza la actual ni expira una sesión nueva. El scroll vertical vuelve al inicio al cargar cada página. Los indicadores siguen representando todos los resultados de la consulta, no solo las filas visibles.

## Uso

1. Abre Inicio → Panorama de incidentes.
2. Selecciona Registros por página: 5, 10, 25, 50 o 100.
3. Usa Anterior/Siguiente y consulta página y rango total. Con seis resultados y tamaño 5 hay dos páginas; con tamaño 10 o superior solo una y los botones de límite se deshabilitan.
4. Aplica filtros si necesitas mostrar solo PRÁCTICA. Los descartados continúan disponibles al consultar Todos: esta entrega no elimina datos.

La pantalla habitual se recargó sin formularios pendientes y ya mostró «Página 1 de 2»/«Registros 1–5 de 6». Si otra pestaña sigue abierta con la versión previa, conserva cualquier borrador y pulsa Ctrl+F5. No es necesario reiniciar API, gateway o contenedores para estos archivos estáticos existentes.

## Archivos y decisiones

- public/home.js: tamaño explícito en estado, invalidación de respuestas y reinicio al cambiar tamaño.
- public/incident-search.js: envía y valida el límite seleccionado y su continuación.
- public/api.js: límite opcional de listado; conserva el predeterminado 50 para clientes existentes.
- public/app.js: página/rango totales, selector y retroceso según límite vigente.
- public/index.html: etiqueta explícita, selector y navegación accesible.
- public/ux.css: cabecera, contenedor y pie adaptables.
- test/home.test.mjs, test/incident-search.test.mjs y e2e/specs/app.spec.mjs: regresiones de tamaño, navegación, filtros, respuesta tardía, cabecera y móvil.

No cambia el backend ni sus permisos, rutas, aislamiento o máximo permitido de 100. No se carga toda la organización para paginar en el navegador. La preferencia queda en memoria de la sesión, sin almacenar datos de incidentes en el navegador.

## Verificación y límites

- Sintaxis web correcta y **254/254** pruebas frontend, cero fallidas/omitidas (seis nuevas).
- **10/10** recorridos Chromium en API/PostgreSQL/cuentas sintéticos desechables: tamaños, ida/vuelta, filtros/totales, último registro, reinicio de scroll, geometría/cobertura de cabecera, móvil 390, reflujo 320/640 y regresiones existentes. Fixture retirada al terminar.
- Primera ejecución: siete correctas y tres fallos por el nombre accesible ambiguo del selector. Se separaron etiqueta y control; segunda ejecución completa 10/10. Se conserva la evidencia de ambos intentos.
- Revisión independiente de gpt-6.1-sol: sin hallazgos relevantes confirmados, 14/14 focalizadas y confirmación del ajuste de etiqueta. Aprobación condicionada a navegador, cumplida en la segunda pasada.
- Dos capturas finales de datos sintéticos revisadas: escritorio con scroll y móvil con selector/pie. No se tomaron capturas de los datos del usuario.
- Sin compilación .NET, suite API ni migraciones: no cambió C#; el runner usó -SkipBuild y el Release local existente. No se ejecutaron pruebas de negocio contra openirp_dev ni se cambiaron sus registros. No certifica WCAG, lector de pantalla o zoom nativo.

## Evidencias locales

Manifiesto y hashes: artifacts/tabla-incidentes-20261209/verification.json. Pruebas y respaldo de archivos: esa misma carpeta. Revisión: revision-independiente.md. Fixture final: artifacts/browser-ee4c2570e9e14aa2b5bbe185728be319/browser-results.json. Capturas en su subcarpeta evidencias/: tabla-cabecera-desktop.png y tabla-paginador-movil.png. Todos estos artefactos están excluidos de Git.
