# Auditoría UX/UI y plan de corrección de OpenIRP

Fecha: 20 de noviembre de 2026. Estado: revisión ejecutada; plan pendiente de implementación.

## 1. Resultado principal

La aplicación permite completar el recorrido de un incidente hasta su cierre y publicar un playbook mediante revisión. La principal deuda de diseño está en la consistencia entre módulos y en la orientación del trabajo: IA y Evidencias presentan controles nativos sin el tratamiento visual de los demás formularios; el detalle del incidente concentra demasiadas acciones; la ejecución y el cierre exigen interpretar identificadores, estados y requisitos repartidos en varias vistas.

No hace falta reemplazar todo el diseño. Conviene conservar el acceso, la estructura general, la identidad visual y los patrones ya resueltos de formularios, y extenderlos de forma consistente. Las prioridades P1 de este informe afectan comprensión o continuidad del trabajo; no representan por sí mismas vulnerabilidades ni una certificación de incumplimiento normativo.

## 2. Entorno y método

- Código local: rama `feature/openirp-frontend`, base `3f84a4a`, con los cambios locales existentes. Se revisó la compilación Release disponible y el frontend del workspace.
- Aplicativo ejecutado: gateway HTTPS `https://localhost:8544`, API `https://localhost:8545`, PostgreSQL 17 desechable en `127.0.0.1:55443`. Base de pruebas: `openirp_test_front9admin`.
- Roles revisados: administrador de organización, lector al cambiar de organización y administrador de plataforma. Solo cuentas y datos sintéticos.
- IA: consulta real de propuesta sobre el playbook público de phishing, con Ollama local y `qwen3:4b-instruct` sin razonamiento. La interfaz registró un resultado válido en 9,6 segundos y se convirtió en un borrador privado de prueba.
- Evidencia: 22 capturas seleccionadas y 27 mediciones de estados/pantallas. Capturas solo para documentar diferencias o resultados relevantes.
- Tamaños: escritorio de 1920 px de ancho y muestras móviles de 390×844 y 320×800 CSS px. No se observó desbordamiento horizontal de página en las dos muestras móviles de IA; esto no demuestra que todos los módulos cumplan reflujo.
- Teclado: muestra de navegación con Tab y foco visible de 3 px en navegación. Hay landmarks y regiones de estado; no se encontró enlace visible de salto al contenido.
- Contraste: muestra de 34 elementos de texto con fondos CSS opacos en Playbooks; mínimo calculado 5,14:1, sin fallos en esa muestra. No cubre imágenes, todos los estados, opacidades ni cada pantalla.
- Integridad: se comparó el snapshot de la base habitual antes/después; quedó idéntico. Se cerraron únicamente los servidores y el contenedor propios de la auditoría.

