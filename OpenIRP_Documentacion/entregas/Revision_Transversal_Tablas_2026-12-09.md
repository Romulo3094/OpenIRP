# Revisión transversal de tablas · 2026-12-09

**COMPLETADO dentro del inventario de 11 variantes de tabla.** Solicitud: revisar las demás tablas después de la corrección del panorama y aplicar la nueva regla de AGENTS.md. Operador: Codex. Rama master local; cambios anteriores de código, documentación y Word preservados. Sin publicación GitHub, datos de negocio modificados ni reinicios habituales.

## Inventario y resultados

Se buscaron definiciones HTML, creación mediante createElement/helpers, roles de tabla/cuadrícula y consumidores de paginación en todo public/. Dos tablas estáticas y tres generadores producen las once variantes siguientes. No se contabilizan como tablas los formularios o listas de tarjetas por tener una clase cuyo nombre contenga table.

| Variante | Paginación y alcance | Verificación | Resultado |
| --- | --- | --- | --- |
| Inicio · Panorama de incidentes | Servidor:5/10/25/50/100, totales de consulta | E2E app.spec: navegación, filtros/totales, scroll, móvil; regresiones unitarias | Verificado; conserva la entrega anterior y usa CSS común |
| Incidentes · Listado | Servidor:5/10/25/50/100; rango cargado, sin inventar total | E2E tables.spec: ida/vuelta, tamaño, filtro, 503, vacío, scroll y móvil | Corregido |
| Mantenedores · Activos | Servidor:5/10/25/50/100; búsqueda local de página | E2E:12 activos; navegación, filtro retenido, carga controlada, 503/reintento, vacío, cabecera y móvil/etiquetas | Corregido |
| Mantenedores · Capacidades de organización | Servidor:5/10/25/50/100; búsqueda local de página | E2E:8 capacidades; mismos estados y controles que activos | Corregido |
| Mantenedores · Categorías de incidentes | Servidor:5/10/25/50/100; ámbito plataforma | E2E:9 categorías con PLATFORM_ADMIN sintético; mismos estados/controles | Corregido |
| Mantenedores · Catálogo de capacidades | Servidor:5/10/25/50/100; ámbito plataforma | E2E:8 capacidades con PLATFORM_ADMIN sintético; mismos estados/controles | Corregido |
| Comparación de versiones de playbook | Local:5/10/25/50/100 sobre diferencias ya autorizadas | E2E:15 diferencias, navegación/tamaño/cabecera/móvil/teclado; rama sin diferencias revisada en código | Corregido |
| Informe HTML · Datos del incidente | Documento completo; sin paginador interactivo | Exportación real sintética, caption, región accesible, ancho móvil y CSS print; escape unitario | Corregido |
| Informe HTML · Cronología | Documento hasta 500 eventos; aviso de truncamiento conservado | Mismas comprobaciones del informe; tabla con eventos, cabecera de impresión y estado vacío unitario | Corregido |
| Informe HTML · Evidencias autorizadas | Documento hasta 500 registros autorizados; sin bytes | E2E de sección vacía, caption/región/móvil/print; controles de autorización y escape unitarios existentes | Corregido |
| Informe HTML · Ejecuciones | Documento hasta 100 ejecuciones; aviso de truncamiento conservado | E2E de sección vacía, caption/región/móvil/print; estado vacío unitario | Corregido |

El inventario legible por máquina está en artifacts/tablas-transversal-20261209/inventario-tablas.json. No quedaron variantes de tabla del inventario sin revisar. Se distinguen comprobaciones de navegador, pruebas unitarias e inspección de código; esto no equivale a certificar todos los flujos del frontend.

## Correcciones compartidas

- Listado Incidentes y los cuatro mantenedores permiten 5/10/25/50/100, con cinco por defecto; cambio de tamaño vuelve a página1. Las continuaciones usan el límite vigente. El listado de Incidentes mantiene su orden por identificador y sus filtros locales.
- El control accesible de tamaño y el texto de página/rango se comparten desde home.js. El panorama mantiene sus indicadores globales. Listados sin total en su API muestran rango y página cargados, sin inventar total de registros.
- Todas las tablas interactivas usan scroll contenido, cabeceras opacas con orden de capas y sin espacio vertical que muestre filas por encima. Mantenedores añade región accesible por teclado, encabezados scope=col y mensajes de vacío/sin coincidencias.
- Los mantenedores preservan búsqueda local al cambiar página/tamaño, la limpian al cambiar de mantenedor/contexto y ofrecen Reintentar listado ante consulta fallida. Durante carga se retira el contenido anterior y no se habilitan operaciones con esos datos.
- La comparación pagina únicamente las diferencias ya calculadas desde snapshots autorizados; no modifica versiones ni obtiene datos ajenos para rellenar páginas. Mantiene Antes/Después y el mensaje explícito sin diferencias.
- Los estados y severidades no se parten en palabras en móvil. La columna de estado de mantenedores reserva ancho y el excedente queda dentro del scroll horizontal.
- Las cuatro tablas exportables tienen caption y regiones accesibles, scroll horizontal en móvil y estado vacío. La impresión conserva todos los registros de su snapshot autorizado, repite cabeceras y elimina la restricción horizontal. Se conservan avisos de truncamiento500/100, escape de texto y CSP; no se añade JavaScript al informe.

