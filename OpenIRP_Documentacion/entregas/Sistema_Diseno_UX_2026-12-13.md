# Sistema de diseño y consistencia UX/UI del frontend (2026-12-13)

**Agente:** Claude Code · **Alcance:** `apps/web/public` (CSS, `index.html` y capa de presentación de seis módulos JS). Sin cambios de lógica de negocio, contratos de API, permisos ni manejo de estados críticos.

## 1. Diagnóstico de partida

| Categoría | Hallazgo | Prioridad |
| --- | --- | --- |
| Sistema de diseño | 11 variables CSS frente a ~189 colores hexadecimales literales; 13 radios distintos; `.nav-current` definido en `home.css` e `incidents.css` con colores distintos (ganaba el segundo) | Alto |
| Tipografía | 20 tamaños de letra distintos y 31 usos de 8–11 px (cabeceras de tabla, etiquetas, pies) | Alto |
| Navegación | Las pestañas de Mantenedores no indicaban cuál estaba activa | Alto |
| Feedback | Sin variante de botón para acciones destructivas en la mayoría de los casos («Revocar invitación» sin estilo); errores de invitaciones acumulados sin `role="alert"` | Medio |
| Estados | `button:disabled` con `cursor:wait` aunque no hubiera carga; dos anillos de foco (`#397cce` y `#245baf`) y cobertura parcial (sin `select`, `textarea`, `summary`) | Medio |
| Consistencia | Dos estilos de insignia (estado en píldora con borde; severidad rectangular de 10 px); paginación «Anterior/Siguiente» en Inicio y listado frente a «Página anterior/siguiente» en el resto | Medio |
| Iconografía | Glifos Unicode (▦ ▤ ▥ ⚙ ◷ ▶ ◈ ↷ ↗ → ✓) con render dependiente de la fuente; flechas «← / →» dentro del nombre accesible de botones | Bajo |
| Contraste | Placeholder `#787e87` sobre blanco: 4,09:1 (< 4,5) | Bajo |

No se modificaron, por afectar el control de navegación o el contrato de estados: los 20 `window.confirm` de cambios sin guardar y la búsqueda de Mantenedores limitada a la página cargada.

## 2. Cambios aplicados

### Fase 1 · Tokens de diseño (`styles.css :root`)

- Color: `--text`, `--muted`, `--primary`, `--primary-hover`, `--border`, `--border-subtle`, `--surface`, `--surface-muted`, `--focus`, `--focus-ring`, `--danger`, `--danger-text`, `--danger-bg`, `--danger-bg-hover`, `--warning`.
- Tipografía: `--fs-xs` 12 px, `--fs-sm` 13, `--fs-md` 14, `--fs-lg` 16, `--fs-xl` 22, `--fs-2xl` 30.
- Radios: `--radius-sm` 6 px, `--radius` 8, `--radius-lg` 12, `--radius-pill` 999 (los 13 radios en px quedan en 4 tokens; `50%` se conserva en círculos).
- `--control-height` y `--space` se trasladaron desde `ux.css` a la única declaración `:root`.
- 45 colores literales repetidos reemplazados por tokens (21 `#dce0e7`, 11 de foco, 6 de texto, 4 primarios, 2 de peligro y 1 de borde).
- 28 tamaños de 8–11 px elevados a `--fs-xs` (12 px). Excepción deliberada: `.help-icon` (círculo de 17 px con «?»).
- `.nav-current` de `home.css` ya no declara fondo, borde ni color: el estado activo del menú lo define solo `incidents.css`, como se veía hasta ahora.

Los *breakpoints* (650, 760, 900, 1150 y 1600 px) no se unificaron: CSS no admite variables en `@media` y moverlos cambiaría el diseño de pantallas ya validadas.

### Fase 2 · Componentes