Se usaron las [heurísticas de Nielsen](https://www.nngroup.com/articles/ten-usability-heuristics/) como referencia para jerarquía, consistencia, prevención de errores, visibilidad del estado y lenguaje. Para accesibilidad se tomó como referencia [WCAG 2.2](https://www.w3.org/TR/WCAG22/), con atención a contraste, teclado, foco, etiquetas, reflujo y tamaño de objetivos. Es una evaluación heurística con comprobaciones parciales, no una auditoría de conformidad completa.

El umbral AA de tamaño de objetivo contempla excepciones de espaciado y otras condiciones: un selector de 19 px de alto no demuestra por sí solo un fallo de 2.5.8. La recomendación de controles de al menos 44 px que aparece en este plan es una decisión ergonómica del sistema de diseño, no el mínimo AA general. Véase [la explicación oficial del criterio](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum).

## 3. Cobertura real de recorridos

| Área | Recorrido ejecutado | Resultado / alcance |
|---|---|---|
| Acceso | Enviar vacío, validación, inicio y cierre de sesión | Validación por campo y foco en el campo pendiente. Acceso visualmente consistente. |
| Inicio | Elegir organización, consultar indicadores y tabla | Operativo; aclara correctamente que los indicadores son de la página. |
| Incidente | Registrar → activo observado → CIA → contexto → criticidad → responsable → evaluación → respuesta → evidencia → resolución → aceptación de riesgo → cierre directo | Completado por UI: caso sintético cerrado en revisión 12. |
| Activos | Registrar una cuenta observada con criticidad media | Guardado; se conserva la observación y se distingue de la evaluación. No se ejecutó alta de inventario. |
| CIA, contexto y criticidad | Completar entradas y consultar severidad resultante | Clasificación Baja; se conservaron las distinciones de desconocido y ausencia de impacto. |
| Capacidades | Consultar las ocho capacidades y sus estados | Revisión visual; no se alteró el perfil general ni se declararon recursos reales. |
| Evidencias | Registrar texto, consultar contenido e historial | Completado. No se probó subida/descarga binaria ni purga. |
| IA: propuesta | Elegir catálogo público → phishing → consultar → abrir resultado → crear borrador privado | Completado. Se observó un problema de disponibilidad de decisión tras la generación. |
| IA: tarea | Abrir explicación de una tarea y regresar a la ejecución | Vista y contexto consultados; sin una segunda inferencia. Resumen y adaptación no se recorrieron de extremo a extremo. |
| Playbooks | Abrir borrador convertido; revisar editor; probar salida con cambios pendientes | Se comprobó la confirmación de descarte. La automatización se interrumpió con el diálogo nativo y después se retomó la sesión. |
| Publicación | Borrador QA → solicitar revisión → aprobación propia justificada → publicación → versiones | Completado por UI con guía sintética. |
| Ejecución | Abrir ejecución existente → asignar responsable de tarea → pasar tarea a En curso | Completado. No se finalizaron todas las tareas ni la ejecución. |
| Seguridad | Abrir ejecución cuyo origen fue retirado por seguridad; consultar decisión | Vista y formulario revisados. No se autorizó continuidad ni se canceló esa ejecución. |
| Administración local | Consultar miembros y formulario de incorporación por ID | Revisión visual. No se cambiaron permisos de personas reales. |
| Lector | Cambiar a organización donde la cuenta es Viewer | Se ocultaron formularios administrativos; apareció indicación de elegir una organización administrada. |
| Plataforma | Iniciar sesión con rol de plataforma y abrir alta de organización; enviar vacío | Formulario y validación revisados. No se creó otra organización desde el navegador. |

No se declara cobertura exhaustiva de todos los estados. Quedan para la validación final: rol ANALYST, cierre de severidad alta/crítica con aprobador independiente, concurrencia visible con dos usuarios, error de red durante guardado, subida/descarga de archivos, lector de pantalla, zoom 200/400 % y navegadores adicionales. La expiración de sesión durante la interrupción de automatización no se clasificó como fallo funcional del aplicativo.

## 4. Diagnóstico por módulo

| Módulo | Evaluación | Prioridad de corrección |
|---|---|---|
| Acceso | Base visual y validación aprovechables | Mantener; revisar versión móvil y ayudas con usuarios. |
| Inicio | Consistente, aunque con jerarquía y espacio mejorables | P2; no presentar datos de página como totales globales. |
| Registro / evaluación inicial | Controles coherentes y foco en formularios | P2: navegación entre evaluaciones y lenguaje. |
| Detalle del incidente | Exceso de acciones y datos técnicos | P1. |
| Capacidades | Filas extensas y mucha metadata para ocho decisiones | P2. |
| Evidencias | Formulario sin la misma aplicación de estilos que el resto | P1. |
| IA | Controles nativos, revisión poco guiada y siguiente paso incompleto | P1. |
| Ejecuciones / tareas | Demasiadas acciones iguales; identidad y progreso poco claros | P1. |
| Avisos de seguridad | Advertencia importante con apariencia de información rutinaria | P1. |
| Ciclo de vida / riesgo / cierre | Flujo funcional, pero fragmentado y repetitivo | P1. |
| Autoría de playbooks | Editor muy largo y referencias de pasos manuales | P1/P2. |
| Revisión / publicación | Flujo completo funcional y controles visuales aplicados | P2: lectura, comparación y continuidad. |
| Administración | Estilos aplicados; incorporación por UUID y ayudas incompletas | P1/P2. |

## 5. Hallazgos reproducibles

Prioridades: P1 = afecta una operación frecuente o una decisión importante; P2 = fricción, legibilidad o escalabilidad; P3 = refinamiento. No se registró un P0 en el alcance recorrido.

### UX-01 · P1 · IA y Evidencias no comparten los componentes de formulario

**Observado.** En IA los selectores miden 19 px; el motivo mide 168×36 px, usa tipografía monospace de 13,33 px y tiene 2 px de padding. El botón Consultar mide 27 px de alto. En Evidencias hay tres selectores de 19 px. Se ven bordes y fieldsets nativos, etiquetas en línea y botones sin el estilo de las acciones vecinas.

**Reproducir.** Incidente → Propuestas con IA → Público → elegir plantilla. Incidente → Evidencias → Registrar evidencia.

**Causa contrastada.** En `index.html`, `#incident-ai` y `#incident-evidence` usan `incident-stack`. El estilo de select y textarea de `incidents.css` está acoplado a `.incident-editor`; controles dinámicos de estos módulos no reciben ese patrón. No basta con añadir esa clase a todo: también impone un ancho máximo que puede deformar las listas.

**Corregir.** Crear componentes de campo, ayuda, error, textarea, select y botón reutilizables, independientes del contenedor. Aplicarlos también a los elementos creados por JavaScript. Etiqueta sobre el campo; altura objetivo de diseño de 44 px; textarea de motivo de al menos tres líneas; estados normal, foco, inválido, ocupado y deshabilitado coherentes.

**Aceptar cuando.** IA y Evidencias tienen la misma tipografía, espaciado y estados que el registro de incidente; no aparecen controles nativos sin tratamiento en ninguna variante de formulario; teclado y nombres accesibles se conservan.

Evidencias: [IA](../../artifacts/ux-ui-audit-20261120/evidencias/09-ia-propuesta-estilos.png), [Evidencias](../../artifacts/ux-ui-audit-20261120/evidencias/08-evidencia-formulario.png), [formulario de referencia](../../artifacts/ux-ui-audit-20261120/evidencias/03-registro-incidente.png).

### UX-02 · P1 · El detalle del incidente no prioriza el trabajo

**Observado.** Un incidente nuevo presenta 16 acciones con el mismo estilo. Comparten fila con el título y lo comprimen en escritorio. IA aparece antes que datos básicos de evaluación. En móvil el estado del caso revisado aparece alrededor de y=1389 px, por debajo de una pantalla inicial de 844 px.

**Corregir.** Cabecera con título, estado, severidad, responsable y próxima acción. Agrupar navegación en Resumen, Evaluación, Respuesta, Evidencias, IA y Cierre. Dejar Actualizar/Editar en acciones secundarias. Elegir la próxima acción según el estado y los permisos, sin decidir ni ejecutar automáticamente.

**Aceptar cuando.** Se identifican incidente, estado, organización y responsable sin atravesar la botonera; hay una acción principal por etapa y las opciones restantes tienen grupos estables. La jerarquía funciona con títulos largos y ancho de 320 px.

Evidencias: [escritorio](../../artifacts/ux-ui-audit-20261120/evidencias/04-detalle-incidente-acciones.png), [móvil](../../artifacts/ux-ui-audit-20261120/evidencias/20-detalle-movil.png).

### UX-03 · P1 · Navegación entre evaluaciones con retornos poco directos

**Observado.** Activos, CIA, contexto y criticidad muestran Volver al listado, sin una ruta estable al mismo incidente y a la evaluación siguiente. En varios cambios se vuelve al detalle; riesgo permanece en su propia vista. La URL observada se mantiene en la raíz durante las vistas, por lo que tampoco ofrece una referencia identificable de la pantalla.

**Corregir.** Breadcrumbs y Volver al incidente; navegación interna persistente; siguiente paso explícito tras guardar. Proponer rutas de vista estables con IDs y revalidación de permisos al entrar. Validar Atrás/Adelante y recarga antes de considerar completa la navegación; no se probaron aquí todas esas combinaciones.

**Aceptar cuando.** Cambiar de evaluación no requiere buscar otra vez el incidente en el listado; los datos guardados se confirman en contexto; volver/cancelar y descartar tienen significados distintos y se mantiene la protección de cambios pendientes.

### UX-04 · P1 · Identidades y categorías se muestran como UUID

**Observado.** Tras una transición, la categoría de phishing se mostró como `26000000-…` en el detalle. El responsable se presenta como ID de membresía en incidentes y tareas. Administración pide ID de cuenta para incorporar un miembro.

**Corregir.** Resolver etiquetas de categoría y nombre/correo permitido del responsable; mostrar el identificador como detalle técnico copiable, no como nombre. Para incorporación, definir un mecanismo administrado y autorizado de resolución por correo exacto o invitación; requiere revisar el contrato API y las reglas de enumeración. Como mejora inmediata, explicar quién entrega el ID y permitir copiarlo donde ya esté autorizado.

**Aceptar cuando.** Ninguna transición sustituye una etiqueta conocida por un UUID; se puede distinguir a dos responsables sin memorizar IDs. No se introduce un directorio global ni se revela la existencia de cuentas de otras organizaciones.

Evidencias: [tareas](../../artifacts/ux-ui-audit-20261120/evidencias/15-ejecucion-completa.png), [administración](../../artifacts/ux-ui-audit-20261120/evidencias/16-admin-membresias.png). La regresión de categoría debe añadirse a la prueba de transición del frontend.

### UX-05 · P1 · La decisión de IA requiere reabrir el resultado

**Observado.** Al terminar la inferencia aparecía Resultado disponible, Vigente y Pendiente de revisión, pero las opciones Crear borrador privado y Rechazar estaban deshabilitadas. Abrir Ver resultado desde el historial las habilitó.

**Corregir.** Tras generar, recuperar automáticamente el detalle de la evaluación y su contexto de decisión vigente. Mientras se valida, explicar el estado y mantener los controles bloqueados. La hidratación del contexto no puede sustituirse por habilitar botones al recibir `VALID`.

**Aceptar cuando.** Se puede revisar y decidir desde el resultado recién generado sin una navegación oculta al historial; una revisión obsoleta, falta de permiso o contexto cambiado sigue impidiendo la conversión y explicando el motivo.

### UX-06 · P1 · Convertir una propuesta no ofrece acceso al borrador

**Observado.** El recibo muestra Convertida en borrador privado e ID del borrador. Para continuar fue necesario ir a Playbooks → Administrar playbooks privados y encontrarlo por el título del origen.

**Corregir.** Añadir Abrir borrador privado y una explicación de lo que falta para publicar; mostrar origen y procedencia. Ofrecer comparación original/notas/candidato antes de confirmar la conversión y durante la revisión. Preservar atribución y controles.

**Aceptar cuando.** Una acción lleva al borrador correcto; si ya no es accesible, se explica sin filtrar contenido. Se distinguen cambios propuestos y texto conservado, sin presentar una conversión como publicación.

Evidencias del flujo IA: [selección](../../artifacts/ux-ui-audit-20261120/evidencias/09-ia-propuesta-estilos.png), [resultado](../../artifacts/ux-ui-audit-20261120/evidencias/12-ia-decision.png), [editor obtenido](../../artifacts/ux-ui-audit-20261120/evidencias/13-playbook-editor.png).

### UX-07 · P1 · Resolver, revisar riesgo y cerrar son tres recorridos desconectados

**Observado.** El caso completo se cerró correctamente, pero hubo que atravesar ciclo de vida, detalle, riesgo y decisión de cierre. Se repiten clasificaciones, conteos y advertencias. Para una transición desde En respuesta, el selector proponía inicialmente Pasar a evaluación, una transición de retorno, y no la resolución.

**Corregir.** Un espacio de Preparar cierre con pasos: resolución → requisitos → evaluación de riesgo → decisión autorizada. Reutilizar los endpoints y transacciones existentes; contextualizar los bloqueos con enlaces a su resolución. Ofrecer transiciones explícitas; no preseleccionar una regresión como siguiente paso normal.

**Aceptar cuando.** Se entiende qué falta y quién debe actuar desde una vista resumida; aceptar riesgo no cierra por sí solo; ORG_ADMIN, máximo histórico, aprobación independiente y contexto vigente siguen siendo obligatorios cuando correspondan.

Evidencias: [preparación](../../artifacts/ux-ui-audit-20261120/evidencias/07-ciclo-vida-cierre.png), [riesgo](../../artifacts/ux-ui-audit-20261120/evidencias/18-riesgo-residual.png), [caso cerrado](../../artifacts/ux-ui-audit-20261120/evidencias/19-caso-cerrado.png).

### UX-08 · P1 · Los avisos de seguridad parecen información rutinaria

**Observado.** El origen retirado por seguridad se comunica mediante una banda azul similar a otras notas. Autorizar continuidad y Cancelar por seguridad son opciones de un selector, seguidas de Registrar acción de ejecución.

**Corregir.** Banner persistente con icono, título y consecuencia operativa. Diferenciar visual y verbalmente continuar y cancelar; mostrar alcance y confirmación de la decisión. No depender solo del color ni rebajar las autorizaciones.

**Aceptar cuando.** El usuario distingue un retiro ordinario de un aviso de seguridad y comprende qué acciones están detenidas o requieren decisión. La continuidad sigue siendo independiente por ejecución y la procedencia conservadora permanece intacta.

Evidencia: [aviso de seguridad](../../artifacts/ux-ui-audit-20261120/evidencias/22-avisos-seguridad.png).

### UX-09 · P1 · Ejecución sin una jerarquía clara de tareas y bloqueos

**Observado.** La lista identifica ejecuciones por fecha y UUID. Cada tarea muestra hasta seis acciones equivalentes, incluyendo Omisión e IA. Cambiar estado es una acción genérica; se descubre que asignar responsable habilita el avance. No hay un resumen claro de progreso y próxima tarea.

**Corregir.** Lista con título de playbook, versión, estado y progreso; tarea actual con acción principal Iniciar/Completar cuando sea elegible; explicación del bloqueo y enlace para resolverlo. Mover omisiones y excepciones a acciones deliberadas secundarias. Usar nombres de responsables.

**Aceptar cuando.** Se identifica qué tarea puede hacerse ahora y qué requisito falta sin abrir varias acciones; las dependencias, aprobaciones y evidencias siguen comprobándose en el servidor.

Evidencia: [ejecución y tareas](../../artifacts/ux-ui-audit-20261120/evidencias/15-ejecucion-completa.png).

### UX-10 · P1/P2 · Autoría de playbooks demasiado extensa y manual

**Observado.** El editor del phishing de seis pasos contenía 93 controles visibles en total, incluida la navegación. Dependencias y requisitos se editan escribiendo códigos de paso; el contenido queda en un formulario largo. Las notas de IA se agregan al texto original sin una comparación visual.

**Corregir.** Secciones plegables y resumen de pasos; edición de un paso por vez; selectores de predecesor/sucesor y requisito basados en pasos existentes. Alternativa mediante teclado para reordenar. Barra de estado de guardado y acción Guardar accesible sin recorrer todo el documento. Comparación de versión/origen/notas.

**Aceptar cuando.** Se puede editar una guía de seis pasos sin mantener mentalmente los códigos y dependencias; los errores se asocian a la fila correcta; salir con cambios pendientes conserva su confirmación.

Evidencias: [editor](../../artifacts/ux-ui-audit-20261120/evidencias/13-playbook-editor.png), [revisión](../../artifacts/ux-ui-audit-20261120/evidencias/21-playbook-publicacion.png).

### UX-11 · P1/P2 · En móvil la cabecera y las acciones desplazan lo esencial

**Observado.** Navegación y selector ocupan una parte considerable de la primera pantalla. En el detalle, el estado queda después de la botonera; el documento del caso con doce eventos mide 5271 px a 390 px de ancho. En IA no hubo overflow de página a 320 px, pero la consulta requiere mucho desplazamiento.

**Corregir.** Navegación móvil compacta, contexto de organización persistente y contenido prioritario antes de acciones auxiliares. Historial plegable/cargable. Controles cómodos y motivos de ancho completo. Evitar barras fijas que oculten el foco.

**Aceptar cuando.** Título, estado y siguiente acción se identifican antes de entrar al historial; el contenido se adapta a 320 px y zoom sin pérdida ni scroll lateral general. Las tablas que requieran desplazamiento lo indican y contienen su scroll.

Evidencias: [IA 390](../../artifacts/ux-ui-audit-20261120/evidencias/10-ia-movil-390.png), [IA 320](../../artifacts/ux-ui-audit-20261120/evidencias/11-ia-reflow-320.png), [detalle 390](../../artifacts/ux-ui-audit-20261120/evidencias/20-detalle-movil.png).

### UX-12 · P2 · Lenguaje técnico y estados sin traducir

**Observado.** Se muestran ORG_ADMIN, OrgAdmin, ACTIVE, códigos de tarea, Perfil 0, revisiones y claves de reglas junto con información operativa. No todos esos datos tienen el mismo valor para decidir.

**Corregir.** Diccionario de textos de usuario centralizado y sección Detalles técnicos desplegable; preservar identificadores en diagnósticos y recibos auditables. No esconder una advertencia o requisito por simplificar el lenguaje.

**Aceptar cuando.** Estado, rol y disponibilidad se leen en español de forma uniforme; una persona puede encontrar el dato técnico cuando lo necesita sin que sea el título principal.

### UX-13 · P2 · Listas sin herramientas de localización y lectura densa

**Observado.** Los listados revisados ofrecen paginación y orden por ID, sin búsqueda o filtros visibles. Capacidades usa ocho bloques extensos para valores comparables. Se trabajó con pocos registros; no se midió rendimiento con volumen.

**Corregir.** Definir búsqueda/filtros por categoría, estado y responsable, con alcance explícito. Vista compacta de capacidades con nombre, disponibilidad efectiva, origen y acción. Si requiere soporte API, diseñar paginación/filtros del servidor; no simular búsquedas globales filtrando solo una página ni inventar totales.

**Aceptar cuando.** El alcance de cada búsqueda y contador es inequívoco; filtros no mezclan organizaciones; estados vacíos distinguen sin registros de sin resultados.

Evidencias: [inicio](../../artifacts/ux-ui-audit-20261120/evidencias/02-inicio-desktop.png), [capacidades](../../artifacts/ux-ui-audit-20261120/evidencias/06-capacidades-metadata.png).

### UX-14 · P2 · Alta organizacional con ayudas incompletas

**Observado.** Contraseña inicial exige 12 caracteres mediante atributo HTML, pero no se explica la política en el formulario. Código de país exige dos caracteres y muestra CL como placeholder, sin ayuda sobre el formato. No hay control visible para revisar la contraseña como en el acceso.

**Corregir.** Ayudas persistentes y errores junto al campo; política real de contraseña coherente con la API; Mostrar/Ocultar accesible y compatible con gestores; país con ejemplo explícito o selector mantenido. Distinguir valores sugeridos de valores ya ingresados.

**Aceptar cuando.** El usuario conoce los requisitos antes del envío; un error no obliga a volver a ingresar los campos válidos; no se copian ni registran contraseñas en evidencias o recibos.

Evidencia: [crear organización](../../artifacts/ux-ui-audit-20261120/evidencias/17-alta-organizaciones.png).

### UX-15 · P2 · Revisión de accesibilidad incompleta y navegación repetitiva

**Observado positivo.** La muestra tuvo foco visible, etiquetas y mensajes de estado. Contraste sin fallos en 34 elementos revisados. No se encontró un enlace de salto al contenido; sí hay landmarks.

**Corregir / verificar.** Añadir Salta al contenido, mantener orden y restauración del foco al cambiar de vista; nombres de acciones que incluyan su contexto; revisar teclado, zoom, lector de pantalla y tamaño/espaciado real de objetivos en todos los estados. Ejecutar un escáner automatizado como apoyo y validar manualmente sus resultados.

**Aceptar cuando.** Se completan los recorridos críticos sin ratón, se anuncian errores y guardados, no hay trampas de teclado y el foco no queda oculto. Cada conclusión WCAG se apoya en una comprobación específica, no solo en una captura.

### UX-16 · P2 · Mensajes vacíos y paginaciones sin utilidad inmediata

**Observado.** En IA hay una banda azul vacía entre selección y consulta. En páginas vacías o con una única página se mantienen parejas de botones de paginación deshabilitados, a veces en varios paneles a la vez.

**Corregir.** Ocultar contenedores de mensajes cuando no tengan contenido; separar estado de carga, vacío, error y éxito. Simplificar paginación cuando la API confirme que no hay más páginas, sin ocultar el estado de consulta ni asumir un total inexistente.

**Aceptar cuando.** Cada banda tiene un mensaje útil y cada navegación visible tiene un propósito comprensible. Mantener regiones accesibles para futuros anuncios sin reservar una tarjeta vacía visible.

Evidencias: [IA](../../artifacts/ux-ui-audit-20261120/evidencias/09-ia-propuesta-estilos.png), [Evidencias](../../artifacts/ux-ui-audit-20261120/evidencias/08-evidencia-formulario.png).

### UX-17 · P2 · Anchos, densidad y lectura no responden al tipo de contenido

**Observado.** Algunas evaluaciones usan tarjetas de 850 px y dejan un área amplia sin uso; otras revisiones y formularios ocupan casi todo el ancho de escritorio. El texto de trazabilidad forma párrafos largos repetidos y sin una jerarquía resumida.

**Corregir.** Definir anchos de lectura y de trabajo: prosa aproximadamente 60–80 caracteres por línea, formularios contenidos y tablas/tableros más amplios. Historial con evento, autor reconocible, fecha y resumen; expandir cambios y metadata bajo demanda.

**Aceptar cuando.** Las decisiones principales y su evidencia se pueden comparar sin recorrer párrafos repetidos; no se elimina ninguna entrada del historial ni se confunde estado actual con snapshot histórico.

### UX-18 · P2 · Falta contexto visible de cuenta y rol activo

**Observado.** La cabecera muestra organización y Cerrar sesión, pero no cuenta ni rol. Al cambiar de organización, la misma cuenta pasa de administrador a lector; Administración sigue en navegación y explica después que se debe elegir una organización administrada.

**Corregir.** Mostrar identidad y rol local junto a la organización; describir los cambios de capacidades de la interfaz al cambiar de contexto. Para plataforma, una portada administrativa específica evita Sin organizaciones disponibles como señal principal. Mantener separados permisos globales y locales.

**Aceptar cuando.** Antes de una acción se reconoce sobre qué organización y con qué rol se trabaja; el cambio limpia los datos anteriores y no concede accesos nuevos.

## 6. Plan de implementación en seis iteraciones

| Iteración | Entrega concreta | Hallazgos | Dependencia y prueba de salida |
|---|---|---|---|
| 1. Componentes y continuidad de IA | Campos/botones/ayudas compartidos para IA y Evidencias; mensajes vacíos; cargar contexto de decisión tras generar | UX-01, UX-05, UX-16 | Sin cambiar permisos. Consultar → revisar → rechazar/convertir sin reabrir historial; texto/referencia/archivo con estilos coherentes y errores accesibles. |
| 2. Detalle y navegación del incidente | Cabecera de estado, navegación interna, retorno al mismo caso, nombres de categorías/responsables y cabecera de cuenta/rol | UX-02, UX-03, UX-04, UX-11, UX-18 | Sobre componentes de iteración 1. Recorrido de evaluación con cambio de organización y 320/390 px. Resolver nombres sin directorio global. |
| 3. Trabajo de respuesta | Lista de ejecuciones con nombre/progreso, tareas accionables, bloqueos y avisos de seguridad diferenciados | UX-08, UX-09, UX-12 | Sobre navegación. Completar una ejecución con evidencia, aprobación, dependencia, omisión/excepción y aviso de seguridad; preservar controles del servidor. |
| 4. Autoría y revisión de playbooks | Editor por pasos, dependencias por selección, comparación de notas/versiones y acceso directo al borrador de IA | UX-06, UX-10, UX-17 | Sobre componentes y navegación. Clonar/convertir → editar → solicitar revisión → publicar → nueva versión/retirar; probar guardado y descarte con teclado. |
| 5. Preparación de cierre guiada | Resolución, requisitos accionables, evaluación de riesgo y decisión final en una secuencia coherente | UX-07, UX-12, UX-17 | Reutilizar API; no fusionar autorizaciones. Casos baja/alta/crítica, aprobación independiente, reevaluación por cambios y reintento obsoleto. |
| 6. Administración y validación transversal | Ayudas de organización, incorporación de miembros con mecanismo autorizado, filtros con alcance correcto y accesibilidad integral | UX-13, UX-14, UX-15, pendientes de UX-04/18 | Definir primero los contratos API que sean necesarios. Matriz de roles, móvil, zoom, teclado, lector de pantalla y errores de red. |

Orden recomendado: 1 → 2 → 3 → 4 → 5 → 6. La continuidad de IA de UX-05 se prioriza en la primera iteración porque afecta una función que el usuario ya está probando. UX-04 se divide entre etiquetas inmediatas y el diseño posterior de incorporación de cuentas. No se asignan fechas: cada iteración requiere estimar el alcance final de contratos y pruebas antes de comprometer un calendario.

## 7. Componentes y archivos a intervenir

| Área | Archivos principales / responsabilidad |
|---|---|
| Sistema visual | `apps/web/public/styles.css`, `home.css`, `incidents.css`, `playbooks.css`: tokens, tipografía, controles, jerarquía de botones, anchos y responsive. |
| Estructura compartida | `apps/web/public/index.html`: componentes/landmarks, cabecera de organización/rol, navegación interna y formularios estáticos. |
| IA | `incident-ai.js`, `incident-ai-view.js`, `incident-ai-api.js`: recuperación del contexto vigente, representación de resultado y acceso al borrador. |
| Evidencias | `incident-evidence.js`, `incident-evidence-view.js`, `incident-evidence-api.js`: campos dinámicos, carga y revisión. |
| Incidentes | `incident-view.js`, `incidents.js`, vistas de evaluación y cambio: etiquetas, siguiente acción, retorno y mensajes. |
| Respuesta | `incident-execution-view.js`, `incident-execution-tasks.js`, `execution-controls-view.js`: tareas, contexto, bloqueos y señales de seguridad. |
| Playbooks | `playbook-draft-view.js`, `playbook-drafts.js`, `playbook-reviews.js`, `playbook-versions.js`, `playbook-clones.js`: editor y revisión progresiva. |
| Cierre | Vistas de `incident-workflow`, `incident-risk` y `incident-closure`: presentación y orquestación del recorrido, conservando contratos de revisión. |
| Administración | `administration-view.js`, `administration-api.js`: ayudas, identidad y estados por rol. Cambios API solo si el mecanismo autorizado de incorporación/etiquetas lo requiere. |

La causa compartida debe corregirse antes de añadir reglas CSS aisladas a cada pantalla. La primera iteración no requiere una migración de base por el simple hecho de unificar formularios.

## 8. Criterios transversales de aceptación

1. Una acción principal por contexto, con acciones secundarias y destructivas identificables por texto y tratamiento visual.
2. Etiquetas visibles, ayudas asociadas, errores por campo y resumen cuando proceda; conservar lo ingresado tras una validación fallida.
3. Foco visible y coherente al abrir, guardar, cancelar y volver. Ningún cambio de diseño debe eliminar las regiones de estado o el control de datos obsoletos.
4. Probar 320, 390, 768, 1280 y 1920 px, zoom 200/400 %, teclado y una sesión con lector de pantalla. Son objetivos de validación futura; aquí solo se revisaron las muestras indicadas.
5. Todos los textos y estados de interfaz en español, con datos técnicos expandibles y copiado cuando sea útil.
6. Ningún paso de IA autoriza ejecución/publicación/cierre; mantener `think=false`, límite de salida y revisión humana.
7. Preservar aislamiento por organización, RESTRICTED solo para ORG_ADMIN local, bloqueo del último administrador, evidencia/retención, revisiones optimistas y evaluación vigente para cierre.
8. Agregar pruebas de regresión sobre el comportamiento corregido y evidencia visual de escritorio/móvil. Una prueba que solo refleja la estructura CSS no sustituye revisar el recorrido.
9. Comprobar estados normal, vacío, carga, error, sin permiso, obsoleto y éxito; no presentar como fallo un bloqueo legítimo de la API.

## 9. Evidencias y conservación

Directorio: `artifacts/ux-ui-audit-20261120/`. Las capturas y datos técnicos son locales e ignorados por Git; deben conservarse o exportarse junto con este informe si se desea compartir la evidencia.

- `evidencias/01-login-desktop.png` a `22-avisos-seguridad.png`: capturas seleccionadas, sin contraseñas visibles.
- `evidencias/measurements.json`: 27 mediciones DOM de controles y estructura.
- `evidencias/contrast-sample.json`: alcance y resultado de la muestra de contraste.
- `evidencias/review-coverage.json`: cobertura y pruebas no ejecutadas.
- `verified-journey.json`: confirma un caso de auditoría cerrado en revisión 12, cuatro incidentes sintéticos y una evaluación de propuesta.
- `main-before.json`, `main-after.json`, `cleanup-verified.txt`: base habitual sin cambios y limpieza de servidores propios.
- `Run-Audit.ps1`, logs de API/gateway y migraciones temporales: reproducción técnica del entorno aislado. Las migraciones solo se aplicaron a la base desechable.
- `galeria.html`: índice visual de evidencias y medidas, para consultar sin volver a ejecutar la base de pruebas.

Esta entrega agrega el diagnóstico y el plan. Los cambios de diseño descritos son trabajo pendiente; el código del aplicativo no fue modificado durante la auditoría.


## 10. Seguimiento de correcciones (2026-11-20)

Después de la auditoría original se implementó una entrega transversal. [Estado por hallazgo, pruebas y capturas posteriores](Correcciones_UX_UI_2026-11-20.md). Esta actualización no convierte los pendientes de validación ni los refinamientos allí indicados en trabajo concluido.
