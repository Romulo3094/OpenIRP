# Frontend local · Acceso, Incidentes y Playbooks

Selector contextual: [contrato, uso, verificación y comparación técnica](../entregas/Selector_Contextual_Comparacion_Tecnica_2026-12-15.md). La selección conserva los controles normales de inicio y no autoriza acciones.

Frontend local modular en HTML, CSS y JavaScript ES modules, con Node.js 24+ para el gateway de desarrollo y las pruebas. No requiere instalar paquetes. Incluye Acceso, Inicio y las entregas3A–4I de Incidentes: listado, registro, edición, asignación, detalle, historial, activos afectados, capacidades, CIA, contexto operativo, criticidad, severidad, ciclo de vida, preparación de cierre, riesgo residual y decisión de cierre. Incluye5A: catálogo de playbooks publicados y detalle de versión vigente. Mantiene selección de organización, indicadores de la página visible y actualización manual.

## Ejecutar en Windows

1. Desde la raíz de OpenIRP, iniciar la API habitual: `./ci/Start-LocalApi.ps1 -HttpsUrl https://localhost:7743`. No usar `-Bootstrap` si ya existe una cuenta. Si no existe, el aprovisionamiento es una operación administrativa separada según la guía del Paso 26.
2. Comprobar que el certificado .NET de localhost está vigente y es confiable. Si falta, ejecutar explícitamente `dotnet dev-certs https --trust`.
3. En otra terminal ejecutar `pwsh -NoProfile -File ci/Start-LocalWeb.ps1 -Port 7744 -ApiBaseUrl https://localhost:7743`.
4. Abrir https://localhost:7744. Detener el servidor con Ctrl+C.

Para otro puerto usar `-Port 7444`. El gateway escucha solo en 127.0.0.1, exige Host localhost y conecta únicamente por HTTPS a localhost(7743 por defecto, configurable mediante ApiBaseUrl), validando el certificado. No desactiva TLS ni habilita CORS. El certificado temporal se exporta con contraseña aleatoria a una carpeta restringida al usuario en TEMP; se elimina al cerrar normalmente. Una terminación forzada puede dejar esa carpeta temporal.

El gateway es exclusivamente de desarrollo; el despliegue necesitará un servidor HTTPS con frontend y API bajo un mismo origen. No publicar este servidor como servicio productivo.

## Verificar

Desde `apps/web`: `npm run check` y `npm test` (PowerShell 7 disponible para generar el certificado efímero de las pruebas HTTPS). Las pruebas usan respuestas HTTP sintéticas; no crean usuarios ni acceden a la base habitual. La verificación manual debe incluir teclado, móvil, errores de campos, credenciales rechazadas, conexión caída, recarga autenticada, sesión vencida, cierre confirmado y fallo de cierre. Una comprobación real de acceso requiere una cuenta aprovisionada; no se incluyen credenciales de demostración. Los resultados y límites se documentan más abajo en esta misma guía.

## Contrato y límites

- GET `/api/auth/csrf`, POST `/api/auth/login`, GET `/api/organizations`, POST `/api/auth/logout`.
- La API no dispone de `/me`; la consulta protegida de organizaciones verifica la sesión. Una lista vacía no implica falta de autenticación ni permite deducir el rol global.
- CSRF en memoria; renovación antes de cada escritura y después del login. Cookies intactas, sin acceso desde JavaScript. No se guardan credenciales ni tokens en localStorage, sessionStorage, URLs o logs.
- Sin reintentos automáticos de contraseña. Un cierre fallido conserva la pantalla autenticada y permite repetirlo; no afirma éxito.
- Los nombres de organizaciones se insertan con textContent. CSP sin scripts inline, recursos externos ni marcos; respuestas sin caché.
- No hay registro público ni recuperación de contraseña simulada. La gestión se incorpora por entregas; el backend conserva la autoridad de permisos.

## Estructura

`apps/web/public/api.js`: cliente de acceso. `apps/web/public/app.js`: estados y eventos de interfaz. `apps/web/public/styles.css`: sistema visual adaptable. `apps/web/server.mjs`: gateway HTTPS de desarrollo con rutas limitadas. `ci/Start-LocalWeb.ps1`: arranque con certificado local. `apps/web/test/`: pruebas de contratos y transporte.

## Entrega 2: Inicio

Después del acceso se muestra Inicio. Si solo hay una organización disponible, se consulta automáticamente; si hay varias, el usuario debe elegir una. La selección vive en memoria y se elimina al cerrar sesión. Sin organizaciones no se inventa un rol global ni se muestra acceso administrativo.

En la entrega2 se habilitó únicamente GET `/api/organizations/{uuid}/incidents?skip=0&limit=50`. El gateway valida UUID, método y parámetros de paginación; no exponía escrituras ni detalles del módulo Incidentes; la entrega3A amplía este alcance. La API devuelve `{ items, nextSkip }`, ordenado por UUID, no por fecha. Los cuatro indicadores se calculan solo sobre la página visible, tal como indica la interfaz: cantidad, sin cerrar, severidad alta/crítica entre los no cerrados y severidad pendiente. No son totales globales ni métricas de tareas.

`public/home.js` controla la consulta y descarta respuestas tardías tras cambiar de organización, revocar membresías o cerrar sesión. El cliente rechaza páginas que mezclen organizaciones. Los errores borran datos/indicadores anteriores en vez de mostrar ceros; una página vacía sí muestra cero. Los títulos se insertan como texto, nunca HTML. El servidor mantiene la autorización real.

En móvil la navegación se compacta y la tabla permite desplazamiento horizontal accesible. La tabla tiene desplazamiento vertical acotado para que una página de 50 registros no extienda indefinidamente el panel. La selección, recarga y paginación no crean datos ni alteran incidentes. No hay controles de otros módulos simulados.

Archivos específicos: `public/home.js`, `public/home.css`, `test/home.test.mjs`; integración en HTML, cliente API, eventos y gateway. El arranque habitual no incluye datos ficticios. La verificación visual aislada usa un fixture externo al proyecto, sin acceder a la base habitual.

## Decisión visual

Panel azul marino con marca y contexto breve; formulario claro de ancho limitado, una acción principal, campos etiquetados, foco visible, mensajes en español y soporte de gestores de contraseñas. En móvil se reduce la marca y se prioriza el formulario. Los mockups del chat anterior no fueron recuperables como imágenes: esta propuesta no afirma reproducirlos.


## Validación de la entrega 1 · Acceso

Fecha local: 23 de octubre de 2026.

### Comprobado

- `npm run check`: sintaxis válida del gateway y ambos módulos del navegador.
- `npm test`: 8/8 pruebas aprobadas, sin fallidas ni omitidas. Cliente: secuencia CSRF/login/rotación/organizaciones, ausencia de reintentos automáticos, rechazo de CSRF ausente, cierre 204, errores de red/sesión y respuesta inválida. Gateway con HTTPS real: allowlist, Host, origen, tipo de contenido, tamaño máximo, cookies/CSRF preservados, CSP/no-store y rechazo de certificado no confiable. Certificado de prueba efímero, en memoria, sin instalarlo en Windows.
- Arranque de `ci/Start-LocalWeb.ps1` en el entorno del usuario con el certificado .NET existente. No se crearon ni se confiaron certificados nuevos.
- API local iniciada mediante `ci/Start-LocalApi.ps1`, sin bootstrap ni migraciones. Navegador en `https://localhost:7443` conectado al backend `https://localhost:7113` mediante el gateway.
- Sesión anónima: la consulta protegida lleva al formulario sin confundir 401 con un fallo de conexión.
- Servicio inicialmente detenido: mensaje de conexión claro y formulario recuperable.
- Envío vacío: errores por campo y foco en correo.
- Mostrar/ocultar contraseña: estado y texto accesibles coherentes.
- Solicitud real con correo sintético en dominio reservado `.invalid`: rechazada, mensaje genérico, contraseña borrada y ocultada, botón nuevamente habilitado. No se creó una cuenta ni se usaron credenciales reales.
- Vista de escritorio revisada visualmente. Vista móvil de 390 × 844: ancho de documento 390, tarjeta 342, botón entre x=24 y x=366; sin desbordamiento horizontal.

### Límites de la evidencia

No se proporcionó una cuenta real, por lo que el acceso correcto, la recarga autenticada y el cierre contra la base habitual quedan pendientes de la prueba del usuario. Su contrato HTTP está cubierto con respuestas sintéticas; eso no equivale a una validación integral con credenciales reales.

La API actual no expone identidad/permisos de la sesión. No se inventaron roles ni acceso administrativo. En la entrega1, su middleware respondía401 al invalidar una sesión sin emitir en esa rama un borrado de cookie; esta limitación histórica se corrigió en la entrega3A descrita más abajo, expirando la cookie en la respuesta401 para permitir una autenticación nueva explícita. El navegador no puede borrar cookies HttpOnly.

## Entrega 2 · Inicio

- Sintaxis válida y 14/14 pruebas automáticas aprobadas, sin omitidas. Se conserva la batería de Acceso y se añaden pruebas de aislamiento de respuestas entre organizaciones, expiración vigente frente a 401 obsoleto, cierre/revocación durante consultas pendientes, errores sin datos antiguos, semántica de indicadores, validación de páginas y parámetros del gateway. Se comprueba con HTTPS real el reenvío de `skip`/`limit` y el rechazo de escrituras de incidentes.
- Navegador con fixture HTTPS aislado en localhost:7444, externo a apps/web y sin acceso a la API o base habitual: acceso con credenciales sintéticas, elección entre organizaciones, 50 registros en página 1, 1 en página 2, cambio a organización vacía y acceso denegado 403 con indicadores vacíos.
- Un título sintético con `<img src=x onerror=alert(1)>` se mostró como texto literal. No se creó ningún elemento img en la tabla.
- Los datos del fixture están identificados con el prefijo QA y no forman parte del producto ni se cargan con el arranque habitual.
- Vista móvil 390 × 844: documento de 375 px útiles (barra vertical aparte), sin desbordamiento horizontal; tabla de 607 px dentro de una región de 318 px con desplazamiento propio. Se revisaron navegación, selector, indicadores y estados. Se comprobó cierre de sesión con retorno al formulario y limpieza de selección y datos.
- La validación con una cuenta real sigue pendiente. Las pruebas sintéticas no acreditan autorización integral con datos reales. El backend y sus migraciones no fueron modificados por esta entrega.

Las imágenes anteriores no estaban accesibles desde el chat de referencia. La entrega utiliza un diseño nuevo y no afirma reproducir esos mockups. La revisión de accesibilidad cubre estructura, etiquetas, foco, estados y teclado básico; no constituye una auditoría completa de conformidad WCAG ni una prueba con usuarios.


## Organización de archivos

El README de la raíz contiene el inicio rápido. Esta guía reúne los contratos, decisiones y evidencias antes separados en apps/web/README.md y apps/web/VERIFICATION.md. Las exclusiones se administran en el .gitignore raíz; todas las reglas del antiguo .gitignore del frontend ya estaban presentes allí. El arranque HTTPS se ubica en ci/Start-LocalWeb.ps1, junto al de la API. apps/web conserva el manifiesto Node, gateway, recursos públicos y pruebas necesarios para ejecutar y mantener el frontend.


## Entrega 3A · Incidentes: registro, detalle e historial

Fecha local:2026-10-30. Se revisó completo el chat Desarrollo FRONT: Acceso/Inicio, paleta azul y consolidación de archivos existentes. Esta entrega mantiene HTML/CSS/JS modular, sin dependencias nuevas, sin otro README ni gitignore. No reemplaza el trabajo previo.

### Funciones entregadas

- Navegación Inicio/Incidentes, listado paginado de50, actualización manual y apertura del detalle también desde Inicio.
- Registro de título(200), categoría activa y descripción opcional(4000). Categorías paginadas de100 con carga adicional explícita; no se fijan UUID de categorías en el producto. Solo se envían categoryId/title/description; no se permite elegir severidad, estado ni otra organización en ese contrato.
- Detalle con estado, severidad actual/máxima, revisión, descripción, referencias de categoría y responsable y completitud de evaluación. Los nombres de categorías se muestran cuando están en el catálogo consultado; las referencias históricas sin nombre se conservan por UUID. No se inventan nombres de usuarios. Historial por revisión con carga adicional de50, motivo/fecha y actualización del detalle si aparecen revisiones más recientes.
- Campos etiquetados/errores asociados/foco visible, aviso antes de descartar un borrador, limpieza al cambiar organización/cerrar sesión y distribución móvil sin desbordamiento del documento. Los datos externos se insertan con textContent.
- Cookie/CSRF permanecen bajo control del servidor. Token solo en memoria, renovación antes de escribir, sin almacenamiento de credenciales/borradores ni reintentos automáticos. Mientras guarda, se bloquean formulario, navegación, organización y cierre. El backend decide permisos: analista/ORG_ADMIN pueden registrar; Viewer recibe403. No se deduce un rol global ni se afirma que ver un botón sea autorización.
- Timeout/red/5xx o respuesta de éxito inválida se tratan como confirmación incierta: se bloquea el reenvío y se pide consultar/actualizar el listado antes de volver a registrar. Una denegación limpia el detalle/historial antiguo; las respuestas tardías de otra organización/sesión pierden autoridad.

### Gateway y arranque

Se amplió únicamente la allowlist de categorías activas y de listado/POST de registro/GET detalle/GET events. No se habilitaron PUT, asignación, cierre, evaluación, administración ni proxy genérico. POST de registro exige origen propio y JSON, conserva CSRF/cookies y admite hasta32768 bytes para descripciones UTF-8 válidas; las demás solicitudes conservan el límite8192. Paginación/cursor/UUID y parámetros duplicados/extra se validan. TLS se valida contra el certificado local; no se desactiva en el gateway.

Start-LocalWeb acepta ApiBaseUrl HTTPS localhost, sin credenciales/query/fragment/path adicional y con puerto distinto al web. Restaura su variable de entorno al salir. Los valores predeterminados se alinearon a 7744/7743 durante la revisión de VS Code; también se pueden indicar explícitamente:

```powershell
./ci/Start-LocalApi.ps1 -HttpsUrl https://localhost:7743
./ci/Start-LocalWeb.ps1 -Port 7744 -ApiBaseUrl https://localhost:7743
```

Cada comando va en su terminal. Abrir https://localhost:7744. No hay cuentas de demostración en la base habitual: usar el aprovisionamiento administrativo y la creación de organización de la API. Las cuentas QA de esta verificación desaparecen con el servidor desechable.

### Corrección de integración: sesión inválida

