# Controles obligatorios por paso (2026-12-16)

Agente: Claude Code. Rama `trabajo/evaluacion-comparativa`. Autorizado por el usuario: guardar en cada playbook los lineamientos que la IA local debe seguir, empezando por los cuatro playbooks del catálogo.

## Qué cambia

Cada paso de un playbook puede declarar hasta tres controles obligatorios. Un control tiene cuatro datos: qué debe hacerse, antes de qué acción, la fuente que lo respalda y las palabras que la respuesta de la IA debe incluir.

Cuando alguien pide a la IA adaptar un paso, el servidor agrega a la consulta los controles de ese paso. Después revisa la respuesta. Si falta un control, pide una corrección; si vuelve a faltar, descarta la respuesta y la registra como inválida. Los controles se muestran completos junto a la sugerencia.

Los controles agregan exigencias. No reemplazan las reglas fijas del servidor sobre recursos, pasos previos, autorización y evidencia, ni autorizan acciones.

## Cómo definir los controles de un playbook nuevo

1. En el editor, abrir el paso y usar «Agregar control».
2. Escribir el control como una acción breve en infinitivo: «Comprobar la identidad de la persona titular» (hasta 160 caracteres).
3. Indicar la acción que no debe hacerse antes: «restituir el acceso» (hasta 100 caracteres).
4. Elegir de una a tres palabras o expresiones del propio control que identifiquen la comprobación: «identidad». Conviene evitar palabras genéricas como «verificar», porque aparecen en casi cualquier respuesta.
5. Anotar la fuente: guía, norma o política interna (hasta 200 caracteres). La fuente no se envía a la IA; sirve a quien revisa.
6. Solicitar la revisión. Quien aprueba la publicación aprueba también los controles.

Un paso que requiere aprobación no puede enviarse a revisión ni publicarse sin al menos un control. Cambiar un control exige una versión nueva, igual que cualquier otro contenido publicado. Si dos exigencias importan por separado, se escriben como dos controles: una respuesta que mencione solo la primera no cumple.

## Controles escritos para el catálogo

Se tomaron de la instrucción de cada paso, adaptada de IRM-16, IRM-22 e IRM-17 de CERT Société Générale, y de NIST SP 800-83 Rev. 1 en la guía de malware. Los pasos de preparación y lecciones no llevan controles. El usuario aprobó estos textos el 2026-12-16 y autorizó su publicación en la base habitual, realizada ese día.

### Phishing · Respuesta inicial

| Paso | Control | Antes de | Palabras comprobadas |
| --- | --- | --- | --- |
| IDENTIFY | Preservar el correo original y sus cabeceras | analizar, mover o eliminar el mensaje | cabeceras |
| IDENTIFY | Analizar las muestras solo en un entorno aislado | abrir enlaces o adjuntos | aislado |
| CONTAIN | Confirmar los indicadores de la campaña | bloquearlos o poner mensajes en cuarentena | indicadores |
| CONTAIN | Registrar el alcance, el impacto y la reversión de cada medida | dar por terminada la contención | reversión |
| REMEDIATE | Determinar si hubo exposición de credenciales | dar por terminada la erradicación | credenciales |
| REMEDIATE | Determinar si se ejecutó algún adjunto | dar por terminada la erradicación | adjunto |
| RECOVER | Comprobar que cesaron los mensajes y accesos maliciosos | retirar medidas temporales | mensajes, accesos |
| RECOVER | Validar los servicios | retirar medidas temporales | servicios |

### Compromiso de cuenta · Respuesta inicial

| Paso | Control | Antes de | Palabras comprobadas |
| --- | --- | --- | --- |
| IDENTIFY | Preservar los registros de autenticación y las reglas del buzón | modificar la cuenta o el buzón | registros, buzón |
| CONTAIN | Verificar que el administrador de recuperación no esté comprometido | cambiar credenciales | administrador |
| CONTAIN | Usar un equipo confiable | cambiar credenciales | equipo confiable |
| REMEDIATE | Revisar los mecanismos de recuperación y la MFA | dar por corregido el acceso | MFA |
| REMEDIATE | Verificar las cuentas relacionadas | dar por terminada la erradicación | cuentas relacionadas |
| RECOVER | Comprobar la identidad de la persona titular | restituir el acceso | identidad |
| RECOVER | Comprobar los controles de autenticación | restituir el acceso | autenticación |
| RECOVER | Usar contactos verificados | coordinar con el banco ante un fraude | contactos verificados |