- **Peligro:** se reutilizó la clase existente `.ux-danger` (antes solo en cancelaciones de ejecución), ahora con *hover* y tokens. Aplicada a «Retirar evidencia» (botón y envío del formulario en modo retiro), «Revocar invitación», «Quitar paso/dependencia» del borrador y «Rechazar» en controles de ejecución.
- **Deshabilitado:** `cursor:not-allowed`; `cursor:progress` solo dentro de un contenedor con `aria-busy="true"`.
- **Foco:** un anillo único `var(--focus-ring)` con desplazamiento de 3 px para `button`, `a`, `input`, `select`, `textarea`, `summary` y elementos con `tabindex` ≥ 0. Los elementos enfocados por programa (`tabindex="-1"`) conservan su comportamiento.
- **Insignias:** `.severity-badge` adopta la forma de `.status-badge` (píldora, borde, 12 px, peso 650). Contraste del texto entre 4,84 y 6,7:1. En modo de alto contraste ambas tienen borde `CanvasText`.
- **Pestañas de Mantenedores:** la pestaña del mantenedor abierto recibe `aria-current="page"` y el mismo estilo que la navegación del flujo guiado; en alto contraste, contorno `Highlight`. Siguen siendo botones con el mismo nombre accesible.

### Fase 3 · Patrones e iconos

- **Paginación:** Inicio y listado de incidentes usan «Página anterior / Página siguiente», como el resto (se conservan los ID y «Más recientes / Más antiguos» del historial).
- **Errores de invitaciones:** cada revocación tiene un único mensaje `.field-error` con `role="alert"` que se reemplaza en lugar de acumularse; el error de carga del panel también se anuncia.
- **Iconos SVG:** sprite oculto con 17 símbolos en `index.html` (trazo de 2 px, `currentColor`, sin dependencias ni peticiones). `workbench.js` exporta `icon(name)` y `arrowLabel(button, label, direction)`. Se reemplazaron los glifos del menú (incluido Mantenedores, que no tenía icono), de las insignias de estado, de iniciar/cerrar sesión, del éxito y del estado vacío. Las flechas de «etapa anterior/siguiente» y «Tarea anterior/siguiente» son ahora iconos decorativos fuera del nombre accesible. Todos los iconos son `aria-hidden` y el significado lo lleva el texto. Compatible con la CSP (`<use href="#…">` es una referencia del mismo documento).
- **Placeholder:** `#6b7280` (4,83:1) en `input` y `textarea`.

## 3. Revisión transversal (regla del 2026-12-09)

| Patrón | Instancias revisadas | Resultado |
| --- | --- | --- |
| Botón destructivo | Retirar evidencia (botón y envío), Revocar invitación, Quitar paso/dependencia, Rechazar/Revocar excepción/Cancelar ejecución, Rechazar en IA, decisiones de cierre/riesgo y «Retirar esta versión» | Corregidos los cinco botones. Rechazar en IA es una decisión de revisión, no destructiva. Las decisiones de cierre, riesgo y versión son opciones de `select`: el envío no cambia de estilo |
| Botones «Descartar … y actualizar» | 13 botones de conflicto de revisión | Sin cambio: recuperan la versión del servidor y no eliminan datos |
| Paginación | 11 pares (Inicio, listado, playbooks, borradores, ejecuciones, catálogos de ejecución e IA, historial IA, evidencias, invitaciones, mantenedores, comparación) | Inicio y listado unificados; los demás ya cumplían |
| Insignias | Estado (tonos) y severidad en Inicio, listado, detalle y tareas | Unificadas |
| Foco | Reglas globales, `#home-view`, `.journey-step`, `.table-scroll`, selectores y editores | Todas usan `--focus`; desplazamientos específicos conservados |
| Glifos | `index.html`, `workbench.js`, `incident-execution-view.js`, `app.js` | Reemplazados. Las flechas «A → B» de dependencias y comparaciones son texto informativo y se conservan |
| Estado activo | Menú lateral, flujo guiado y pestañas de Mantenedores | Pestañas corregidas; el menú ya no tiene reglas en conflicto |

## 4. Verificación

Ver el *Registro de sesiones* de `Estado_Proyecto.md` (2026-12-13) para las cifras finales: sintaxis (`npm run check`), pruebas unitarias del frontend y recorridos Chromium sintéticos (`ci/Test-Browser.ps1`, PostgreSQL desechable, sin tocar `openirp_dev`). Copia previa de los CSS y de `index.html` en `artifacts/ux-sistema-diseno/antes/`.