Se reprodujo la limitación histórica: una cookie firmada de un usuario que ya no existe/está desactivado, bloqueado o cambió su sello podía devolver401 incluso al pedir un CSRF nuevo, impidiendo reingresar. Cambio mínimo en Program.cs: antes de devolver el mismo401 se ejecuta SignOutAsync únicamente del esquema Application para expirar esa cookie HttpOnly/Secure. No se permite ejecutar el endpoint, no se relajan permisos ni se reintenta contraseña. Tres casos nuevos verifican desactivación, sello y lockout, retirada de cookie y acceso explícito posterior. No hay migración.

### Verificaciones y límites

- Frontend: sintaxis válida y **26/26 pruebas** sin fallidas/omitidas. Incluyen las14 anteriores(actualizando la expectativa de bloqueo del detalle),12 nuevas y ampliación del transporte HTTPS real: CSRF, campos exactos, UTF-8/límites/origen, aislamiento de respuestas/doble envío/revocación, historial y confirmación incierta.
- Ajuste API: Release0 errores/advertencias; **6/6 PG17.11 y 6/6 PG18.6**, tres nuevas y tres existentes de autenticación/CSRF/ámbito/bloqueo, mismos IDs por motor. EF sin diferencias pendientes. Es una selección del ajuste, no una nueva suite global. Los1426/1426 globales de Iteración39 corresponden al código anterior a este ajuste; se conservan como evidencia histórica sin atribuirlos al nuevo ensamblado.
- Navegador con API real .NET y PostgreSQL17 desechable,33 migraciones: acceso de cuenta sintética, selección entre organizaciones, registro confirmado, detalle, evento real en historial, recarga autenticada, cierre y nuevo acceso. Viewer real403 y botón deshabilitado; un título con HTML se mostró literal, cero img dentro de la tabla. Dos incidentes y dos eventos en la base temporal final(uno sembrado QA y uno creado desde el navegador), sin duplicado por Viewer ni formulario móvil sin guardar.
- Revisión visual escritorio1280×900 y móvil390×844. Escritorio: scrollWidth/clientWidth1280. Móvil: ambos375px útiles por barra vertical; encabezado335px, sin desbordamiento horizontal del documento; la tabla mantiene su propio desplazamiento. Tab desde título llega a categoría y el foco es visible. No hay errores de consola en la revisión final. No es una auditoría completa WCAG ni una evaluación con usuarios.
- El primer runner QA completó registro/historial en navegador pero su probe HTTP no confirmó el gateway y cerró los procesos propios. Se conservan sus logs/estado bajo attempt1. Se corrigió el probe usando loopback IPv4 con Host localhost y se repitió; attempt2 conserva la preparación previa al arreglo de sesión. La ejecución final usó el arreglo compilado y completó las verificaciones anteriores.
- openirp_dev: snapshot idéntico antes/después,33 migraciones y sin cuentas/negocio sintéticos creados. Los dos contenedores habituales se conservan; API/gateway/PostgreSQL/certificados temporales propios se cerraron/retiraron. Sin cambios de esquema ni llamadas al modelo. Se conserva qwen3:4b-instruct sin razonamiento para las futuras pantallas de IA.

Evidencias locales: [matriz y hashes](../../artifacts/frontend-iteration3/validation.json), [archivos editados](../../artifacts/frontend-iteration3/edited-files.json), [conservación y limpieza](../../artifacts/frontend-iteration3/cleanup-verified.txt). Capturas con datos exclusivamente sintéticos en el output del chat; no se distribuyen fixtures dentro de apps/web.

### Continuación por partes

| Entrega | Alcance | Estado |
|---|---|---|
|1–2|Acceso e Inicio con paleta azul.|Previas, conservadas y regresión incluida.|
|3A|Listado/registro/detalle/historial de incidentes y corrección de cookie inválida.|Completada y verificada.|
|3B|Edición y asignación de responsable con revisión/motivo, conflictos409 y selección de miembros autorizada.|Completada; ver entrega3B más abajo.|
|4A|Activos afectados e inicio explícito de evaluación.|Completada; ver entrega4A.|
|4B|Capacidades de respuesta, disponibilidad/herencia y limitaciones del incidente.|Completada; ver entrega4B.|
|4C|Impacto CIA parcial/completo, desconocidos e historial por dimensión.|Completada; ver entrega4C.|
|4D|Alcance e impacto operativo parcial/completo, desconocidos e historial.|Completada; ver entrega4D.|
|4E|Criticidad vigente/desconocida, reevaluación justificada e invalidación por activos.|Completada; ver entrega4E.|
|4F|Clasificación de severidad, máximo histórico y reevaluación explícita.|Completada; ver entrega4F.|
|4G|Ciclo de vida, resolución, descarte/reapertura y diagnóstico de preparación de cierre.|Completada; ver entrega4G.|
|4H|Evaluación/aceptación o rechazo del riesgo residual, evaluación propia e historial.|Completada; ver entrega4H.|
|4I|Cierre directo, solicitud y decisión administrativa según contexto y máximo histórico.|Completada; ver aceptación4I.|
|5A|Catálogo y consulta de playbooks publicados con alcance y permisos existentes.|Completada; ver entrega5A.|
|5B|Autoría de borradores privados para ORG_ADMIN y revisión optimista.|Completada.|
|5C|Revisión y publicación de playbooks privados.|Completada.|
|5D|Versionado y retiro de playbooks privados.|Completada.|
|5E|Clonación de playbooks según permisos.|Completada. Punto 5 cerrado.|
|6A|Inicio y consulta de ejecuciones desde incidentes.|Completada.|
|6B|Asignación y avance de tareas.|Completada.|
|6C|Solicitud, aprobación y rechazo de aprobaciones de tareas.|Completada.|
|6D|Omisiones y excepciones de dependencia con justificación, revocación e historial.|Completada.|
|6E|Finalización, cancelación, decisiones de seguridad e historial de ejecución.|Completada. Punto 6 cerrado.|
|7|Registro y gestión de evidencias, selección en tareas y revisión operativa.|Completada.|
|8|IA local supervisada para pasos, resúmenes y propuestas de playbooks.|Completada.|
|9|Alta de organizaciones y gestión de membresías.|Completada.|
|10|Validación integral del frontend del MVP.|Pendiente.|

Sin commit/push/merge. Se preservan las modificaciones locales de API anteriores y la eliminación de Class1.cs. La recuperación de contraseña/MFA, la identidad/permisos de sesión detallados y el despliegue productivo mantienen sus límites documentados; esta entrega no los simula.


## Entrega 3B · Edición y asignación de incidentes

Fecha:2026-10-31, America/Santiago. **Completada.** Se conserva el desarrollo local por partes, paleta azul, estructura consolidada y trabajo previo. Sin commit/push/merge.

### Flujo y protección de cambios

Desde el detalle se puede editar título/categoría/descripción o cambiar responsable. La apertura consulta el contexto actual autorizado; revisión, motivo obligatorio y UUID del incidente se conservan durante el formulario. Se muestran solo miembros administradores/analistas activos y no bloqueados de esa organización. El usuario puede elegir explícitamente Sin responsable; no se elige ni retira alguien automáticamente. Las listas tienen paginación y actualización manual.

El motivo acepta hasta2000 caracteres; título200 y descripción4000. Se puede conservar la categoría histórica original aunque esté inactiva, según el contrato existente; cambiar a otra exige que esté activa. No se permite sobreescribir estado, severidad, organización ni revisión desde los campos del formulario. Un envío en curso bloquea controles y navegación; no hay reintentos automáticos ni almacenamiento local de borradores/credenciales.

Un409 conserva los campos y la revisión original, deja los textos copiables y deshabilita Guardar. Consultar versión actual muestra una comparación de solo lectura y no cambia la base del formulario. Solo la acción explícita Descartar mis cambios y cargar la versión actual inicia otro formulario con su revisión vigente. Timeout/red/5xx/respuesta inválida se tratan como confirmación incierta y bloquean reenvío hasta una revisión explícita. No hay combinación ni sobrescritura automática.

Cambiar organización/cerrar sesión o recibir una denegación autoritativa limpia instantáneas, campos y opciones ocultas del selector e invalida respuestas pendientes. Los conflictos no completan ejecuciones ni aprueban cierres; los controles ordinarios de la API se mantienen, incluida invalidación de revisiones de cierre cuando corresponda.

### Integración de API y gateway

Se usan los PUT existentes de incidente y assignment con expectedRevision/reason y assignedMembershipId explícito(null para retirar). El gateway habilita exclusivamente esos PUT exactos, exige origen propio/JSON, conserva cookie/CSRF y limita su cuerpo a49152 bytes para admitir los máximos UTF-8/escapados de campos y motivo. Mantiene32768 para registro y8192 para las demás solicitudes; no habilita un proxy genérico ni gestión de membresías.

Se añadieron dos GET de apoyo bajo `/api/organizations/{organization}/incidents/{incident}`:

- `/edit-context`: devuelve el incidente actual y pistas canEdit/canAssign, solo para escritor local activo. CLOSED/DISCARDED devuelven false; no son permisos persistentes ni eluden revalidación en PUT.
- `/assignees?skip=0&limit=50`: organización/incidente/revisión, página de membershipId/email/role y nextSkip. Exige escritor local e incidente de ese ámbito, filtra membresía/usuario activos, sin lockout y rol OrgAdmin/Analyst. No devuelve UserId, estado administrativo, sello ni claves. Ante incidente terminal devuelve página vacía. La paginación es limitada; una revisión diferente no rebasa el formulario y activa conflicto.

La consulta específica evita ampliar el listado administrativo memberships: continúa reservado a ORG_ADMIN. PLATFORM_ADMIN sin membresía local, Viewer y cuentas/membresías/organizaciones inactivas no obtienen contexto de escritura ni candidatos. Una elección elegible al consultar se revalida al guardar; no se convierte en un grant. Son lecturas sin cambios de negocio; las denegaciones conservan la auditoría existente. No hay nuevas tablas, migraciones ni cambios en reglas de los PUT.

### Verificación

- **39/39 pruebas frontend**, sin fallidas ni omitidas: batería previa más13 nuevas, cuerpos exactos/CSRF, UTF-8/límites, revisión fija, conflicto/comparación/reinicio explícito, asignación/null, doble envío, resultado incierto, terminales, permisos, eliminación de datos privados y respuestas tardías. Sintaxis de todos los módulos válida.
- **91/91 PostgreSQL17.11 y 91/91 PostgreSQL18.6**, sin fallidas/omitidas, mismos91 IDs por motor. Incluye15 casos nuevos de contexto/elegibilidad/paginación/ámbito/HTTP y regresión de registro/edición/asignación, workflow y recuperación de cookie. Release0 errores/advertencias y EF sin diferencias pendientes. Es una selección relacionada, no una nueva suite global.
- Primera selección:88/91 por motor. Dos aserciones comparaban CreatedAt recién generado con su lectura PostgreSQL de precisión microsegundo; se corrigieron para comparar contra la instantánea persistida previa. Otro fixture intentaba REGISTERED→DISCARDED saltándose UNDER_EVALUATION; ahora usa las transiciones autorizadas. Se conservaron los logs/TRX iniciales y se repitió toda la selección final91/91 en cada motor. Los ensamblados de negocio no cambiaron por esas correcciones de fixtures, comprobado por hash.
- Navegador/API/PostgreSQL17 reales y desechables: edición con motivo obligatorio; otra sesión actualizó1→2; el PUT obsoleto devolvió409 y mantuvo el borrador/revisión1. La comparación mostró2 sin escribir; tras reinicio explícito se guardó3. Asignación y retirada explícita generaron4/5 con sus motivos. Viewer pudo leer su incidente pero recibió denegación al abrir edición; no obtuvo candidatos ni formulario autorizado. Cierre de sesión comprobado.
- Desktop1280: documento/clientWidth1265 por barra vertical. Móvil390×844: ambos375px útiles; sin desbordamiento horizontal. Se revisó visualmente el nuevo panel de conflicto. Se comprobó por DOM que al cambiar de organización quedan cero opciones ocultas, título/motivo vacíos y datos anteriores limpios. Se reforzó luego la invalidación de solicitudes pendientes ante denegación, cubierta por la prueba39. El navegador registró tres mensajes de canal asíncrono cerrado sin stack de aplicación; no se afirma consola totalmente limpia ni auditoría completa WCAG.
- Base temporal final:dos incidentes y seis eventos(uno del incidente Viewer y cinco revisiones del incidente editado). La base habitual openirp_dev conserva exactamente su snapshot antes/después y33 migraciones; sin datos sintéticos habituales. No hubo nuevas inferencias ni cambios de modelo/razonamiento. Servicios temporales/certificados propios cerrados y contenedores habituales conservados.

[Matriz, TRX y hashes](../../artifacts/frontend-iteration3b/validation.json), [inventario](../../artifacts/frontend-iteration3b/edited-files.json), [conservación](../../artifacts/frontend-iteration3b/cleanup-verified.txt). Fuente y ensamblados actuales se registran separados de las entregas previas; no se atribuyen los globales históricos1426 al nuevo árbol.

### Evidencias visuales y continuación

Por preferencia del usuario se captura solo cuando sea necesario. En esta entrega se guardó **una única captura**, del conflicto en móvil, en `artifacts/frontend-iteration3b/evidencias/conflicto-revision-mobile.jpg`. La regla queda en AGENTS.md; se prefieren verificaciones DOM/contratos cuando bastan. Las capturas previas de3A son históricas.

Sigue **4A: activos afectados y contexto inicial de evaluación**, después capacidades/CIA/contexto/criticidad/severidad y cierre por subfases. No se implementan todos los módulos de una vez. Recuperación de contraseña, identidad de sesión detallada, administración completa y despliegue productivo conservan sus límites previos; no se simulan funciones ausentes.


## Entrega 4A · Activos afectados e inicio de evaluación (2026-10-31)

Entrega local completada en `apps/web` (versión0.5.0). Desde el detalle se consultan observaciones paginadas; se registra un activo observado sin inventariarlo, se asocia un activo activo de la propia organización o se vincula una observación existente sin sustituir su nombre/tipo/contexto/criticidad original. Criticidad desconocida se envía explícitamente como null. El formulario de inicio de evaluación confirma exclusivamente REGISTERED→UNDER_EVALUATION con motivo y revisión; no completa capacidades/CIA/contexto/criticidad/severidad ni permite cierre o reapertura desde esta entrega.

### Contratos y controles