### Ransomware · Contención y recuperación

| Paso | Control | Antes de | Palabras comprobadas |
| --- | --- | --- | --- |
| CONTAIN | Proteger los respaldos | dar por terminada la contención | respaldos |
| CONTAIN | Evitar apagados o reinicios improvisados que destruyan evidencia volátil | intervenir los equipos afectados | evidencia volátil |
| IDENTIFY | Preservar las notas de rescate, los registros y los indicadores | modificar o limpiar los equipos | notas de rescate, registros |
| REMEDIATE | Conservar la evidencia | reconstruir los sistemas | evidencia |
| REMEDIATE | Renovar las credenciales afectadas desde sistemas confiables | dar por eliminado el acceso del atacante | credenciales, confiables |
| RECOVER | Validar la integridad de los respaldos y que no estén comprometidos | restaurar | integridad, respaldos |
| RECOVER | Restaurar y probar primero en un entorno aislado | reconectar los servicios | aislado |
| RECOVER | Detener la recuperación si reaparecen indicadores | continuar la reconexión | indicadores |

### Malware sin ransomware · Respuesta inicial

| Paso | Control | Antes de | Palabras comprobadas |
| --- | --- | --- | --- |
| IDENTIFY | Preservar registros y muestras sin ejecutarlas | iniciar el análisis | muestras |
| IDENTIFY | Analizar solo en un entorno aislado y con personal competente | examinar las muestras | aislado |
| CONTAIN | Comprobar la capacidad de aislamiento | aislar los equipos afectados | capacidad |
| CONTAIN | Registrar el impacto y la reversión de la medida | dar por terminada la contención | reversión |
| REMEDIATE | Identificar la persistencia y la vía de entrada | eliminar o reinstalar | persistencia |
| REMEDIATE | Usar solo medios confiables | reinstalar | medios confiables |
| RECOVER | Comprobar la erradicación y validar el sistema | reconectar | erradicación |
| RECOVER | Verificar que la copia sea recuperable | restaurar datos | copia |

## Implementación

- Reglas y límites: `PlaybookStepControls.cs` en la API y `playbook-controls.js` en la web. La API decide; la web solo adelanta el error y señala el control y el campo.
- Consulta y comprobación: `OllamaLocalAssistant.Adaptation.cs`, versión `openirp-adapt-step-v4`.
- Base de datos: migración `20261216160938_PlaybookStepControls` (columna `controls_json`, restricciones y funciones de propuesta y revisión). Admite el historial v1 a v3. Revertirla se impide si ya hay controles o consultas v4 registradas.
- Compatibilidad: las versiones publicadas sin controles siguen disponibles y conservan su huella. Copiar, convertir una propuesta y comparar versiones conservan los controles. La propuesta de playbook y la explicación de un paso no los envían a la IA.
- Catálogo: al ejecutar de nuevo el instalador, se publica una versión nueva con controles solo en las guías públicas que sigan iguales al catálogo. Respeta ediciones, borradores y retiros. Las copias privadas no se actualizan.
- Evidencia exigida: la comprobación también pide ahora que la respuesta mencione el registro de evidencia cuando el paso lo requiere. Con esto y la detección de exenciones se cierran los dos hallazgos que la revisión de ADAPT v3 dejó abiertos.

## Revisión transversal del frontend

| Pantalla | Cambio |
| --- | --- |
| Editor de borradores | Bloque de controles por paso, contador en el resumen y aviso si un paso con aprobación no tiene ninguno |
| Envío a revisión y publicación | Mensaje con los pasos a los que falta un control; devolver a borrador sigue permitido |
| Visor de publicaciones y vista previa de revisión | Controles con fuente y palabras comprobadas (componente compartido `appendPlaybookContent`) |
| Comparación de versiones | Diferencia de controles en texto legible |
| Asistencia de IA | Controles del paso en el contexto y junto a la sugerencia |
| Copia de un playbook | Confirmación del servidor incluye los controles |

## Revisión cruzada