## 5. Pendientes

- Quedan colores literales de uso único (~140) que no forman parte de la paleta repetida; migrarlos sin un rediseño no aporta consistencia.
- *Breakpoints* sin unificar (ver fase 1).
- Posición de los paginadores (arriba o abajo según la tabla) sin unificar.
- «Quitar paso/dependencia» sigue sin confirmación: el cambio solo afecta al borrador local y se puede descartar sin guardar.
- Validación con lector de pantalla y zoom nativo 200/400 % pendiente, como en el resto del frontend.

## 6. Segunda pasada: distribución de pantallas (2026-12-13)

A partir de tres capturas del usuario (filtros desordenados, recorrido poco guiado y tarjetas en la mitad del ancho) se capturaron las 18 vistas de la app en escritorio (1440 px) y móvil (390 px) con la fixture sintética (`artifacts/ux-layout-20261213/antes` y `despues`).

| Pantalla | Problema | Corrección |
| --- | --- | --- |
| Inicio · filtros | Campos de alturas distintas (49/44/40 px) y etiquetas desalineadas; botones mezclados con los campos | Cuadrícula de 4 columnas en escritorio (texto ocupa 2), controles de 44 px, casilla alineada y acciones a la derecha separadas por una línea; en móvil una columna y botones a todo el ancho |
| Recorrido del incidente (13 etapas) | Tarjetas en dos filas sin sentido de avance | Línea de flujo: círculos numerados unidos por un conector (verde tras una etapa completada, ✓ en las completadas, azul en la actual), nombre y estado en texto debajo. Cabe en una fila desde ~1.100 px; en pantallas estrechas se desplaza en horizontal y centra la etapa actual. El nombre accesible conserva «N. Etapa Estado» |
| Etapas con tarjetas (capacidades, activos, ejecuciones, playbooks, borradores, catálogos) | Sección limitada a 850 px: 2 columnas y mucho espacio vacío | La sección usa todo el ancho; las tarjetas se reparten en columnas de 320 px como mínimo. Formularios y avisos siguen limitados a 850 px y los párrafos a 90 caracteres para mantener la legibilidad |
| «Volver al incidente» del recorrido | Botón estirado a todo el ancho | Ancho natural |
| Evidencias / IA | «Registrar evidencia», «Registrar decisión» y «Guardar operación» sin estilo (letra del navegador) | Clase `primary`, como el resto de acciones principales |
| Ejecuciones | Título «Ejecuciones registradas» pegado a los botones | Margen superior |
| Administración | Encabezado y botón desalineados; botones de cada miembro apilados | Encabezado en una fila con el botón a la derecha; acciones del miembro en línea |
| Mantenedores | Buscador pegado a la barra de comandos y a todo el ancho | Separación y ancho máximo de 520 px |

Revisadas sin cambios necesarios: detalle, impacto, contexto, criticidad, severidad, IA, flujo, riesgo, cierre, listado de incidentes y playbooks (además de sus versiones móviles). Verificación: `npm run check`, 259/259 frontend y 14/14 Chromium sintéticos (`artifacts/browser-d6374f6f44b14e4da6d56c66662f4195`).

## 7. Tercera pasada: botones (2026-12-13)

Inventario automático de los botones visibles en 21 vistas (Inicio, 13 etapas, formularios de capacidad y evidencia, listado, playbooks, borradores, mantenedores y administración): 248 instancias antes y después, guardadas en `artifacts/ux-botones-20261213/btn-antes.json` y `btn-despues.json`.