- GET `/api/organizations/{org}/incidents/{incident}/assets?skip=0&limit=50` y GET `/api/organizations/{org}/assets?skip=0&limit=50`. Cursores acotados, sin parámetros ambiguos ni acceso al mantenimiento del inventario.
- POST `.../assets/reported`, POST `.../assets/from-inventory`, PUT `.../assets/{association}/link` y PUT `.../state`. Cuerpos por lista explícita, CSRF renovado en memoria y cookies HttpOnly intactas. El gateway exige origen/método/JSON y limita bytes UTF-8; permite lecturas y operaciones concretas, sin proxy administrativo genérico.
- Antes de abrir una operación se consulta `edit-context`, que conserva la autoridad de la API para escritores locales activos. Terminales se muestran sin acciones ordinarias. Viewer puede leer activos; la API deniega el contexto de escritura. PLATFORM_ADMIN no recibe permisos implícitos.
- Se congela la revisión de edición. Conflicto409 o resultado incierto conservan campos copiables y bloquean reenvíos; consultar la versión actual no modifica la base ni escribe. Descartar y revisar requiere acción explícita. La disponibilidad de inventario y duplicidad se revalidan en la API, incluso si hay páginas aún sin consultar o retiros concurrentes.
- Cambiar organización, sesión o navegación invalida respuestas tardías y limpia listas/opciones/campos ocultos. Cambiar de formulario mientras carga inventario reinicia los indicadores y descarta aquella respuesta. Una escritura confirmada seguida de fallo al leer el detalle no se reenvía.
- No se modificó código de API, esquema, migraciones ni permisos en esta entrega. Se consumen los servicios ya existentes. Las reglas de criticidad y severidad continúan en el servidor.

### Verificación y evidencia

- Sintaxis válida y **52/52 pruebas frontend**, sin fallidas/omitidas:39 previas,13 nuevas, más ampliación de la prueba HTTPS de gateway (origen/CSRF/límites UTF-8/bloqueo de administración). La primera ejecución sin elevación bloqueó dos conexiones de loopback con EACCES; con permiso pasaron. No fue un fallo de contrato.
- Release: **0 errores y0 advertencias**. **53 casos únicos relacionados de API por motor**, en dos selecciones disjuntas de32 y21, PostgreSQL17/18; mismos53 IDs por motor, todos aprobados, sin omisiones. Se amplió la primera selección porque varios métodos de pruebas de activos no contienen IncidentAsset en su nombre. EF sin cambios pendientes. No se ejecutó una nueva suite global y no se atribuye la global histórica1426 a este corte.
- Recorrido real con API y PostgreSQL17 desechables: motivo obligatorio; conflicto1→2 y comparación que conserva base1; registro explícito3 con criticidad null; vínculo4 que mantiene observación desconocida frente a inventario High; asociación desde inventario5; inicio de evaluación6 con severidad aún pendiente; historial con motivos. Dos incidentes y siete eventos contando el registro del incidente Viewer;33 migraciones solo en la base desechable.
- Viewer lee su incidente/activos y recibe denegación al intentar abrir escritura. Cambio de organización deja cero opciones de inventario y cero filas anteriores, nombre/motivo vacíos; cierre de sesión confirmado. Verificación DOM sin desbordamiento horizontal: escritorio1265/1265 y móvil375/375 con viewport390. Una captura necesaria para presentación móvil: `artifacts/frontend-iteration4a/evidencias/activos-afectados-mobile.jpg`.
- El navegador mostró tres mensajes asíncronos de canal cerrado sin stack de aplicación. No se atribuye una causa definitiva ni se declara consola enteramente limpia o auditoría WCAG completa. Los recorridos y controles descritos sí quedaron comprobados.
- El primer intento encontró la base habitual detenida antes de crear servicios. Al reanudar la verificación ya estaba activa; no se ejecutó su arranque desde esta entrega. Se realizaron solo lecturas: los snapshots antes/después son idénticos (33 migraciones, sin datos de prueba ni escrituras habituales). Quedaron activos los servicios habituales openirp-postgres y openirp-ollama. QA utilizó PostgreSQL17 Docker y PostgreSQL18 en clúster local desechable; sus bases/API/gateway fueron propios y ya están detenidos. IA deshabilitada durante pruebas, sin inferencia ni descargas.

[Matriz, hashes y TRX](../../artifacts/frontend-iteration4a/validation.json), [archivos editados](../../artifacts/frontend-iteration4a/edited-files.json), [estado conservado](../../artifacts/frontend-iteration4a/cleanup-verified.txt). Respaldos de fuentes anteriores en `artifacts/frontend-iteration4a/before`. Rama y HEAD conservados, sin commit/push/merge.

Sigue **4B: capacidades de respuesta del incidente**, con observaciones y revisión humana según contratos existentes; después CIA, contexto operativo, criticidad, severidad y cierre por subfases. Playbooks, ejecución, evidencias, revisión/IA y administración siguen pendientes en el frontend. La IA futura mantiene modelo local sin razonamiento.


## Entrega 4B · Capacidades de respuesta del incidente (2026-10-31)

Completada en `apps/web` versión0.6.0, reutilizando la API existente. Desde el detalle se consultan capacidades paginadas con disponibilidad efectiva, origen, vigencia del catálogo, perfil/nota organizacional y evaluación/limitaciones/motivo específicos. El formulario permite Available, Unavailable, Unknown o heredar mediante null explícito; no confunde Unknown con ausencia de evaluación. Restablecer herencia conserva la decisión histórica y permite mantener limitaciones independientes. La disponibilidad declarada permanece informativa, requiere revisión humana y no acredita suficiencia ni equivalencia técnica. Esta entrega no es la revisión administrativa de ejecución ni habilita IA/cierre.

### Contratos, concurrencia y permisos

- GET `/api/organizations/{org}/incidents/{incident}/capabilities?skip=0&limit=50`; PUT `.../capabilities/{capability}`. Gateway con rutas/métodos/UUID/paginación exactos, origen/JSON/CSRF y límites de bytes. No expone edición del perfil general ni catálogo global.
- El cliente valida formas/enums, coherencia de estado efectivo/origen, perfil sin declaración, identidad de evaluación, revisiones y respuesta del PUT. El servidor conserva la autoridad de organización/rol/estado; Viewer lee y es denegado al intentar abrir escritura, sin permiso implícito PLATFORM_ADMIN.
- Abrir una evaluación vuelve a consultar `edit-context` y la página de la capacidad. Fija expectedRevision, expectedOrganizationCapabilityRevision y expectedCatalogRevision: los campos del formulario nunca sustituyen esos valores. Si la capacidad cambia de página o la revisión difiere entre consultas se requiere actualizar la lista. Las páginas se consultan por separado, sin afirmar snapshot global congelado del perfil.
- Catálogo inactivo muestra Unknown efectivo y conserva los datos históricos. Solo ofrece confirmar herencia; las evaluaciones explícitas están bloqueadas. El servidor revalida las tres revisiones y la vigencia. Cambios generales pueden causar409 aunque no avance el incidente.
- Conflicto o resultado incierto conservan campos copiables y bloquean replay. Comparar relee el contexto sin adoptar revisiones ni guardar. Descartar/actualizar es explícito. Doble envío o navegación durante guardado no crea otra operación; una lectura fallida posterior a respuesta confirmada tampoco la repite.
- Cambiar sesión/organización/navegación invalida respuestas tardías y limpia filas, opciones, limitaciones, motivos y snapshots privados. Al editar se oculta la lista anterior para mostrar la base recién consultada.
- Sin modificaciones de código API, entidades, migraciones ni permisos. Sin inferencia, descarga o uso de IA externa; la política futura sigue local sin razonamiento.

### Verificación y evidencias

- **65/65 frontend**, sin fallidas/omitidas:52 anteriores más13 nuevas. Incluye triple revisión, herencia/null versus Unknown, fuente/estado coherente, catálogo inactivo, página desplazada, dependencia cambiada sin revisión de incidente, respuestas tardías, permisos, replay incierto y doble envío. Se amplió la prueba HTTPS con CSRF/origen/Unicode y bloqueo de edición de perfil general.
- Build Release **0 errores y0 advertencias**. **44/44 por motor PostgreSQL17/18**, mismos44 IDs únicos:29 casos existentes de capacidades más15 de contexto de escritura. EF sin cambios pendientes. Selección relacionada; no se repitió ni se atribuye aquí la suite global histórica1426.
- Navegador/API/PostgreSQL17 desechables: perfil Available revisión1, incidente1; otra sesión cambia solo el perfil a Unavailable revisión2; el PUT obsoleto recibe409 y conserva base incidente1/perfil1. Comparación muestra incidente1/perfil2, sin reenvío. Tras descarte explícito se guarda Unknown en incidente2, y luego herencia en3 manteniendo limitaciones. Historial contiene CAPABILITY_ASSESSED y CAPABILITY_INHERITED y conserva el mismo assessmentId, verificado además por HTTP; el perfil permanece en2 y la severidad sigue null.
- Viewer consulta capacidades de su propia organización y recibe denegación al abrir evaluación. Al cambiar de organización quedan cero filas/opciones y limitaciones/motivo vacíos. Cierre de sesión confirmado. En este recorrido no se registraron errores de consola en la consulta realizada; no equivale a una auditoría completa del navegador o WCAG.
- Diseño sin desbordamiento horizontal comprobado por DOM: escritorio1148/1148 y móvil375/375 con viewport390×844. **Una sola captura necesaria** del conflicto móvil archivada en `artifacts/frontend-iteration4b/evidencias/capacidades-conflicto-perfil-mobile.jpg`. El resto se verificó por DOM/HTTP/contratos.
- El puerto7744 ya estaba ocupado; se conservó ese servidor y QA usó7844/7845/55436. PostgreSQL17 Docker y PostgreSQL18 en clúster local, ambos desechables. Migraciones33 solo sobre bases de prueba. La base habitual conserva exactamente su snapshot antes/después y no recibió migraciones ni datos sintéticos. Los servicios/certificados QA propios quedaron retirados; se preservaron servicios y procesos ajenos.

[Matriz/TRX/hashes](../../artifacts/frontend-iteration4b/validation.json), [inventario de fuentes](../../artifacts/frontend-iteration4b/edited-files.json), [conservación](../../artifacts/frontend-iteration4b/cleanup-verified.txt), [recibos HTTP](../../artifacts/frontend-iteration4b/http-receipts.json). Fuentes previas respaldadas en `artifacts/frontend-iteration4b/before`. Rama/HEAD preservados; sin commit/push/merge.

Si el gateway ya estaba ejecutándose antes de4B, reiniciarlo desde su terminal y recargar la página para incorporar los módulos/rutas nuevos; no hay hot reload del servidor. No se detuvieron servidores del usuario.

Sigue **4C: evaluación de impacto CIA**; después contexto operativo, criticidad, severidad y cierre por subfases. Administración de organizaciones permanece planificada como flujo PLATFORM_ADMIN autenticado con primer ORG_ADMIN transaccional, sin registro público; todavía no forma parte del frontend entregado.


## Entrega 4C · Evaluación de impacto CIA (2026-10-31)

Completada en `apps/web` versión0.7.0 con la API existente. Desde el detalle se consulta y evalúa confidencialidad, integridad y disponibilidad. Cada dimensión admite null explícito (Desconocido / pendiente), None (Sin impacto constatado), Low, Medium o High. No se convierte ausencia de información en ausencia de impacto; se permiten evaluaciones parciales y volver a desconocido con motivo. Completar CIA no completa por sí solo contexto, criticidad ni severidad; la clasificación sigue siendo autoridad del servidor.

### Contratos y comportamiento

- Lectura mediante GET del incidente; apertura de edición mediante GET `edit-context` autorizado y vigente. PUT `/api/organizations/{org}/incidents/{incident}/impact` envía exclusivamente las tres dimensiones explícitas, reason y expectedRevision. Origen/JSON/CSRF y cookies intactas en el gateway; sin nuevos permisos ni endpoint GET /impact simulado.
- El cliente valida dimensiones, tipos, coherencia de isImpactAssessmentComplete, organización/identidad y exactitud de la revisión/valores confirmados. El motivo es obligatorio hasta2000 caracteres; cambios nulos o None requieren selección explícita. No se guardan borradores/tokens en almacenamiento persistente.
- Se congela la revisión al abrir edición. Conflicto409 mantiene las selecciones y el motivo; la comparación separada muestra los tres valores actuales sin adoptar revisión ni reenviar. Resultado incierto bloquea replay y exige revisar impacto/historial. Un fallo de lectura después de una respuesta confirmada tampoco repite la escritura.
- Cambio de organización, sesión o navegación invalida respuestas tardías y limpia campos, opciones y snapshots privados. Doble envío/navegación durante guardado no genera otra evaluación. Terminales se consultan sin edición; Viewer puede leer y recibe denegación al abrir escritura, sin permisos globales implícitos.
- El historial muestra las tres dimensiones de cada evento IMPACT_ASSESSED junto a revisión y motivo. Se validan también esos snapshots y se conserva la diferencia None/null, incluso después de modificar la evaluación vigente. Los textos se insertan como texto, incluidos motivos con etiquetas sintéticas.
- Sin cambios de fuentes C#, esquema, migraciones o permisos. IA deshabilitada durante QA, sin inferencia, descarga ni fallback.

### Verificación y evidencia

- Sintaxis válida y **79/79 frontend**, sin fallidas/omitidas:65 anteriores más14 nuevas. Casos CIA parcial/completa/desconocida, cuerpos explícitos, motivo, validación de recibos/historial, revisión fija, comparación, incertidumbre/doble envío, autorización y aislamiento. Transporte HTTPS ampliado para método/origen/JSON/CSRF y motivo Unicode máximo.
- Release **0 errores y0 advertencias**. **40/40 casos relacionados por motor PostgreSQL17/18**, mismos40 IDs:25 existentes de impacto y15 de contexto. EF sin cambios pendientes. No nueva suite global; la global histórica1426 no se atribuye a este corte.
- Browser/API/PostgreSQL17 desechables: primera edición basada en1; otra sesión actualiza el incidente a2; conflicto conserva None/null/High y base1, comparación muestra2 sin reenvío. Tras descarte explícito, CIA parcial None/null/High en3; completa None/Low/High en4; vuelta a null/null/null en5. Historial anterior intacto y severidad siempre null por otras entradas pendientes. Lectura HTTP adicional comprueba revisiones y snapshots originales.
- Viewer lee CIA de su propia organización y no obtiene formulario autorizado de escritura. Cambio de organización deja cero opciones en los tres selects, motivo/base/comparación vacíos. Cierre de sesión confirmado. Tres mensajes de canal asíncrono cerrado sin stack de aplicación fueron registrados por el navegador; no se atribuye una causa definitiva ni se afirma auditoría completa WCAG/consola.
- Sin desbordamiento horizontal por DOM: escritorio1163/1163, móvil375/375 con viewport390×844. **Una sola captura necesaria** de CIA parcial móvil: `artifacts/frontend-iteration4c/evidencias/impacto-cia-parcial-mobile.jpg`. El resto se verificó por DOM/HTTP/contratos.
- QA en puertos7944/7945/55437, PostgreSQL17 Docker y PostgreSQL18 en clúster local desechable.33 migraciones exclusivamente en bases de prueba; dos incidentes y seis eventos al cierre. Snapshot habitual idéntico antes/después, sin escrituras/migraciones/semillas habituales. Se retiraron solo servicios/certificados propios, conservando procesos ajenos y servidores habituales.