## Listados relacionados que no son tablas

También se contrastaron las conexiones y límites de paginación de playbooks publicados/borradores, catálogos de selección, ejecuciones, evidencias, historial/fuentes de IA e invitaciones. Son listas o tarjetas con contratos de 50/100, o cursores de revisión/número: sus continuaciones corresponden a sus consultas y conservan validadores y controles de carga. Se revisaron por código y regresiones existentes; no se realizó un recorrido visual nuevo de cada lista de tarjetas ni se les impuso un paginador de tabla. Esta entrega no es una auditoría completa de todos los componentes del frontend.

## Validación verificable

1. npm run check correcto, incluido el archivo E2E nuevo; **259/259** frontend, cinco pruebas nuevas, cero fallidas/omitidas. Casos nuevos: límite y aislamiento de páginas, cuatro variantes de mantenedores, descripción de página y estructura/escape/vacíos de las cuatro tablas imprimibles.
2. **14/14 recorridos Chromium**, sin omisiones. Diez existentes y cuatro nuevos cubren las once variantes. Fixture nueva con 51 incidentes, 12 activos, 9 categorías, 8 capacidades y 15 diferencias de versiones; solo datos sintéticos en PostgreSQL/API/gateway desechables. Se simularon503 y respuestas vacías dentro de esa fixture para comprobar estados de interfaz; las consultas normales usan la API real temporal. No se usó openirp_dev para pruebas.
3. La primera pasada fue 13/14 por un test que recargaba antes de confirmar logout al cambiar al administrador de plataforma sintético. Se agregó espera al formulario de acceso; segunda pasada 14/14. La inspección visual detectó etiquetas partidas: corregido CSS y repetidos 14/14 con aserciones de nowrap en las cuatro variantes móviles. Se conservan los tres intentos.
4. Revisor independiente gpt-6.1-sol: aprobación estática sin hallazgos relevantes, incluido el ajuste final de estados. No ejecutó pruebas ni accedió a datos. Las cifras anteriores pertenecen al runner de Codex.
5. Cinco capturas finales guardadas bajo evidencias/ de la fixture; las tres adicionales de mantenedor móvil, comparación con scroll e informe móvil se inspeccionaron visualmente. Las dos del panorama amplían la evidencia previa. No se capturaron datos del usuario.
6. Sin C# nuevo, compilación .NET ni suite API nueva; el runner usó -SkipBuild con el Release existente. No se aplicaron migraciones a la base habitual. Se preservaron sus contenedores/servicios y se retiraron los recursos de prueba.

No hay certificación WCAG, lector de pantalla o impresión física. Se comprobó móvil390px, reflujo320/640 en los recorridos existentes, foco y CSS de impresión emulado en Chromium. Los permisos y cálculos siguen perteneciendo a la API; PLATFORM_ADMIN no adquiere acceso a incidentes de tenants por esta corrección.

## Archivos y evidencia

Frontend: public/home.js, incidents.js, incident-view.js, maintenance.js, change-comparison.js, incident-report.js y ux.css. Pruebas: test/table-review.test.mjs y e2e/specs/tables.spec.mjs; package.json registra su sintaxis. ci/Test-Browser.ps1 amplía exclusivamente la fixture sintética. No hay dependencias nuevas ni archivos públicos/rutas nuevos que requieran reiniciar el gateway.

Manifiesto y hashes: artifacts/tablas-transversal-20261209/verification.json. Inventario y revisión independiente en la misma carpeta. Resultado final de navegador: artifacts/browser-6ca203dbcf104ac9b216479f48184277/browser-results.json; capturas en evidencias/. Artefactos excluidos de Git.

Para verlo, conserva cualquier formulario pendiente y recarga con Ctrl+F5. Abre Incidentes o Mantenedores para elegir cantidad; en la comparación usa Diferencias por página. Los informes conservan su función de documento imprimible completo dentro de los límites autorizados.