Codex revisó el cambio en modo de solo lectura e informó tres hallazgos medios y uno bajo. Los cuatro se corrigieron con pruebas:

1. Una negación referida a otra acción ocultaba una exención («No detener el servicio y restituir el acceso sin comprobar la identidad»). La negación ahora se evalúa por cláusula.
2. No se detectaba el orden invertido («Restituir el acceso y luego comprobar la identidad»). Ahora se rechazan las inversiones explícitas.
3. «Sin omitir ninguna verificación» se interpretaba como exención.
4. La web aceptaba emojis que la API rechaza.

Una segunda revisión, sobre esas correcciones y los cambios en las pruebas, encontró tres casos más, también corregidos con pruebas: la negación directa («No comprobar la identidad antes de restituir el acceso»), la inversión repartida en dos frases y un rechazo indebido cuando otra acción ocurre después. Codex aprobó el resultado y no encontró pruebas debilitadas.

## Verificación

- Compilación Release con 0 errores y 0 advertencias; modelo EF sin cambios pendientes.
- API 1561/1561 en PostgreSQL 17 y 1561/1561 en PostgreSQL 18 (`artifacts/full4-pg17-4ac19477…`, `full4-pg18-6a6101b5…`). La primera pasada en PostgreSQL 17 tuvo 10 fallos en pruebas anteriores al cambio: publicaban pasos con aprobación y sin controles, comparaban listas por referencia o revertían migraciones con controles registrados. Se adaptaron los datos de esas pruebas, sin relajar la regla.
- Web 267/267 y 14/14 recorridos Chromium (`artifacts/browser-45bc11a5…`). `ci/Test-Browser.ps1` admite `-Port`, porque Windows tiene reservado el 55437.
- Recorrido adicional en navegador sobre una base desechable: visor, edición, error en el campo, guardado, vista móvil de 390 px y resultado de la IA (`artifacts/controles-paso-20261216/evidencias/`).
- Modelo local real: 72 combinaciones de paso y recursos del catálogo. Con la versión final, 69 respuestas válidas y 3 descartadas. Las tres se repitieron aparte en algún momento de la entrega: omitían un dato del caso o un control, o se cortaban a mitad de frase. Las dos pasadas anteriores a la segunda revisión dieron 70 válidas.
- Cuatro adaptaciones reales por la API, una por guía: válidas, con versión v4 y todas las tareas siguieron pendientes.

## Aplicación en la base habitual (2026-12-16)

Autorizada por el usuario. La API y la web estaban detenidas y la base no tenía conexiones.

1. Respaldo de `openirp_dev` con SHA-256, restaurado en un PostgreSQL aislado con los mismos conteos e historial.
2. Ensayo completo de las migraciones y del catálogo sobre una copia restaurada, sin errores.
3. Migraciones `SupportAdaptPromptV2`, `SupportAdaptPromptV3` y `PlaybookStepControls`: 37 aplicadas. Todas las tablas conservaron sus filas.
4. Instalador del catálogo: phishing, cuenta comprometida y ransomware recibieron la versión 2, con ocho controles cada una. Se agregó la guía de malware, con su categoría y ocho controles. El historial registra la aprobación propia y su justificación.

Las versiones, los pasos y los incidentes anteriores no cambiaron (huella idéntica). El borrador privado de phishing sigue sin controles. API y gateway iniciados: ready 200, módulo nuevo servido y acceso anónimo rechazado con 401. No se revisó la sesión del usuario en el navegador, porque requiere sus credenciales. Evidencia local y respaldo, con datos privados: `artifacts/controles-paso-dev-a43e264903104e4999b5412fa975a1c6/`.

## Límites

- La comprobación busca palabras y formulaciones conocidas. Detecta omisiones, exenciones e inversiones explícitas, pero no comprende el texto ni certifica que la orientación sea correcta. La revisión humana sigue siendo obligatoria.
- Solo se protege lo que el playbook declara. Un control mal redactado, o que falte en el playbook, no se detecta.
- Las consultas de comprobación usaron las guías del catálogo y no miden calidad. Los resultados de la tesina corresponden a ADAPT v3 y no se trasladan a esta versión.

## Pendiente

- Opcional: repetir el contraste con casos no usados para medir el efecto de los controles.