[Matriz/TRX/hashes](../../artifacts/frontend-iteration4c/validation.json), [archivos editados](../../artifacts/frontend-iteration4c/edited-files.json), [conservación](../../artifacts/frontend-iteration4c/cleanup-verified.txt), [recibos HTTP](../../artifacts/frontend-iteration4c/http-receipts.json). Fuentes anteriores respaldadas en `artifacts/frontend-iteration4c/before`. Rama/HEAD preservados, sin commit/push/merge.

Reiniciar el gateway preexistente desde su terminal y recargar la página para cargar los módulos y la ruta nuevos; no hay hot reload del servidor y no se detuvieron procesos del usuario. Sigue **4D: contexto operativo del incidente**, después criticidad, severidad y cierre por subfases. Registro administrativo de organizaciones sigue planificado sin registro público.


## Entrega 4D · Contexto operativo del incidente (2026-10-31)

Completada en `apps/web` versión0.8.0. Consulta y evaluación de alcance (Single, Multiple, OrganizationWide) e impacto operativo (None, Degraded, MajorInterruption, CriticalInterruption). Ambos admiten null explícito y se distinguen Desconocido / pendiente y Sin impacto operativo constatado. Se permiten contexto parcial, completo y retorno a desconocido con motivo. Completar contexto no completa CIA/criticidad/severidad; la clasificación conserva la autoridad del servidor.

### Contratos y controles

- Lectura mediante GET del incidente; edición mediante GET `edit-context` autorizado/vigente. PUT `/api/organizations/{org}/incidents/{incident}/context` envía solo scope, operationalImpact, reason y expectedRevision. No se expone un GET /context inexistente. Gateway exacto por UUID/método/parámetros y exige origen/JSON/CSRF; cookies intactas y motivo hasta2000 caracteres.
- Validación de enums por campo (None solo corresponde al impacto, no al alcance), desconocidos explícitos, coherencia de isContextAssessmentComplete, identidad/organización, revisión y ambos valores confirmados. El historial muestra y valida los snapshots CONTEXT_ASSESSED con sus valores originales y motivo.
- Revisión congelada al editar. Conflicto409 conserva selecciones/motivo; la comparación no adopta revisiones ni escribe. Resultado incierto bloquea replay; actualizar/descartar requiere acción explícita. Doble envío, respuestas tardías, denegación y fallo de lectura después de éxito se tratan sin repetir escrituras ni conservar información de otra organización.
- Viewer puede leer y recibe denegación al abrir escritura. Terminales conservan consulta sin edición. El cambio de organización/sesión limpia selects, motivo, base/comparación y snapshots privados. Sin permisos globales implícitos ni registro público.
- API C#, esquema y migraciones conservados; IA deshabilitada durante QA, sin inferencias ni descargas. Esta entrega reutiliza servicios existentes.

### Verificación

- Sintaxis válida, **91/91 pruebas frontend**, sin fallidas/omitidas:79 anteriores más12 nuevas. Cubren las12 combinaciones completas válidas, contexto parcial/desconocido, None por campo, contratos/CSRF, snapshots, conflictos, incertidumbre/doble envío, permisos y aislamiento. Transporte HTTPS ampliado para /context, origen/JSON/método/CSRF y motivo Unicode.
- Build Release **0 errores y0 advertencias**. **50/50 casos relacionados por motor PostgreSQL17/18**, mismos50 IDs:35 existentes de contexto y15 de contexto de edición. EF sin cambios pendientes. No nueva suite global; las1426 históricas no se atribuyen a este corte.
- Browser/API/PostgreSQL17 desechables: edición basada en1; otra sesión actualiza a2;409 conserva scope=null/operationalImpact=None y base1, comparación muestra2 sin reenviar. Tras descarte, contexto parcial null/None en3; completo Multiple/Degraded en4; retorno null/null en5. Historial preserva los tres snapshots. HTTP adicional confirma revisiones, valores originales, severidad null y CIA/criticidad sin cambios.
- Viewer consulta contexto propio y no obtiene formulario autorizado de escritura. Cambiar organización deja cero opciones en ambos selects, motivo/base/comparación vacíos. Cierre de sesión confirmado. Se observaron tres mensajes de canal asíncrono cerrado sin stack de aplicación; no se establece causa ni se afirma auditoría completa de consola/WCAG.
- DOM: escritorio1163/1163 y móvil375/375, viewport390×844, sin desbordamiento horizontal. Se intentó guardar evidencia fullPage del parcial/completo, pero ambos archivos quedaron recortados fuera del viewport. Se conservan los dos intentos y una captura de viewport desplazado que muestra ambos valores completos: **`artifacts/frontend-iteration4d/evidencias/contexto-operativo-valores-mobile.jpg`**. Fueron tres capturas en total por esa limitación; no se capturó cada interacción.
- QA en8044/8045/55438, PostgreSQL17 Docker y PostgreSQL18 en clúster local desechable.33 migraciones solo en bases de prueba; dos incidentes/seis eventos al cierre. Snapshot habitual idéntico antes/después, sin escrituras/migraciones/semillas habituales. Solo servicios/certificados QA propios retirados; procesos ajenos y servidores habituales conservados.

[Matriz/TRX/hashes](../../artifacts/frontend-iteration4d/validation.json), [inventario](../../artifacts/frontend-iteration4d/edited-files.json), [conservación](../../artifacts/frontend-iteration4d/cleanup-verified.txt), [recibos HTTP](../../artifacts/frontend-iteration4d/http-receipts.json). Respaldos de fuentes anteriores en `artifacts/frontend-iteration4d/before`. Rama/HEAD preservados; sin commit/push/merge.

Reiniciar el gateway preexistente desde su terminal y recargar para cargar módulos/ruta nuevos; no se detuvieron servidores del usuario. Sigue **4E: evaluación de criticidad del incidente**, después severidad y cierre por subfases.


## Entrega 4E · Evaluación de criticidad (2026-10-31)

Completada en `apps/web` versión0.9.0, reutilizando la API existente. Consulta/evaluación de criticidad del incidente con High, Medium, Low, NotApplicable o null explícito. La interfaz distingue No aplica, Desconocida registrada y Sin evaluación vigente. El nivel original reportado de los activos se conserva; registrar/asociar/vincular activos invalida la evaluación y exige reevaluación explícita. Completar criticidad no completa CIA/contexto/severidad.

### Contratos y controles

- GET del incidente y GET `edit-context` para edición autorizada/vigente. PUT `/api/organizations/{org}/incidents/{incident}/criticality` envía solo assessedCriticality, reevaluationJustification, reason y expectedRevision. Gateway por UUID/método/ruta exactos, origen/JSON/CSRF y límites de bytes. Sin GET /criticality inventado ni cambios de permisos.
- Motivo obligatorio y justificación separada, ambos hasta2000 caracteres. La UI detecta reducciones de la evaluación vigente; el servidor comprueba además todos los reportes y la última decisión histórica no nula, incluso después de reset o invalidación. No aplica con activos también exige justificación. Si esas condiciones adicionales producen400, conserva campos y explica la revisión necesaria. No se calcula una línea base incompleta usando una sola página de activos/historial.
- La lectura valida nivel, estado completo y revisión de evaluación. La respuesta de guardado confirma identidad/organización, revisión siguiente, nivel y revisión de evaluación. Revisión de edición fija;409 o resultado incierto bloquean replay, la comparación no adopta versiones y una lectura fallida posterior a éxito no repite la operación. Se admite reevaluar el mismo nivel con motivo nuevo.
- El historial muestra nivel, conteo de activos reportados, desconocidos y justificación de reevaluación. Se validan estructura de evidencia, decisión anterior, revisión del contexto y digest registrado por el servidor, sin calcularlo en el navegador ni exponer metadatos de otra organización. No se cambia la observación original del activo.
- Viewer puede leer y recibe denegación al abrir escritura. Terminales conservan consulta sin edición; sin permisos implícitos PLATFORM_ADMIN. Cambio de organización/sesión invalida respuestas tardías y limpia opciones, motivo, justificación, base y comparación.
- El botón explícito «Descartar formulario y actualizar criticidad» descarta directamente el borrador y consulta la versión vigente. Otras salidas con borrador siguen solicitando confirmación para evitar pérdida accidental. API C#, esquema y migraciones sin cambios; QA sin inferencia/descarga/IA externa.

### Verificación

- Sintaxis válida y **104/104 pruebas frontend**, sin fallidas/omitidas:91 anteriores más13 nuevas. Cuerpos exactos/CSRF, desconocido/no aplica/vigencia, recibos, historia y decisión anterior tras reset, reducción400, conflicto/invalidación, incertidumbre/doble envío, aislamiento/denegación y fallo de lectura después de éxito. HTTPS ampliado para criticidad, método/origen/JSON, CSRF y motivo/justificación Unicode máximos.
- Primera pasada103/104: un fixture usaba undefined como parámetro con valor predeterminado y generaba High en vez de omitir el campo. Se corrigió solo el fixture y se repitió la suite completa; log inicial conservado. Tras ajustar el descarte explícito se repitió nuevamente104/104.
- Release **0 errores y0 advertencias**. **58/58 relacionados por motor PostgreSQL17/18**, mismos58 IDs:43 existentes de criticidad y15 de contexto de edición. EF sin cambios pendientes. Sin nueva regresión global ni atribución de las1426 históricas a este corte.
- Browser/API/PostgreSQL17 desechables: activo original High en2; conflicto2→3 conserva selección/base; High en4, desconocida en5; bajar a Low sin justificación es rechazado400 y no avanza revisión. Con justificación separada se guarda6, manteniendo la decisión previa High de4. Nuevo activo en7 invalida la criticidad; reevaluación High en8 usa dos activos, uno de criticidad desconocida. Un segundo conflicto8→9 comprueba el descarte directo final sin escribir otra evaluación; la evaluación vigente sigue registrada en8.
- HTTP adicional confirma decisiones4/5/6/8, justificación de reducción, invalidación7, original High de2 intacto, fuentes/conteos actuales y severidad null. El diálogo nativo del descarte inicial bloqueó la pestaña QA; se recuperó en otra pestaña del mismo navegador. Se sustituyó la doble confirmación del botón explícito y se comprobó el flujo final de punta a punta tras recargar los módulos. No se afirma validación exhaustiva de todos los diálogos nativos del sitio.
- Viewer consulta criticidad propia y recibe denegación al editar; cambio de organización deja cero opciones, motivo/justificación/base/comparación vacíos. Cierre de sesión confirmado; la consulta final de errores de consola no mostró entradas. No equivale a auditoría completa WCAG/navegador.
- DOM sin desbordamiento horizontal: escritorio1280/1280 y móvil375/375, viewport390×844. **Una sola captura necesaria**, de viewport desplazado con nivel y revisión visibles: `artifacts/frontend-iteration4e/evidencias/criticidad-vigente-mobile.jpg`. La captura muestra la vista vigente en8; el ajuste posterior del manejador de descarte no cambió esa presentación.
- QA en8144/8145/55439, PostgreSQL17 Docker y PostgreSQL18 en clúster local desechable.33 migraciones solo sobre bases de prueba; dos incidentes/diez eventos al cierre. Snapshot habitual idéntico antes/después, sin escrituras/migraciones/semillas habituales. Solo servicios/certificados QA propios retirados y procesos ajenos conservados.

[Matriz/TRX/hashes](../../artifacts/frontend-iteration4e/validation.json), [inventario](../../artifacts/frontend-iteration4e/edited-files.json), [conservación](../../artifacts/frontend-iteration4e/cleanup-verified.txt), [recibos HTTP](../../artifacts/frontend-iteration4e/http-receipts.json). Respaldos de fuentes anteriores en `artifacts/frontend-iteration4e/before`. Rama/HEAD preservados; sin commit/push/merge.

Reiniciar el gateway preexistente desde su terminal y recargar para cargar módulos/ruta nuevos; no se detuvieron servidores del usuario. Sigue **4F: clasificación y reevaluación de severidad**, después ciclo de vida y cierre por subfases.


## Entrega 4F · Clasificación y reevaluación de severidad (2026-10-31)

Completada en `apps/web` versión0.10.0. Consulta separada de severidad actual, estado Sin evaluar/Pendiente/Clasificada, máximo histórico, versión de regla y revisión del último cálculo. Muestra las seis entradas actuales y permite abrir CIA, contexto y criticidad para revisarlas. La matriz v1 se ejecuta exclusivamente en el servidor; el navegador no decide un nivel ni autoriza ejecución o cierre.

### Contratos y controles

- GET del incidente para lectura y GET `edit-context` autorizado para edición. PUT `/api/organizations/{org}/incidents/{incident}/severity` envía únicamente reason y expectedRevision. Sin selector manual de nivel/regla ni GET /severity inventado. Gateway exacto por UUID/método/ruta, origen, JSON y CSRF; motivo obligatorio hasta2000 caracteres.
- Sin evaluar conserva el criterio aprobado para incidentes antiguos: primer cálculo explícito, máximo desde ese cálculo y sin reescribir eventos previos. Pending conserva severity=null cuando falta una entrada. En incidentes con regla activa, CIA/contexto/criticidad o activos pueden recalcular automáticamente. El máximo histórico no baja, incluso al volver a Pending.
- Lectura y recibos validan estado, niveles, identidad/organización, revisión y máximo. La respuesta de escritura debe confirmar revisión siguiente, regla v1 y cálculo en esa revisión. Una regla desconocida sigue siendo consultable y deshabilita reevaluación desde esta pantalla.
- Revisión congelada,409 conserva motivo/base, comparación solo de lectura sin adoptar revisiones. Resultado incierto bloquea replay; éxito confirmado seguido de fallo de lectura tampoco repite la operación. Descarte explícito directo y navegación con borrador protegida. Denegación, cambio de organización y sesión invalidan respuestas tardías y limpian motivo, base, comparación y entradas privadas.
- Historial muestra regla/código aplicado, nivel, máximo y seis entradas del evento original. Se validan enums, revisión, metadatos y máximo no decreciente dentro del recibo. Los eventos ordinarios sin cálculo conservan su snapshot y no reciben uno inventado. API C#, permisos y migraciones sin cambios. QA sin inferencia ni descarga de modelos; configuración local sin razonamiento conservada.