| Hallazgo | Corrección |
| --- | --- |
| Cinco tamaños: secundarios 44 px y 12 px; principales 49–50 px y 13 px; «Copiar mi ID de cuenta» 32 px | Un solo tamaño para principales y secundarios: 44 px de alto, 13 px, peso 600, mismo radio. Después: 215 de 215 botones de acción con 44 px y 13 px |
| Recorrido: «Volver al incidente» en otra fila y «Ir a respuesta urgente» junto a anterior/siguiente | Dos grupos: a la izquierda los saltos (volver, urgencia) y a la derecha el avance del recorrido (← anterior, siguiente →). En móvil, el avance va primero y cada grupo en dos columnas |
| Seis formularios de evaluación con «Guardar …» y «Guardar y continuar» apilados, desalineados y ambos principales | Una fila de acciones separada por una línea: «Guardar …» (secundario, permanece en la sección) y «Guardar y continuar →» (principal, avanza) |
| «Guardar operación» y «Consultar modelo local» estirados a 760–820 px | Ancho natural; «Cerrar formulario» separado 12 px del envío |
| «Actualizar playbooks privados» y «Nuevo borrador» en filas distintas | Misma fila de acciones |
| «Volver» en Evidencias e IA no indicaba el destino | «Volver al detalle del incidente» o «Volver a la ejecución», según el destino real del botón |

Pendiente: en Evidencias, «Cerrar formulario» queda debajo de «Guardar operación» porque el envío está dentro del `fieldset` que se bloquea durante el guardado; moverlo cambiaría ese bloqueo. Los controles de ejecución, conflictos y cierre no aparecen con los datos de la fixture: se ajustan por la regla común, pero no se verificaron visualmente. Verificación: `npm run check`, 259/259 frontend y 14/14 Chromium (`artifacts/browser-5666c3c1229448dcb13d45ae37b2bf82`).

## 8. Cuarta pasada: creación y visualización de playbooks (2026-12-13)

**Editor de borradores** (`index.html`, `playbook-draft-view.js`, `playbooks.css`):

- Cuatro secciones numeradas en tarjetas: 1 Información general (título y categoría en una fila), 2 Pasos, 3 Dependencias y 4 Requisitos de capacidad, cada una con su explicación y el número de elementos («Pasos (2)»).
- Cada paso es una tarjeta plegable. El resumen muestra la posición en un círculo, el código, la fase y las condiciones marcadas. Código, posición y fase van en una fila, las instrucciones a todo el ancho y las tres casillas como opciones seleccionables.
- Al pie de cada fila, «Subir paso» y «Bajar paso» quedan a la izquierda y «Quitar …», en rojo, a la derecha, separado de las acciones de orden.
- Dependencias en una fila «predecesor → sucesor». Requisitos en una fila con capacidad, paso y nivel.
- Los botones «+ Añadir …» tienen borde punteado a todo el ancho, al final de cada sección. Las acciones de cierre de la versión quedan al pie, separadas por una línea.
- Se conservan los ID, los nombres de campo, la validación, los mensajes por fila, el guardado y la confirmación de salida.

**Visor de versiones** (`playbook-view.js`, compartido con la vista previa del borrador y la ejecución):

- Encabezado con el título, etiquetas (versión, fecha de publicación y alcance) y «Clonar como borrador privado» a la derecha. Los identificadores técnicos quedan plegados.
- El objetivo aparece destacado. Las instrucciones generales se muestran con un ancho de lectura de 85 caracteres.
- Los pasos forman una línea de tiempo numerada; cada condición (obligatorio, aprobación, evidencia) es una etiqueta, resaltada cuando aplica.
- Las dependencias se muestran como etiquetas «A → B» ordenadas por la posición del paso predecesor.
- Las capacidades requeridas indican el nivel (obligatoria o recomendada), el **nombre de la capacidad** y su alcance. El visor consulta el catálogo de capacidades solo para mostrar el nombre; si no puede, muestra el identificador como antes.
- En el detalle se ocultan la paginación y el buscador del listado, que antes quedaban encima de la versión. Las tarjetas del listado muestran el alcance como etiqueta y el ID en tipografía técnica.

Verificación: `npm run check`, 259/259 frontend, 14/14 Chromium (`artifacts/browser-e1f5e27c055c489f8705fd12d0aff2d0`), sin errores de consola en escritorio ni en móvil, y capturas en `artifacts/ux-playbooks-20261213/`. No verificado visualmente: la vista previa del playbook dentro de una ejecución (usa los mismos estilos) y un playbook con dependencias y capacidades (la fixture solo trae pasos).