### Verificación

- Sintaxis válida y **116/116 frontend**, sin fallidas/omitidas:104 anteriores más12 nuevas. Contratos exactos/CSRF, primera evaluación, Pending con máximo, recibos inválidos, historia, versión desconocida, concurrencia, incertidumbre, doble envío, aislamiento y permisos. Transporte HTTPS ampliado para severidad, origen/método/CSRF y motivo Unicode.
- Release **0 errores y0 advertencias**; **70/70 relacionados por motor PostgreSQL17/18**, mismos70 IDs, EF sin cambios pendientes. No nueva suite global; las1426 históricas no se atribuyen a este corte.
- Browser/API/PostgreSQL17 desechables: clasificación Critical en4; otra sesión edita5 y el formulario basado en4 recibe409. Comparar muestra5 conservando base4; tras descarte se confirma6. CIA sin impacto en7 produce Low, conservando máximoCritical. Alcance desconocido en8 vuelve a Pending; reevaluación explícita en9 conserva severity=null y máximoCritical.
- HTTP adicional verifica las nueve revisiones, entradas originales High en4/None en7/scope=null en8, clasificaciones4/6/7/8/9 y ausencia de cálculo inventado en la edición5. Viewer puede consultar su incidente y recibe403 al abrir contexto de edición; lectura cruzada rechazada404. Cambio de organización/denegación limpia campos y entradas privadas; cierre de sesión confirmado. Se observaron tres errores de canal asíncrono cerrado sin stack de aplicación; no se atribuye causa. Registro en browser-console.json, sin afirmar auditoría completa WCAG/navegador.
- Sin desbordamiento horizontal en DOM: escritorio scrollWidth1148 con viewport1163, móvil375 con viewport390×844. **Una sola captura necesaria**, de viewport desplazado: `artifacts/frontend-iteration4f/evidencias/severidad-pendiente-maximo-mobile.jpg`, con Pending, máximoCritical y revisión9 visibles. Se restableció el viewport al terminar.
- QA en8244/8245/55440; PostgreSQL17 Docker y PostgreSQL18 en clúster local desechable.33 migraciones solo en pruebas; dos incidentes/diez eventos al cierre. Snapshot habitual idéntico antes/después, sin escrituras/migraciones/semillas habituales. Solo servicios/certificados QA propios retirados; procesos ajenos conservados.

[Matriz/TRX/hashes](../../artifacts/frontend-iteration4f/validation.json), [inventario](../../artifacts/frontend-iteration4f/edited-files.json), [conservación](../../artifacts/frontend-iteration4f/cleanup-verified.txt), [recibos HTTP](../../artifacts/frontend-iteration4f/http-receipts.json). Respaldos de fuentes anteriores en `artifacts/frontend-iteration4f/before`. Grafo estructural actualizado mediante AST local, sin IA externa. Rama/HEAD preservados; sin commit/push/merge.

Para probar, iniciar o reiniciar el gateway desde su terminal y recargar el navegador para cargar módulos y ruta nuevos. Sigue **4G: ciclo de vida y preparación de cierre**, después evaluación/aceptación de riesgo y cierre según contratos. No se afirma frontend completo. La administración de organizaciones con PLATFORM_ADMIN y primer ORG_ADMIN continúa planificada; sin registro público.


## Entrega 4G · Ciclo de vida y preparación de cierre (2026-11-02)

Completada en `apps/web` versión0.11.0. Permite pasar a evaluación/respuesta, registrar resolución, retroceder, descartar desde evaluación y reabrir incidentes terminales a evaluación. Solo presenta destinos correspondientes al estado de origen; el servidor revalida permisos, revisión y transición. Resolver no equivale a cerrar. La aceptación de riesgo y la decisión de cierre se incorporarán en4H y siguientes.

### Contratos y controles

- Lectura del incidente y GET `/api/organizations/{org}/incidents/{incident}/closure-readiness`, vinculados a la misma identidad/organización/revisión/estado. Si las consultas no coinciden, no se habilita un formulario sobre datos mezclados. Diagnóstico sin escrituras: clasificación, responsable activo, aprobación por máximo histórico, riesgo vigente, solicitud de cierre, aviso/continuidad, conteos de ejecuciones/tareas/evidencias, archivos no disponibles y excepciones históricas.
- Los bloqueos se muestran según el servidor; desconocidos reciben mensaje conservador. Contadores históricos no certifican autorización o suficiencia técnica. La consulta exige revisión humana y no verifica físicamente archivos. No transforma un diagnóstico sin bloqueos en autorización para cerrar.
- Edición mediante GET `edit-context` autorizado para escritores. canEdit=false en terminales impide edición ordinaria, pero una respuesta autorizada permite ofrecer exclusivamente reapertura en ciclo de vida. Viewer recibe403 al abrir contexto de edición. Sin permiso implícito PLATFORM_ADMIN ni registro público.
- PUT `/state` envía solo targetState, resolution, reason y expectedRevision. Resolución obligatoria hasta4000 caracteres exclusivamente al pasar a Resolved; motivo obligatorio hasta2000. Los demás destinos envían resolution=null. Al volver desde Resuelto se retira la resolución vigente y se conserva su snapshot histórico. No se envía un contexto de cierre en transiciones ordinarias ni se exponen nuevas rutas de aceptación/solicitud/decisión de cierre.
- Revisión fija;409 conserva destino/motivo/resolución y la comparación no adopta revisiones ni escribe. Incertidumbre bloquea replay; lectura fallida tras éxito tampoco repite la transición. Descarte explícito directo; cambio de organización/sesión y denegación limpian formularios, entradas de diagnóstico, base y comparación e invalidan respuestas tardías.
- Validación de estados/recibos y máximo no decreciente; historial muestra origen/destino y resolución del evento original. Ninguna transición ordinaria inventa un nuevo cálculo de severidad. Gateway exacto por UUID/método/parámetros, origen/JSON/CSRF y límites de bytes; API C#, esquema y migraciones sin cambios. IA sin inferencias/descargas; configuración local sin razonamiento conservada.

### Verificación

- Sintaxis válida y **129/129 frontend**, sin fallidas/omitidas:116 anteriores más13 nuevas. Contrato/CSRF, ocho transiciones previas al cierre, incluidas reaperturas desde ambos terminales, resolución/recibos, diagnóstico/riesgo/conteos, snapshots, conflictos, doble envío/incertidumbre, permisos, aislamiento y error tras escritura confirmada. HTTPS ampliado para lectura de diagnóstico, métodos, origen y resolución/motivo Unicode máximos.
- Release **0 errores y0 advertencias**. **88/88 relacionados por motor PostgreSQL17/18**, mismos88 IDs, seleccionando ciclo de vida, preparación de cierre y contexto de edición. EF sin cambios pendientes; sin nueva suite global ni atribuir las1426 históricas a este corte.
- Browser/API/PostgreSQL17 desechables: incidente clasificadoCritical en4, evaluación5, otra sesión edita6. Transición basada en5 recibe409; comparación muestra6 y conserva base5. Tras descarte se confirma respuesta7. Resolver sin descripción queda bloqueado en UI; con descripción se registra8. Vuelta a respuesta9 retira la resolución vigente, evaluación10, descarte11 y reapertura12. El editor terminal solo ofreció evaluación.
- Recibos HTTP confirman las12 revisiones, resolución original en8 intacta, actualnull, transiciones5/7/8/9/10/11/12, máximoCritical y cálculo original en4 sin otro inventado. Diagnóstico final exige riesgo vigente, incidente resuelto, resolución y responsable activo; mantiene aprobación administrativa requerida. Viewer puede leer200 y no editar403; consulta cruzada404. Limpieza de campos/diagnóstico por organización y cierre de sesión comprobados.
- DOM sin desbordamiento horizontal: escritorio scrollWidth1148 con viewport1163; móvil375 con viewport390×844. Viewport restablecido. **Una sola captura necesaria**, de escritorio desplazado con estado/revisión12 y requisitos visibles: `artifacts/frontend-iteration4g/evidencias/ciclo-vida-reapertura-requisitos.jpg`. Se observaron seis errores de canal asíncrono cerrado sin stack de aplicación, en dos grupos de tres; no se atribuye causa. Registro en browser-console.json, sin afirmar auditoría completa WCAG/navegador.
- QA en8344/8345/55441;33 migraciones solo en bases desechables. Dos incidentes/13 eventos al cierre. Snapshot habitual idéntico antes/después, sin escrituras/migraciones/semillas habituales. Solo procesos, contenedores y certificados QA propios retirados; servicios ajenos conservados.

[Matriz/TRX/hashes](../../artifacts/frontend-iteration4g/validation.json), [archivos editados](../../artifacts/frontend-iteration4g/edited-files.json), [conservación](../../artifacts/frontend-iteration4g/cleanup-verified.txt), [recibos HTTP](../../artifacts/frontend-iteration4g/http-receipts.json). Respaldos de fuentes previas en `artifacts/frontend-iteration4g/before`; grafo AST y HTML locales actualizados sin IA externa. Rama/HEAD preservados, sin commit/push/merge.

Para probar, iniciar o reiniciar el gateway desde su terminal y recargar. Próximo **4H: evaluación y aceptación de riesgo residual por ORG_ADMIN**, después cierre directo/solicitud/aprobación según máximo histórico y contexto vigente. Continúan planificados playbooks, ejecución, evidencias, IA supervisada y administración de organizaciones, sin registro público. No se afirma frontend terminado.


## Entrega 4H · Evaluación y aceptación de riesgo residual (2026-11-02)

Completada en `apps/web` versión0.12.0. Consulta de vigencia, aceptación/rechazo, resolución, entradas de clasificación y contexto de cierre. Formulario administrativo con evaluación, motivo, decisión explícita, declaración de relación con el responsable y justificación separada si evalúa su propio incidente. El historial paginado conserva decisiones anteriores; aceptar el riesgo no cierra ni omite la aprobación adicional por máximo histórico alto/crítico. Esas decisiones de cierre continúan en4I.

### Contratos y controles

- Snapshot mediante incidente y GET `closure-readiness`, vinculados a identidad/organización/revisión/estado. Se muestra la vigencia autorizada por el servidor, no una inferencia por fecha o por aceptación histórica. Cambios de contexto o de autorización pueden dejar una decisión anterior como histórica/no vigente.
- GET `/api/organizations/{org}/incidents/{incident}/closure-risk-reviews?afterRevision=…&limit=50` devuelve un arreglo; el cliente valida incidente, IDs, revisión estrictamente creciente, campos, declaración/justificación y límite. Página de50 conserva cursor por última revisión y requiere consulta posterior para determinar fin; no inventa totales. Los registros posteriores al snapshot requieren actualizar, evitando mezclarlos con una revisión anterior.
- POST de la misma ruta envía únicamente acceptResidualRisk, assessment, reason, selfReview, selfReviewJustification, expectedIncidentRevision y expectedClosureContext. Revisión y token opaco de cierre quedan congelados al abrir el formulario. El token de la evaluación devuelta no se confunde con el de cierre enviado. No se calculan hashes ni se muestran/persisten tokens en interfaz, URLs o almacenamiento del navegador.
- Decisión y relación con el responsable sin valor asumido. Evaluación hasta4000 caracteres, motivo hasta2000 y justificación propia hasta2000; sin NUL. selfReview=false envía justificaciónnull incluso si existió texto oculto previo. La declaración debe coincidir con la asignación del servidor. La respuesta confirma decisión, textos normalizados, declaración y revisión siguiente, sin reutilizar la identidad anterior.
- Solo ORG_ADMIN activo de la propia organización puede escribir, validado por la API. La interfaz no dispone de /me ni deduce un permiso administrativo global: la acción se etiqueta ORG_ADMIN y los permisos se revalidan en cada POST. GET de contexto de edición filtra Viewer; un escritor sin rol administrativo tampoco adquiere permiso por obtener ese contexto. Sin cambios de API ni nuevas rutas para permisos/registro público.
-409 conserva todos los campos, revisión y contexto originales; comparar nunca adopta el nuevo contexto ni escribe, incluso si cambió sin avanzar la revisión. Incertidumbre y resultados incompletos bloquean replay; fallo de lectura posterior a escritura confirmada tampoco repite. Descarte explícito directo, respuestas por generación de organización/sesión y limpieza de snapshots privados ante denegación/cambio de organización.
- Historial con narrativa, motivo, autor/revisión, evaluación propia y justificación separada; diferencia evaluación vigente, última histórica no vigente y anteriores sustituidas. Textos mediante textContent. Gateway exacto GET/POST, paginación acotada sin parámetros duplicados, CSRF/origen/JSON y32KB para el POST Unicode máximo. No se exponen decisiones de cierre ni se automatiza aceptación. API C#, esquema y migraciones sin cambios; QA sin inferencia/descarga de modelos, configuración local sin razonamiento conservada.

### Verificación

- Sintaxis válida y **144/144 frontend**, sin fallidas/omitidas:129 anteriores más15 nuevas. Contratos/CSRF, decisiones false explícitas, justificación, NUL/longitudes, recibos inválidos, paginación, contexto alterado sin revisión, historial/estado, permisos, respuestas tardías, doble envío/incertidumbre y fallo de lectura tras éxito. HTTPS ampliado para GET/POST de riesgo y evaluación/motivo/justificación Unicode máximos. Se actualizó el caso anterior que bloqueaba esta ruta antes de habilitar4H.
- Release **0 errores y0 advertencias**; **79/79 relacionados por motor PostgreSQL17/18**, mismos79 IDs, seleccionando riesgo residual, preparación de cierre y contexto de edición. EF sin cambios pendientes. No nueva suite global ni atribución de las1426 históricas a este corte.
- Browser/API/PostgreSQL17 desechables: incidente clasificadoCritical en4, responsable asignado5, resuelto8. Faltas de decisión y justificación propia quedan bloqueadas en UI. Otra sesión actualiza9; evaluación basada en8 recibe409. Comparación muestra9/contexto distinto y conserva base8; tras descarte se registra rechazo10 y aceptación11, ambos con declaración propia y justificación separada.
- Segunda sesión pasa a respuesta12 y vuelve a resolver13: aceptación11 queda histórica/no vigente sin borrar10/11. Otro ORG_ADMIN, distinto del responsable, registra aceptación14 declarando selfReview=false, justificaciónnull. La interfaz confirma evaluación vigente14 y conserva tres decisiones; el incidente sigue RESOLVED, máximoCritical y cálculo original4. HTTP confirma el historial10/11/14, vigencia y bloqueo del cierre directo: el responsable aún requiere solicitud/aprobación administrativa.
- HTTP adicional: Viewer lee historial200 y no evalúa403; PLATFORM_ADMIN sin membresía local no evalúa403; historial con incidente de otra organización404. Casos de Analyst, cuentas/membresías inactivas, concurrencia y cambios de archivo sin revisión cubiertos por las pruebas relacionadas existentes. Cambio de organización elimina la información privada de la superficie accesible; cierre de sesión confirmado. No se atribuye a esta entrega una nueva comprobación DOM de tamaños móviles, de consola ni una auditoría completa WCAG.
- **Una sola captura necesaria**, de la aceptación independiente vigente14: `artifacts/frontend-iteration4h/evidencias/riesgo-aceptacion-independiente.jpg`. Transcripciones accesibles de aceptación, cambio de organización y cierre en el mismo directorio de entrega. La herramienta del navegador en esta sesión ofreció controles AX nativos; no se alteró el viewport ni se capturó cada interacción.
- QA en8444/8445/55442, con dos organizaciones sintéticas y un segundo administrador local de pruebas.33 migraciones solo en bases desechables; dos incidentes/15 eventos al cierre. Snapshot habitual idéntico antes/después, sin escrituras/migraciones/semillas habituales. Solo servicios/certificados/containers QA propios retirados; procesos ajenos conservados.

[Matriz/TRX/hashes](../../artifacts/frontend-iteration4h/validation.json), [archivos editados](../../artifacts/frontend-iteration4h/edited-files.json), [conservación](../../artifacts/frontend-iteration4h/cleanup-verified.txt), [recibos HTTP](../../artifacts/frontend-iteration4h/http-receipts.json), [invalidación](../../artifacts/frontend-iteration4h/context-invalidation.json). Fuentes anteriores en `artifacts/frontend-iteration4h/before`; grafo AST/HTML locales actualizados sin IA externa. Rama/HEAD preservados, sin commit/push/merge.

Para probar, iniciar o reiniciar el gateway y recargar el navegador. Sigue **4I: cierre directo y solicitud/aprobación administrativa**, con aceptación vigente, actor elegible, contexto exacto, declaración propia cuando corresponda y máximo histórico. Continúan pendientes playbooks/ejecución/evidencias/IA supervisada y administración de organizaciones, sin registro público. No se afirma frontend completo.


## Entrega4I en curso (2026-11-04)

Código de cierre directo/solicitud/decisión administrativa implementado en versión0.13.0.160/160 frontend y128/128 relacionados por motor PG17/18, Release0/0 y EF consistente. La aceptación integral no está completada: Computer Use se detuvo al no poder validar la URL de Chrome en Windows. No hay captura nueva ni afirmación de validación visual. [Bitácora para reanudar](Frontend4I_Estado_Local.md). La última entrega completada continúa siendo4H.


## Entrega 4I · Cierre directo y decisión administrativa — aceptación completada (2026-11-06)

Completada en `apps/web` versión0.13.0. Cierre directo de incidentes elegibles con máximoLow/Medium; solicitud de aprobación cuando el máximo histórico esHigh/Critical; aprobación independiente, rechazo y autoaprobación excepcional con declaración/justificación separadas. La API conserva la autoridad de permisos, riesgo, revisión, contexto y solicitud. La implementación del4de noviembre se conserva como registro histórico; su aceptación pendiente quedó resuelta en esta sesión.

### Contratos y controles

- Snapshot del incidente y preparación de cierre vinculado a identidad/organización/revisión, con evaluación de riesgo y solicitud coherentes. Los indicadores del servidor habilitan cierre directo, solicitud y aprobación. Una solicitud vigente permite preparar rechazo con etiqueta ORG_ADMIN, cuya autorización revalida el servidor; ese indicador no concede un rol administrativo al lector.
- Cierre directo mediante PUT `/api/organizations/{org}/incidents/{incident}/state`: targetState=Closed, resolution=null, reason, expectedRevision y expectedClosureContext. No modifica la resolución registrada. Solicitud mediante POST `/closure-requests`, con motivo/revisión/contexto. Cada solicitud nueva recibe una identidad distinta y no reutiliza una aprobación anterior.
- Decisión mediante PUT `/closure-requests/{requestId}`: approve explícito, selfApproval, justificación, motivo y revisión/contexto congelados. Rechazar mantiene RESOLVED y siempre envía selfApproval=false/justificaciónnull, incluso si rechaza el propio solicitante. Aprobar cierra en la misma operación; si el servidor indica declaración propia necesaria, exige checkbox explícito y justificación separada hasta2000 caracteres. Aprobación independiente envía false/null. No se decide por el rol global ni se asume aprobación por omisión.
- Motivo obligatorio hasta2000 caracteres; sin NUL. Respuestas confirman organización/incidente, revisión siguiente, estado, resolución y clasificación conservadas, identidad de solicitud y decisión. Historial muestra las solicitudes/decisiones originales, rechazo, autoaprobación y posterior invalidación sin reescribir eventos antiguos.
-409 conserva formulario, revisión, contexto e identidad; comparar no adopta ni escribe. Resultado incierto o recibo incompleto bloquean replay; lectura fallida tras éxito tampoco repite. Descarte explícito directo, generaciones por organización/sesión y limpieza de campos/base/comparación ante denegación y cambios de ámbito.
- Reabrir exige revisar nuevamente el riesgo y no reutiliza una aprobación consumida. La vista de incidentes cerrados conserva resultado/solicitud/resolución y explica la evaluación histórica. En esta aceptación se corrigió la lista que mostraba requisitos para otro cierre sobre un incidente ya cerrado/descartado; esos requisitos se omiten en terminales. El contrato de API se mantiene intacto.
- Gateway por ruta/UUID/método exactos, sin queries de bypass, origen/JSON/CSRF y límites de bytes. Sin cambios de código API, esquema o migraciones, ni permisos globales implícitos, registro público o inferencias/descargas de IA. Configuración de IA local sin razonamiento conservada.

### Verificación

- Sintaxis y **160/160 frontend**, sin fallidas/omitidas:144 anteriores más16 de cierre. Cuerpos exactos, contexto/revisión/solicitud fijos, cierre directo, rechazo sin autoaprobación, excepción explícita, recibos, snapshots, 400/409, incertidumbre/doble envío, permisos, respuestas tardías y aislamiento. Se repitió la suite tras el ajuste de presentación terminal. La pasada inicial159/160 del4de noviembre y la corrección de la expectativa antigua de rutas permanecen en artifacts/frontend-iteration4i; no se sobrescribieron sus logs.
- Release **0 errores y0 advertencias**; **128/128 relacionados por motor PostgreSQL17/18** en esta aceptación, mismos128 IDs; EF sin cambios pendientes. La selección cubre ciclo de vida, riesgo, preparación de cierre y contexto de edición. Sin nueva suite global: las1426 históricas corresponden al cierre previo de API.
- Browser/API/PostgreSQL17 reales y desechables: Low con riesgo aceptado en9 se cierra directamente en10; UI bloquea motivo vacío. Critical con base9 recibe409 al actualizar otra sesión a10; comparación muestra10/contexto distinto conservando motivo/base9. Tras descarte, riesgo renovado11 y solicitud12. Rechazo13 mantiene RESOLVED y no registra autoaprobación. Nueva solicitud14 exige checkbox y justificación separada; faltas bloqueadas en UI. Autoaprobación15 cierra el incidente y conserva el historial del rechazo.
- Otra sesión sintética reabre16, pasa a respuesta17/resuelve18 y confirma que riesgo/aprobación anteriores perdieron vigencia. Aceptación19 y solicitud20 con ID nuevo; se rechazan cierre crítico directo409, solicitud antigua404 y autoaprobación sin declaración400, sin avanzar la revisión. Otro ORG_ADMIN aprueba desde el navegador: cierre21, selfApproval=false y justificaciónnull. El máximo sigueCritical, cálculo original4; tres solicitudes distintas y riesgo9/11/19 preservados.
- Recibos HTTP mediante gateway local confirman cierreLow10, rechazo13, autoaprobación15, invalidación16 y aprobación independiente21; referencias de riesgo y snapshots históricos intactos. Viewer y PLATFORM_ADMIN sin membresía local reciben403; lectura de incidente de otra organización e identidad de solicitud incorrecta404. Los rechazos no avanzan revisión21. La reapertura y preparación de la segunda solicitud independiente se realizaron por HTTP, no se atribuyen al navegador.
- Historial visible conserva solicitud12/rechazo13, solicitud14/autoaprobación15 y su justificación, invalidación16 y solicitud20/aprobación21. Cambio de organización deja vacíos resumen/solicitud/base/comparación/motivo/justificación, cero opciones y checkbox desmarcado. Cierre de sesión confirmado; consulta final de consola sin entradas. No equivale a auditoría completa WCAG/navegador.
- DOM sin desbordamiento horizontal: escritorio scrollWidth1148 con viewport1163; móvil375 con viewport390×844. Viewport restablecido. **Una sola captura necesaria**, de la vista final ya corregida, cerrada21 y aprobada desde20: `artifacts/frontend-iteration4i-acceptance-20261106/evidencias/cierre-independiente-confirmado.jpg`. Pruebas textuales/DOM, historial y consola archivados junto a ella.
- Servicios QA en8544/8545/55443, PostgreSQL17 Docker y PostgreSQL18 en clúster temporal.33 migraciones solo de prueba; tres incidentes/32 eventos al cierre. Snapshot habitual idéntico antes/después, sin escrituras/migraciones/semillas habituales. Solo procesos, contenedor y certificados QA propios retirados; servicios ajenos conservados. La sesión fallida del4de noviembre se mantiene intacta.

[Matriz/TRX/hashes](../../artifacts/frontend-iteration4i-acceptance-20261106/validation.json), [archivos](../../artifacts/frontend-iteration4i-acceptance-20261106/edited-files.json), [conservación](../../artifacts/frontend-iteration4i-acceptance-20261106/cleanup-verified.txt), [recibos HTTP](../../artifacts/frontend-iteration4i-acceptance-20261106/http-receipts.json), [reapertura/guards](../../artifacts/frontend-iteration4i-acceptance-20261106/independent-ready.json). Código previo y pruebas iniciales en artifacts/frontend-iteration4i/before y el respaldo del ajuste final en la carpeta de aceptación. Grafo AST/HTML actualizado localmente sin IA externa. Rama/HEAD preservados; sin commit/push/merge.

Para probar, iniciar o reiniciar el gateway habitual y recargar el navegador. Sigue **5A: catálogo y consulta de playbooks**, con visibilidad y permisos existentes. Continúan pendientes autoría/publicación/clonación, ejecución, tareas/evidencias, revisión/IA supervisada y administración de organizaciones con primer ORG_ADMIN transaccional. No se afirma frontend terminado.


## Entrega 5A · Catálogo de playbooks publicados (2026-11-06)

Completada localmente en `apps/web` versión0.14.0. Nuevo módulo Playbooks con catálogo de la organización activa o público publicado, páginas de50 y detalle de la versión vigente: título, objetivo, instrucciones, identificador/número de versión, revisión del playbook, fecha, pasos, obligatoriedad, aprobación, evidencia, dependencias y referencias de capacidades. El detalle distingue estos requisitos declarados de una ejecución real. Las capacidades se muestran por identificador; no se inventan nombres ni disponibilidad.

### Contratos y alcance

- GET `/api/organizations/{org}/playbooks/published?skip=…&limit=50` y `/{playbook}/current` bajo `/api/organizations/{org}/playbooks`; GET `/api/playbooks/public?skip=…&limit=50` y `/{playbook}/current` bajo ese catálogo público. Solo versiones PUBLISHED vigentes. El catálogo público exige sesión activa; el privado exige membresía activa de la organización. Viewer puede consultar; PLATFORM_ADMIN no obtiene acceso implícito privado.
- Gateway con cuatro patrones GET exactos, UUID y paginación acotados, rechazo de parámetros duplicados/desconocidos y métodos de escritura. No se exponen `/api/platform/playbooks`, borradores, versiones históricas ni acciones de administración. API C#, esquema y migraciones sin cambios en esta entrega.
- Validación de organización/visibilidad/identidad, versión vigente publicada, revisión/número/fecha, cursores, IDs únicos, pasos y referencias del grafo. Renderizado con textContent; texto de prueba con HTML permanece inerte. Se invalida toda consulta pendiente ante cambio de organización/fuente, salida del módulo, sesión o pérdida de membresía. Un401 tardío no termina otra sesión.
- Al consultar una versión se muestra una instantánea; actualizar comprueba posteriores cambios o retiros. No hay suscripción automática a cambios ni afirmación de vigencia permanente/seguridad de una guía. Publicación retirada ausente del listado y current devuelve404. La consulta no inicia ejecuciones, no publica, no clona ni interpreta requisitos como cumplidos. Restricciones y avisos de ejecución se incorporarán con los contratos de ejecución.
- Navegación conserva los bloqueos de guardado y descarte de incidentes; selección de organización compartida y limpieza al salir. Tercer módulo ajustado para envolver el menú móvil, con detalle/textos largos sin desbordamiento. Catálogo público vinculado al espacio de organización seleccionado en esta primera interfaz; cuentas sin organizaciones mantienen la vista sin selección aunque la API pública admita cualquier cuenta activa.

### Resultados verificables

- `npm run check` válido; **176/176 frontend**,0 fallidas/omitidas (160 anteriores y16 nuevas). Incluye aislamiento,401 tardío, membresía retirada, identidad/estado/versiones inválidos, referencias, paginación y gateway HTTPS real de lectura, cookies y rechazo de mutaciones/rutas administrativas. Se corrigió la codificación de literales multibyte alterada durante la edición del test; suite final íntegra.
- Release **0 errores y0 advertencias**; **133/133 pruebas relacionadas por PostgreSQL17 y18**, mismos133 IDs, sin omitidas: PlaybookDrafts, PlaybookPublication, PlaybookCloning y DerivedSecurity. EF sin cambios pendientes. No se repitió ni se atribuye aquí la regresión global histórica de1426 pruebas.
- Navegador con API/PostgreSQL17/gateway desechables: consulta privada y Viewer, cambio al público, versión/pasos/dependencia, HTML inerte, retiro de publicación seguido de actualización vacía, retirada de selección y logout confirmado. Consola final vacía. Medidas DOM final: móvil390, scrollWidth375; escritorio según browser-proof.json. Una captura archivada del detalle privado. No es una auditoría completa WCAG ni una matriz de navegadores.
- Recibos HTTPS: anónimo401, privado200/un solo publicado, Viewer200, borrador404, ruta administrativa no expuesta404, parámetro inesperado404, usuario sin membresía403. Publicación retirada404 y catálogo público vacío. Datos exclusivamente sintéticos; no inferencia ni descarga de modelos.
- Dos sesiones QA conservadas: primera validación y `browser-final/` tras reiniciar para cargar los estilos finales. Cuatro playbooks/versiones y33 migraciones exclusivamente temporales. Snapshots habituales idénticos antes/después en ambas sesiones. Se retiraron solo procesos/contenedores/certificados QA propios; ningún cambio en la base habitual. Corrección de nombres sintéticos UTF-8 en la segunda sesión. Los registros iniciales se conservan.

[Resultados, hashes y TRX](../../artifacts/frontend-iteration5a/validation.json), [recibos](../../artifacts/frontend-iteration5a/browser-final/http-receipts.json), [prueba de navegador](../../artifacts/frontend-iteration5a/browser-final/browser-proof.json), [captura](../../artifacts/frontend-iteration5a/browser-final/evidencias/catalogo-publicado.jpg). Grafo AST y HTML actualizados sin IA externa.

### Continuación

Sigue **5B: autoría de borradores privados para ORG_ADMIN**, con validación de pasos/dependencias/requisitos y revisión optimista, reutilizando la API. Después publicación/revisión/clonación/versiones según permisos; ejecución, tareas/evidencias, revisión/IA supervisada y administración de organizaciones. Se conserva IA local sin razonamiento y aprovisionamiento administrativo de organizaciones con primer ORG_ADMIN transaccional; sin registro público. No se afirma frontend terminado.

Para probar el nuevo módulo, reiniciar el gateway habitual y recargar. No se crearon cuentas de demostración en la base habitual. Sin commit/push/merge; trabajo previo y eliminación de Class1.cs preservados.


## Entrega 5B · Autoría de borradores privados (2026-11-08)

En el frontend 0.15.0, abre **Playbooks → Administrar playbooks privados** con una organización activa. La API valida el rol ORG_ADMIN para habilitar el listado y cada escritura. El editor permite crear un borrador o abrir una versión en estado DRAFT. Las versiones en revisión, publicadas o archivadas muestran su estado.

El formulario usa los catálogos activos de categorías y capacidades. Admite pasos con posición y código únicos, banderas de aprobación y evidencia, dependencias acíclicas y requisitos por paso o playbook. Las dependencias y los requisitos por paso usan el código del paso. Si cambia o se elimina un código, el editor exige corregir las referencias antes de guardar. El gateway admite los métodos de autoría privada y limita sus cuerpos a 1 MiB.

La edición envía el motivo y la revisión con la que se abrió el formulario. La confirmación comprueba organización, versión, revisión y contenido. Un conflicto conserva los campos y bloquea Guardar hasta que se descarte y recargue la versión. Un resultado incierto también bloquea el reenvío y permite volver al listado para comprobar el resultado. Los avisos del formulario aparecen junto a Guardar.

Pasaron la comprobación de sintaxis y **182/182 pruebas frontend**. La API compiló en Release con cero errores y advertencias. En el navegador con PostgreSQL 17 temporal, el editor rechazó un ciclo, creó un borrador con dos pasos, una dependencia y un requisito, y confirmó la edición en revisión 2. Dos sesiones reprodujeron el conflicto y la recarga mostró la revisión 3. Los recibos HTTPS confirman persistencia, 403 al listar o crear como Viewer, 403 en lectura cruzada y 404 al consultar el borrador como publicación vigente. Viewer conservó la consulta del catálogo publicado. Los snapshots de la base habitual coincidieron antes y después del ensayo.

[Resultados de pruebas](../../artifacts/frontend-iteration5b/tests.log) · [Recibos HTTP](../../artifacts/frontend-iteration5b/http-receipts.json) · [Verificación en navegador](../../artifacts/frontend-iteration5b/browser-proof.json) · [Evidencia del conflicto](../../artifacts/frontend-iteration5b/evidencias/conflicto-borrador.jpg).

La siguiente entrega es **5C · Revisión y publicación de playbooks privados**. Reinicia el gateway local para cargar las rutas de autoría.


## Entrega 5C · Revisión y publicación privada (2026-11-08)

En el frontend 0.16.0, abre **Playbooks → Administrar playbooks privados** y elige **Revisar versión guardada** desde el editor de un borrador. La vista muestra el contenido persistido, la revisión, los pasos, las dependencias y los requisitos. Para solicitar revisión debe existir al menos un paso y se exige un motivo.

Una solicitud pendiente muestra la versión que se está decidiendo. ORG_ADMIN puede devolverla a borrador o aprobarla y publicarla como versión vigente de la organización. El formulario exige declarar quién solicitó la revisión cuando se publica. La autoaprobación requiere justificación y el servidor comprueba la relación con el solicitante. El historial paginado muestra autor, motivo, solicitud y justificación cuando corresponde.

Cada decisión queda vinculada a la versión, la solicitud y la revisión consultadas. Si la API devuelve un conflicto o un resultado incierto, el formulario conserva el motivo y bloquea otro envío hasta recargar. La confirmación de publicación comprueba que la versión devuelta sea la vigente y que el contenido coincida con el revisado.

Pasaron 187 pruebas de frontend y la compilación Release. En el navegador con PostgreSQL 17 desechable se verificaron envío, rechazo, nueva solicitud, autoaprobación justificada, aprobación por otra cuenta, historial y consulta del catálogo vigente. La API rechazó declarar como independiente una aprobación propia. HTTPS devolvió 409 para una decisión con revisión obsoleta y 403 para el historial y el envío a revisión como Viewer. Los snapshots de la base habitual coincidieron antes y después.

[Pruebas frontend](../../artifacts/frontend-iteration5c/tests.log) · [Recibos HTTP](../../artifacts/frontend-iteration5c/http-receipts.json) · [Prueba de navegador](../../artifacts/frontend-iteration5c/browser-proof.json) · [Captura de publicación](../../artifacts/frontend-iteration5c/evidencias/publicacion-privada.jpg).

Reinicia el gateway local para cargar las nuevas rutas. Sigue **5D · Versionado y retiro de playbooks privados**.


## Entrega 5D · Versionado y retiro de playbooks privados (2026-11-08)

En el frontend 0.17.0, ORG_ADMIN puede consultar el listado paginado de versiones y abrir cualquiera para leer su contenido. La vista indica cuál está vigente y muestra la referencia de origen cuando corresponde.

Desde una versión que ya se publicó, incluso si fue archivada, se puede crear un borrador sucesor si el playbook carece de un borrador o revisión pendiente. El servidor asigna el siguiente número y conserva el vínculo con la versión de origen. El borrador se publica mediante el flujo de revisión de 5C.

Retirar una versión histórica la archiva y conserva la vigente. Retirar la versión vigente archiva su contenido y quita el playbook del catálogo hasta que se publique otra. Las dos acciones exigen motivo y revisión. Si cambia la revisión, el formulario conserva el motivo y pide recargar antes de volver a enviar.

Pasaron las comprobaciones de sintaxis, 190 pruebas del frontend y la compilación Release. En navegador con PostgreSQL 17 desechable se creó la versión 2 desde la 1 y se publicó. El retiro de la 1 conservó la 2 como vigente. El retiro de la 2 vació el catálogo y ambas versiones siguieron consultables como archivadas. HTTPS confirmó 409 para un comando obsoleto y 403 para consulta y retiro administrativos como Viewer. Los snapshots de la base habitual coincidieron antes y después.

[Pruebas frontend](../../artifacts/frontend-iteration5d/tests-final.log) · [Recibos HTTP](../../artifacts/frontend-iteration5d/http-receipts.json) · [Verificación en navegador](../../artifacts/frontend-iteration5d/browser-proof.json) · [Captura de versiones archivadas](../../artifacts/frontend-iteration5d/evidencias/versiones-archivadas.jpg).

Reinicia el gateway local para cargar las rutas. Sigue **5E · Clonación de playbooks**.


## Entrega 5E · Clonación y cierre del punto 5 (2026-11-08)

En el frontend 0.18.0, abre una publicación del catálogo y pulsa **Clonar como borrador privado**. ORG_ADMIN puede usar una guía pública vigente o una privada vigente de la organización activa. La vista comprueba el permiso de destino, muestra la versión de origen y pide el motivo de la clonación.

La copia es un playbook privado nuevo. **Consultar procedencia** muestra el playbook, la versión y la revisión de origen junto al motivo. **Editar borrador** abre el editor habitual. El envío usa la revisión de la fuente consultada. Ante un conflicto se pide recargar la publicación y, si la respuesta es incierta, el formulario indica comprobar el listado privado antes de volver a intentar.

Pasaron 193 pruebas del frontend y la compilación Release. Con PostgreSQL 17 desechable y el navegador se clonaron una publicación pública y una privada, se consultaron ambas procedencias, se editó una copia y se verificó el acceso de Viewer. Los recibos HTTPS confirman 403 para Viewer, 404 para un origen privado de otra organización y 409 para una revisión de origen obsoleta. Los snapshots de la base habitual coincidieron antes y después.

[Pruebas frontend](../../artifacts/frontend-iteration5e/tests-final.log) · [Recibos HTTP](../../artifacts/frontend-iteration5e/http-receipts.json) · [Verificación en navegador](../../artifacts/frontend-iteration5e/browser-proof.json) · [Captura del clon y su procedencia](../../artifacts/frontend-iteration5e/evidencias/clon-con-procedencia.jpg).

El punto 5 queda cerrado con catálogo, autoría, revisión, publicación, versionado, retiro y clonación. Reinicia el gateway para cargar las nuevas rutas. El siguiente bloque es la ejecución guiada desde incidentes.


## Entrega 6A · Inicio y consulta de ejecuciones (2026-11-08)

Desde el detalle del incidente, abre **Ejecuciones de playbooks**. La vista permite consultar el historial de ejecuciones paginado y abrir una ejecución para revisar su versión, tareas y dependencias. Al iniciar se muestra de inmediato la ejecución confirmada. **Actualizar ejecuciones** recarga el listado.

En un incidente **En respuesta**, un miembro con permiso de escritura puede elegir una publicación vigente de la misma categoría en el catálogo público o de la organización. La selección muestra el contenido y exige un motivo. El inicio envía las revisiones del incidente y del playbook y valida que las tareas y dependencias creadas correspondan a la versión revisada. Ante conflicto o una respuesta incierta se pide actualizar antes de intentar otra vez.

Pasaron 196 pruebas del frontend y la compilación Release. Con el navegador y PostgreSQL 17 desechable se consultó el catálogo público, se inició una ejecución desde una guía privada, se verificaron dos tareas pendientes y una dependencia, y se reabrió la ejecución desde el listado. Los recibos HTTPS confirman un inicio desde guía pública, lectura de Viewer, 403 al intentar iniciar como Viewer y 409 ante un segundo inicio o una revisión de playbook obsoleta. Los snapshots de la base habitual coincidieron antes y después.

[Pruebas frontend](../../artifacts/frontend-iteration6a/tests-final.log) · [Recibos HTTP](../../artifacts/frontend-iteration6a/http-receipts.json) · [Verificación en navegador](../../artifacts/frontend-iteration6a/browser-proof.json) · [Captura del inicio](../../artifacts/frontend-iteration6a/evidencias/ejecucion-iniciada.jpg).

Reinicia el gateway para cargar las rutas. Sigue **6B · Asignación y avance de tareas**.


## Entrega 6B · Asignación y avance de tareas (2026-11-08)

Desde **Incidentes → Ejecuciones de playbooks**, abre una ejecución en curso y elige **Asignar responsable** o **Cambiar estado** en una tarea. La asignación consulta miembros activos de la organización con permiso de escritura. La persona asignada puede iniciar, bloquear, devolver una tarea bloqueada a pendiente o completar una tarea en curso según el estado.

Cada cambio exige un motivo y conserva las revisiones consultadas del incidente y de la ejecución. La API comprueba responsable, dependencias, aprobación y evidencia. Para completar una tarea con evidencia se puede indicar el identificador de un registro activo vinculado a esa tarea. La carga y selección de evidencias se incorporan en una entrega posterior. Ante rechazo por conflicto o respuesta incierta se conservan los campos y se pide volver a consultar.

Pasaron 198 pruebas del frontend y la compilación Release. Con navegador y PostgreSQL 17 desechable se verificaron dos asignaciones y cinco cambios de estado, incluida una tarea completada. El intento de avanzar sin aprobación conservó el motivo. Los recibos HTTPS confirmaron 409 por aprobación pendiente, persona no asignada y revisión obsoleta. Viewer pudo leer la ejecución y obtuvo 403 al asignar. Los snapshots de la base habitual coincidieron antes y después.

[Pruebas frontend](../../artifacts/frontend-iteration6b/tests-final.log) · [Recibos HTTP](../../artifacts/frontend-iteration6b/http-receipts.json) · [Verificación en navegador](../../artifacts/frontend-iteration6b/browser-proof.json) · [Captura de la ejecución](../../artifacts/frontend-iteration6b/evidencias/tareas-y-aprobacion.jpg).

Reinicia el gateway para cargar las rutas. Sigue **6C · Aprobaciones de tareas**.

## Entregas 6C a 6E · Controles y término de la ejecución (2026-11-08)

En **Incidentes → Ejecuciones de playbooks**, abre una ejecución. Los controles de cada tarea muestran la solicitud y decisión de aprobación u omisión; cada dependencia tiene su propio historial de excepciones. La autoaprobación exige una declaración explícita y una justificación. La omisión cambia el estado de la tarea; una excepción solo habilita la dependencia seleccionada. Revocarla vuelve a bloquear la tarea sucesora si está en curso.

**Finalizar ejecución** permite completar cuando todas las tareas están completadas u omitidas, o cancelar con motivo. Si hay un aviso de seguridad, la continuidad o la cancelación se decide desde **Avisos de seguridad**. El historial muestra eventos por revisión. La API aplica los permisos y rechaza revisiones obsoletas; tras un conflicto, actualiza antes de volver a enviar.

Pasaron 201 pruebas del frontend y la compilación Release. En navegador se verificaron aprobación y rechazo, omisión, excepción y su revocación, cancelación ordinaria, continuidad y cancelación por seguridad. HTTPS confirmó la finalización con todas las tareas resueltas, consulta de historial por Viewer, escritura denegada a Viewer (403) y rechazo de tareas pendientes o revisiones obsoletas (409). Las migraciones y las pruebas de escritura usaron PostgreSQL 17 desechable. Se verificó que la base habitual quedó intacta.

Evidencias: [captura del historial](../../artifacts/frontend-iteration6c-e/evidencias/historial-seguridad.png), [comprobación HTTPS](../../artifacts/frontend-iteration6c-e/https-verification.json) y [pruebas del frontend](../../artifacts/frontend-iteration6c-e/tests.log).

Reinicia el gateway para cargar las rutas. El siguiente bloque es **evidencias y revisión operativa**.

## Entrega 7 · Evidencias y revisión operativa (2026-11-08)

Abre **Evidencias** desde el detalle de un incidente o **Evidencias y revisión operativa** desde su ejecución. También puedes abrir el listado filtrado por una tarea. Registra texto, referencias HTTPS o archivos privados PDF, PNG, JPEG y TXT de hasta 10 MiB. El detalle muestra la clasificación, el estado y el historial. Las referencias se muestran como texto. El retiro deja el registro en el historial y bloquea la descarga, conservando el archivo privado.

Al completar una tarea, el selector muestra las evidencias activas de esa tarea y permite cargar más resultados. La API valida la referencia al guardar. El diagnóstico separa el respaldo disponible de la evaluación humana. Un ORG_ADMIN de la organización puede aceptar o rechazar la evidencia de finalización o un procedimiento alternativo, con método, evaluación, motivo y justificación cuando revisa una operación propia. El historial distingue las decisiones vigentes de las históricas.

El flujo de archivos conserva la verificación administrativa y la recuperación de cargas pendientes. Se corrigió un 503 en Windows al aplicar permisos a una carpeta que ya pertenecía al usuario de la API. Ahora se omite la reescritura redundante del propietario y se siguen aplicando los permisos privados.

Pasaron 203 pruebas del frontend y la compilación Release de la API. En navegador se comprobó el registro de texto y referencias HTTPS, la carga de un TXT, la selección de evidencia al completar una tarea, la aceptación del respaldo, el rechazo de una alternativa y el cambio a histórico al retirar la evidencia. Por HTTPS se comprobaron la carga y descarga del TXT, su verificación, los permisos, el rechazo de una revisión obsoleta y el bloqueo de descarga tras el retiro. PostgreSQL 17 y el almacenamiento de prueba fueron desechables.

[Captura del retiro y la revisión](../../artifacts/frontend-iteration7/evidencias/retiro-y-revision.png) · [Comprobación HTTPS](../../artifacts/frontend-iteration7/qa/https-verification.json) · [Pruebas del frontend](../../artifacts/frontend-iteration7/tests.log).

Reinicia la API y el gateway web para probar esta entrega. Sigue **IA local supervisada**.

## Entrega 8 · IA local supervisada (2026-11-08)

En el detalle del incidente aparecen **Resumen con IA local** y **Propuestas con IA local**. Desde una ejecución se puede **Explicar con IA** o **Adaptar con IA** en el contexto de la tarea. Antes de cada consulta se puede revisar la información estructurada que se enviará al modelo. Cada solicitud requiere un motivo y conserva el contexto consultado.

El historial indica el resultado, el estado de revisión y si el contexto sigue vigente. Las recomendaciones y resúmenes admiten aceptación o rechazo. Las propuestas permiten rechazar o crear un borrador privado a partir de una versión publicada autorizada. La publicación del borrador conserva su flujo de revisión habitual. Las afirmaciones del modelo deben contrastarse con los datos del incidente.

La API usa **qwen3:4b-instruct** en Ollama local con razonamiento desactivado. Desde el 2026-11-20, `appsettings.Development.json` habilita la asistencia en Development, también al depurar desde VS Code. Ollama y el modelo deben estar disponibles en `http://127.0.0.1:11435`. La configuración base mantiene la IA desactivada en otros entornos. Para iniciar la API local ejecuta `./ci/Start-LocalApi.ps1 -HttpsUrl https://localhost:7743`; una variable `LocalAI__Enabled` explícita prevalece sobre el archivo. Reinicia el gateway web para cargar las rutas. Cuando el servicio no está disponible, la interfaz conserva el historial y muestra que el flujo manual está disponible.

Pasaron 206 pruebas del frontend y la compilación Release. Se probaron las cuatro operaciones con qwen3:4b-instruct sin razonamiento, datos sintéticos y PostgreSQL desechable. En navegador se registró el rechazo de un resumen que añadió una afirmación sin respaldo y se convirtió una propuesta en un borrador privado. HTTPS comprobó las decisiones de tarea, el borrador privado, el rechazo de una revisión obsoleta y la denegación a Viewer. [Comprobación HTTPS](../../artifacts/frontend-iteration8/https-verification.json) · [Captura de revisión](../../artifacts/frontend-iteration8/evidencias/resumen-rechazado.png).

Sigue **administración de organizaciones y membresías**.

## Entrega 9 · Administración de organizaciones y membresías (2026-11-08)

La navegación muestra **Administración** cuando la API confirma un permiso administrativo vigente. El PLATFORM_ADMIN puede crear una organización y su primera cuenta ORG_ADMIN en una misma operación. El primer administrador inicia sesión con la cuenta creada. El acceso a membresías requiere ser ORG_ADMIN de la organización activa.

En **Membresías** se puede consultar las cuentas de la organización, incorporar una cuenta existente mediante su ID y cambiar su rol o estado. Cada edición lleva la revisión consultada. La API protege al último administrador activo, comprueba el ámbito y rechaza los cambios sobre una revisión obsoleta.

Pasaron 206 pruebas del frontend, siete pruebas de integración de identidad y la compilación Release. El navegador comprobó el alta, el cambio de rol, el bloqueo del último administrador y el aislamiento al cambiar a una organización donde la cuenta es Viewer. HTTPS confirmó que la cuenta inicial puede entrar, que la membresía puede incorporarse y editarse, y que la API rechaza solicitudes sin CSRF, precondiciones ausentes, revisiones obsoletas y accesos fuera de alcance. Se usó PostgreSQL 17 desechable. [Comprobación HTTPS](../../artifacts/frontend-iteration9/https-verification.json) · [Evidencia del último administrador](../../artifacts/frontend-iteration9/evidencias/proteccion-ultimo-admin.png).

Reinicia la API y el gateway web para cargar el módulo. Sigue la validación integral del frontend del MVP.

## Corrección de contexto de propuestas (2026-11-20)

El mensaje ai_context_too_large ahora explica que una plantilla excede el tamaño admitido y ofrece seleccionar una más breve o continuar manualmente. Las tres guías del catálogo libre se verificaron completas con el nuevo presupuesto acotado para propuestas. Pasaron 208 pruebas del frontend y la comprobación de sintaxis. Al actualizar una sesión de depuración previa, reiniciar la API y recargar el navegador. [Detalles de la corrección](../Bitacora_Desarrollo_OpenIRP.md).


## Correcciones UX/UI (2026-11-20)

El frontend incorpora controles compartidos, secciones del incidente, retorno al caso, enlace copiable, filtros limitados a la página, cuenta/rol y editor por pasos. La IA consulta el detalle vigente después de guardar antes de habilitar decisiones humanas. La API aporta etiquetas de categorías, responsables y versiones dentro del ámbito autorizado.

Reiniciar API y gateway para cargar contratos y recursos nuevos `/ux.js` y `/ux.css`; después recargar el navegador. No requiere migración adicional. Pasaron 215 pruebas del frontend y 38 de integración. [Informe, evidencias y pendientes](../entregas/Correcciones_UX_UI_2026-11-20.md).


## Flujo guiado y mantenedores (2026-12-07)

Recorrido de trece etapas, estados con colores/texto, tareas individuales, confirmación CIA/Contexto sin cambios artificiales, sesión con renovación por actividad real y módulo Mantenedores. Se corrigió el bloqueo del acceso y se añadió recuperación de arranque.

Para probar en la instalación habitual: abrir https://localhost:7744 y recargar con Ctrl+F5. API/frontend quedaron levantados localmente; detener instancias existentes antes de iniciar otro perfil F5. No requiere migraciones nuevas. [Guía completa, política de sesión y alcance](../entregas/Mejoras_Usabilidad_Flujo_2026-12-07.md).

## Búsqueda global, continuidad, acceso privado e informes (2026-12-08)

Inicio consulta los filtros y totales de toda la organización: texto, estado, severidad, fechas, orden y Asignados a mí. Las subpantallas de incidentes y tareas tienen enlace propio, Atrás/Adelante y recarga; se conservan advertencias de campos sin guardar. El recorrido usa diagnóstico de la API, sin dar por terminado un paso por visitarlo.

Mantenedores añade invitaciones privadas por correo de ORG_ADMIN local. El usuario configurará SMTP después: emitir está deshabilitado y recuperar mantiene respuesta genérica. Los enlaces privados abren un diálogo accesible para aceptar/definir contraseña; no hay registro público. La comparación de versiones incluye instrucciones, controles y dependencias; el historial del incidente resuelve autores del ámbito y muestra cambios entre revisiones contiguas. El editor destaca los errores reconocidos por fila/campo, con texto español seguro.

Resumen → Exportar informe permite JSON o HTML imprimible de metadatos autorizados en la revisión vigente. No incluye bytes ni originales IA; declara truncamiento y no certifica cierre. Acciones móviles ahora envuelven sus etiquetas en botones completos.

Verificación final: sintaxis y 245/245 frontend, ocho recorridos Chromium sintéticos, reflujo a 320/640 y móvil 390, teclado de acceso y retorno de foco del diálogo. No hay certificación de lector de pantalla ni zoom nativo. API/web habituales reiniciadas y migración34 autorizada aplicada; recargar https://localhost:7744 con Ctrl+F5. [Guía operativa y límites](../entregas/Mejoras_Integrales_2026-12-08.md).

## Endurecimiento del gateway y prueba del allowlist (2026-12-09)

El gateway reenvía a la API la dirección del cliente en `X-Forwarded-For`, tomada del socket. El valor que mande el navegador se descarta, porque solo pasan las cabeceras de la lista cerrada. Con esto, los límites de login y de recuperación de acceso se cuentan por cliente y no como una cuota única de la instalación. No cambian pantallas ni rutas.

La nueva prueba `test/allowlist.test.mjs` falla si un archivo de `public/` no está en `files` de `server.mjs`, si una entrada de `files` no existe o si un `.js` falta en el script `check`. Antes ese error solo se notaba en el navegador, con la app detenida en «Comprobando tu sesión».

Verificación: `npm run check` correcto y 248/248 pruebas del frontend. La prueba del gateway comprueba la dirección reenviada y que se ignore la enviada por el cliente. Para ver el cambio, reinicia el gateway con `ci/Start-LocalWeb.ps1`. [Guía y límites](../entregas/Endurecimiento_Acceso_Calidad_2026-12-09.md).

## Manual de usuario actualizado el 9 de diciembre de 2026

El [manual Word](<../manual/Manual de usuario de OpenIRP.docx>) incorpora los flujos vigentes, búsqueda global, estados, enlaces por etapa/tarea, sesión, invitaciones y recuperación SMTP, mantenedores, comparación e informes. Son 18 páginas con imágenes, tablas y diagramas; el índice y la maquetación se comprobaron visualmente. SMTP sigue pendiente de configuración. [Registro de la actualización documental](../manual/Actualizacion_Manual_Usuario_2026-12-09.md).

## Tabla de Inicio y tamaño de página (2026-12-09)

Panorama de incidentes permite 5/10/25/50/100 registros, cinco por defecto. Cambiar tamaño vuelve a la primera página y mantiene filtros; el retroceso usa el límite vigente y los indicadores siguen siendo globales. Cabecera corregida para que no se vean filas por encima al desplazar. Sintaxis/254 frontend y 10 recorridos Chromium sintéticos correctos; revisión independiente. La pantalla habitual ya cargó el selector sin reinicios; en pestañas anteriores, Ctrl+F5 tras conservar borradores. [Entrega y límites](../entregas/Tabla_Incidentes_Paginacion_2026-12-09.md).

## Revisión transversal de tablas (2026-12-09)

Revisadas11 variantes. Listado Incidentes, los cuatro mantenedores y comparación permiten 5/10/25/50/100, con controles compartidos; se corrigieron cabeceras/scroll, vacíos/reintento y estados móviles. Informes con cuatro regiones/captions, estados vacíos y documento completo al imprimir.259 frontend y14 Chromium finales; revisión independiente, inventario y capturas sintéticas. No se revisó visualmente cada lista de tarjetas ni se certifica lector/impresión física. Ctrl+F5 después de conservar borradores; sin reinicios habituales ni cambios de base. [Entrega completa](../entregas/Revision_Transversal_Tablas_2026-12-09.md).

## Sistema de diseño (2026-12-13)

`styles.css` define en `:root` los tokens de color, tipografía, radios y foco; el resto de las hojas los consume. Tamaño mínimo de texto 12 px, anillo de foco único, `.ux-danger` para acciones destructivas, insignias de severidad con la forma de las de estado, pestaña activa en Mantenedores y sprite SVG en `index.html` (`icon()` y `arrowLabel()` en `workbench.js`). Detalle e inventario en la [guía](../entregas/Sistema_Diseno_UX_2026-12-13.md).

## Controles obligatorios por paso (2026-12-16)

El editor de playbooks permite declarar hasta tres controles por paso, con validación en el campo afectado. El visor, la vista previa de revisión, la comparación de versiones y la asistencia de IA los muestran. Módulo nuevo: `playbook-controls.js`, registrado en `server.mjs` y en `check`. Requiere la API con la migración PlaybookStepControls. [Guía e inventario de pantallas](../entregas/Controles_Obligatorios_Paso_2026-12-16.md).

## Panel de invitaciones (2026-12-16)

Si se abre mientras carga la tabla de Mantenedores, el panel muestra «Consultando invitaciones…» y completa la consulta al terminar; antes quedaba vacío. [Guía e inventario](../entregas/Panel_Invitaciones_Prueba_Navegador_2026-12-16.md).
