# Aprende a usar OpenIRP con tres casos prácticos

Guía de aprendizaje · 9 de diciembre de 2026 · Codex

**Objetivo:** aprender el recorrido completo del aplicativo: declarar un incidente, evaluarlo, ejecutar tareas, documentar evidencias, resolver y cerrar.

**Estado de la preparación:** Los tres casos PRÁCTICA ya están registrados en la organización OpenIRP (09/12/2026), en estado Registrado y revisión 1, sin responsable ni evaluaciones precargadas. Abre el caso existente: no vuelvas a registrarlo. Los tres anteriores fueron retirados como Descartados, conservando historial y evidencias; la ejecución anterior fue cancelada. En Inicio, el filtro de texto PRÁCTICA muestra solo los nuevos; Todos también permite consultar los descartados.

| Caso existente | Identificador | Abrir |
| --- | --- | --- |
| PRÁCTICA 01 · Phishing de facturación | 5cb15fc4-b641-45ba-bb22-4d632ec361ad | [Abrir caso](https://localhost:7744/#incident/28d813ad-4571-48bd-baa7-55f36567af51/5cb15fc4-b641-45ba-bb22-4d632ec361ad/detail) |
| PRÁCTICA 02 · Compromiso de cuenta comercial | 9c32db61-6dff-43b7-a8bd-9344123cb959 | [Abrir caso](https://localhost:7744/#incident/28d813ad-4571-48bd-baa7-55f36567af51/9c32db61-6dff-43b7-a8bd-9344123cb959/detail) |
| PRÁCTICA 03 · Ransomware simulado en archivos | 8ccab0b9-981d-4c1f-814f-479d8d3a2444 | [Abrir caso](https://localhost:7744/#incident/28d813ad-4571-48bd-baa7-55f36567af51/8ccab0b9-981d-4c1f-814f-479d8d3a2444/detail) |


Todos los hechos y resultados son **sintéticos y predefinidos para aprender**. Anteponer «SIMULACIÓN» a los registros evita confundirlos con acciones sobre equipos reales. Los textos de ejemplo son guiones del ejercicio, no informes de una investigación ejecutada.

## 1. Preparación

| Orden | Caso | Qué aprenderás | Resultado esperado con las entradas completas |
| --- | --- | --- | --- |
| 1 | PRÁCTICA 01 · Phishing de facturación | Registro, evaluaciones, tareas y cierre directo | Severidad Media; aceptación de riesgo por ORG_ADMIN |
| 2 | PRÁCTICA 02 · Compromiso de cuenta comercial | Acciones sensibles y aprobación administrativa | Severidad Alta; solicitud y aprobación de cierre |
| 3 | PRÁCTICA 03 · Ransomware simulado en archivos | Contención, dependencias y verificación del respaldo | Severidad Crítica; solicitud y aprobación de cierre |

1. Abre [OpenIRP local](https://localhost:7744) e inicia sesión con tu cuenta existente.
2. Selecciona la organización de la práctica y comprueba su nombre antes de cada registro.
3. Usa activos de laboratorio identificados como PRÁCTICA. No modifiques activos operativos para acomodarlos al guion.
4. Comprueba tus permisos: ANALYST y ORG_ADMIN pueden operar incidentes; VIEWER consulta. Todo cierre necesita evaluación de riesgo por un ORG_ADMIN activo de la propia organización. PLATFORM_ADMIN no obtiene acceso implícito a sus incidentes.
5. Si tienes otra persona ORG_ADMIN disponible, practica con revisión independiente. Si una sola cuenta administra y es responsable, declara y justifica las revisiones propias donde la aplicación lo exige. No crees cuentas adicionales para completar esta guía.

Verifica estos playbooks en el catálogo Público publicado:

| Categoría | Playbook |
| --- | --- |
| PHISHING | Phishing · Respuesta inicial |
| ACCOUNT_COMPROMISE | Compromiso de cuenta · Respuesta inicial |
| RANSOMWARE | Ransomware · Contención y recuperación |

Si no aparecen, revisa categoría, catálogo y paginación. La instalación del catálogo es administrativa; no elijas cualquier otra versión para seguir.

## 2. El recorrido común, paso a paso

**Pantallas:** Registro → Activos → Capacidades → Impacto CIA → Contexto → Criticidad → Severidad → Respuesta y tareas → Evidencias → IA supervisada (opcional) → Resolución → Riesgo residual → Cierre.

**Estados del incidente:** Registrado → En evaluación → En respuesta → Resuelto → Cerrado.

Son recorridos diferentes. Abrir una etapa o pulsar Siguiente no guarda ni cambia el estado del incidente. Guardar conserva la sección; Guardar y continuar avanza después de confirmar el guardado. Para una transición usa Ciclo de vida y cierre, elige el destino permitido, escribe un motivo y confirma.

### Paso 1. Registrar y asignar responsable

**Para estos tres casos ya creados:** abre uno desde la tabla anterior o búscalo por PRÁCTICA. Omite los puntos 1–3 de registro y continúa en el punto 4 (asignar responsable). Los puntos 1–3 quedan como referencia para aprender a crear otro incidente.

1. En Incidentes abre el formulario de registro.
2. Copia el título, categoría y descripción inicial de la ficha del caso.
3. Pulsa Registrar incidente, abre su detalle y conserva su enlace o identificador.
4. En Administrar el registro → Cambiar responsable, asigna un miembro activo con rol ANALYST u ORG_ADMIN y comprueba el nombre.
5. En Ciclo de vida y cierre pasa de Registrado a En evaluación. Motivo: «SIMULACIÓN: iniciar la revisión de hechos y determinar el alcance».

**Comprueba:** organización y título correctos, responsable asignado, estado En evaluación y severidad pendiente si faltan entradas.

### Paso 2. Asociar activos

Abre Activos y asocia los indicados en la ficha. Si aún no existen, un ORG_ADMIN los crea en Mantenedores dentro de esta organización, con nombres PRÁCTICA y criticidades de laboratorio. Regresa al incidente, asócialos y explica el motivo.

La importancia del activo y la evaluación de criticidad del incidente son decisiones diferentes. No rebajes un activo real para obtener el resultado de una tabla.

### Paso 3. Declarar capacidades

Abre Capacidades. Consulta qué se hereda del perfil organizacional y registra la valoración específica del incidente cuando corresponda. Aclara en notas «SIMULACIÓN: disponibilidad del guion de laboratorio». No cambies el perfil real para superar una comprobación.

| Código real del catálogo | Qué representa |
| --- | --- |
| IT_STAFF | Personal TI para coordinar la respuesta |
| SECURITY_LOGS | Acceso a registros de seguridad |
| MFA | Autenticación multifactor |
| DEVICE_ISOLATION | Aislamiento de equipos; requerido en contención del caso 3 |
| BACKUPS | Respaldo disponible; requerido en recuperación del caso 3 |

Desconocida y No disponible son situaciones diferentes. BACKUPS disponible no demuestra integridad ni recuperación exitosa. Si falta una capacidad requerida, registra su situación y revisa los mecanismos autorizados que ofrezca la aplicación; no inventes disponibilidad.

### Paso 4. Evaluar impacto CIA

Abre Impacto CIA. Evalúa Confidencialidad, Integridad y Disponibilidad por separado. Primero practica guardando los desconocidos iniciales con motivo: «SIMULACIÓN: pendientes los registros; todavía no existe información suficiente».

Puedes confirmar los mismos selectores con un motivo válido, sin cambiar uno artificialmente. Después de revisar los hallazgos posteriores de la ficha, vuelve y registra sus valores completos, explicando el cambio. «Sin impacto constatado» es una conclusión explícita; no significa «sin investigar».

**Comprueba:** las dos evaluaciones quedan en el historial. CIA seguirá incompleta mientras una dimensión esté desconocida.

### Paso 5. Evaluar contexto operativo

Abre Contexto y registra alcance e impacto en la operación de la ficha. Justifica con hechos y guarda. El alcance observado no se calcula automáticamente contando las asociaciones de activos: dos destinatarios pueden justificar varios recursos afectados aunque inventaries un servicio de correo.

### Paso 6. Evaluar criticidad

Abre Criticidad y registra el nivel de la ficha y su motivo. Si reduces una criticidad reportada o previa, completa también la justificación específica que exige el formulario. Estos ejercicios no requieren reducirla.

### Paso 7. Comprobar severidad

Abre Severidad y revisa las entradas. Si corresponde, escribe el motivo y pulsa Confirmar cálculo de severidad. La API calcula el resultado; no seleccionas manualmente Media, Alta o Crítica.

Compara con la ficha. Si sigue pendiente, revisa CIA, alcance, operación y criticidad. Una descripción extensa no sustituye esos valores. La categoría tampoco determina por sí sola la severidad. Recuperar el servicio después no borra el máximo histórico.

### Paso 8. Responder con un playbook

1. En Ciclo de vida y cierre pasa de En evaluación a En respuesta con motivo.
2. Abre Respuesta y tareas / Ejecuciones de playbooks y consulta el catálogo Público.
3. Elige la guía publicada de la ficha. Revisa versión, instrucciones, aplicabilidad y capacidades.
4. Inicia la ejecución con motivo cuando se cumplan sus condiciones. Esto crea tareas pendientes; no realiza acciones técnicas.
5. Usa Ver tarea sugerida, Tarea anterior y Tarea siguiente. Lee cada instrucción y documenta el trabajo del ejercicio.
6. Asocia evidencia y tramita las aprobaciones exigidas antes de confirmar la tarea. La evidencia no reemplaza la aprobación y viceversa.
7. Completa las tareas y confirma la finalización de la ejecución mediante sus acciones disponibles. Comprueba el resultado guardado.

Todas las tareas de estas guías requieren evidencia. Contención, Erradicación y Recuperación requieren aprobación. En ransomware, la Contención precede a la Identificación detallada.

Para el primer recorrido completa las seis tareas sin omisiones. Si una se bloquea, consulta dependencias, evidencia, capacidades, aprobaciones y avisos de seguridad. Omitir o cancelar no demuestra que la tarea se realizó. Una omisión autorizada puede dejar sucesores bloqueados y requerir una excepción específica.

### Paso 9. Registrar evidencias

Usa Evidencias para crear registros de texto con los extractos de cada ficha. Nombra cada uno «SIMULACIÓN · PRÁCTICA 0N · código de tarea». Vincúlalo a la tarea correspondiente desde las opciones de la ejecución: tenerlo solo en el incidente puede no satisfacer el requisito de esa tarea.

Explica qué demuestra el extracto y sus límites. Los resultados son predefinidos para practicar; no los copies a un incidente real. Los textos que mencionan una aprobación solo se registran como resultado después de tramitar esa aprobación en la aplicación.

Si prefieres archivos, usa TXT, PDF, PNG o JPEG de hasta 10 MB, sin secretos ni malware. Una descarga o hash no certifica el contenido. RESTRICTED solo es accesible al ORG_ADMIN local; para esta práctica usa texto sintético con visibilidad adecuada para los participantes.

### Paso 10. Consultar IA local, opcional

Puedes pedir explicación o adaptación de un paso, resumen del incidente o propuesta basada en una versión publicada. Revisa los datos que recibirá el modelo y escribe el motivo: «SIMULACIÓN: resumir hechos confirmados y pendientes sin inventar acciones».

El modelo configurado es qwen3:4b-instruct, sin razonamiento (think=false). Revisa su respuesta y registra la decisión humana disponible. Si inventa acciones o evidencias, recházala y explica por qué. La IA no completa tareas ni cierra incidentes. Si está desactivada o no disponible, continúa manualmente.

### Paso 11. Resolver

Comprueba que la ejecución quedó finalizada y no hay otra activa. Revisa tareas, evidencias y aprobaciones. En Resolución / Ciclo de vida y cierre prepara el cambio a Resuelto, escribe la resolución adaptada a lo que documentaste y un motivo, y confirma.

**Comprueba:** estado Resuelto y resolución guardada. Todavía no está Cerrado. No declares cumplidas acciones sin respaldo documental.

### Paso 12. Evaluar riesgo residual

Con ORG_ADMIN de la propia organización abre Riesgo residual. Consulta el contexto y la preparación para el cierre. Revisa resolución, evidencias, excepciones, cancelaciones y avisos. Escribe evaluación, motivo y aceptación o rechazo explícitos.

Si eres el responsable, declara la evaluación de tu propio incidente y su justificación separada. Los textos de las fichas son orientativos, no aceptaciones automáticas.

**Comprueba:** aceptación vigente. Un rechazo bloquea el cierre. Cambios posteriores relevantes, incluso en evidencias o permisos, pueden invalidar la aceptación y exigir otra revisión. Registra evidencias y lecciones antes de esta etapa para evitar repetirla.

### Paso 13. Cerrar

| Máximo histórico | Circuito de cierre |
| --- | --- |
| Bajo o Medio | Con el responsable activo: Cierre → Preparar cierre directo, motivo y confirmación. Se requiere igualmente aceptación de riesgo vigente de ORG_ADMIN. |
| Alto o Crítico | El responsable prepara la solicitud de cierre. ORG_ADMIN usa Revisar solicitud · administrador de organización y decide. Aprobar confirma el cierre; rechazar mantiene Resuelto. |

Si quien aprueba es quien solicitó, debe declarar y justificar la excepción de autoaprobación. Es distinta de la revisión propia del riesgo. Solicitar no equivale a cerrar.

Comprueba Cerrado, resolución, severidad actual, máximo histórico y eventos. Consulta el informe disponible y su versión imprimible. Una reapertura es una decisión auditada que exige volver a cumplir las condiciones pertinentes.

## 3. Caso 1 · Phishing de facturación

**Título:** PRÁCTICA 01 · Phishing de facturación  
**Categoría:** PHISHING  
**Activo:** PRÁCTICA · Correo administrativo, criticidad Baja.  
**Playbook:** Phishing · Respuesta inicial.

**Descripción inicial para copiar:** «SIMULACIÓN. Dos personas de administración reportan un correo de factura desde facturas@proveedor.example.test con enlace a https://facturas.example.test/revision. Se desconoce si interactuaron con él, entregaron datos o sufrieron impacto. No abrir el enlace. Material ficticio».

Primero guarda los desconocidos con motivo y comprueba Pendiente. Después incorpora estos **hallazgos del guion**: dos destinatarios y un acceso al enlace, con exposición limitada a dirección de correo y metadatos mínimos. No se entregaron credenciales ni ejecutaron adjuntos. El conjunto completo de registros del ejercicio no muestra alteraciones ni interrupción. Esta conclusión solo corresponde al universo sintético.

| Entrada posterior a la revisión | Valor | Sustento del ejercicio |
| --- | --- | --- |
| Confidencialidad | Baja (Low) | Exposición limitada de correo y metadatos |
| Integridad | Sin impacto constatado (None) | Sin cambios en los registros del guion |
| Disponibilidad | Sin impacto constatado (None) | Servicio disponible |
| Alcance | Varios (Multiple) | Dos destinatarios afectados |
| Operación | Sin afectación (None) | Sin degradación observada |
| Criticidad del incidente | Baja (Low) | Servicio de laboratorio de baja importancia |
| Severidad esperada | Media (Medium) | CIA baja con alcance Multiple, regla v1 |

En Capacidades declara IT_STAFF y SECURITY_LOGS disponibles para el laboratorio. MFA puede seguir desconocida si no tienes información: es recomendada en esta guía, no sustituye investigar la exposición de credenciales.

| Orden / tarea | Evidencia de texto sintética que debes revisar y asociar |
| --- | --- |
| 1 · PREPARE | «SIMULACIÓN P01: responsable y canal alternativo confirmados; acceso al conjunto de registros del ejercicio disponible». |
| 2 · IDENTIFY | «SIMULACIÓN P01: preservados correo y cabeceras ficticios. Dos destinatarios, un acceso al enlace, sin envío de credenciales ni ejecución de adjuntos según el guion». |
| 3 · CONTAIN | «SIMULACIÓN P01: aprobación registrada en OpenIRP. El guion confirma cuarentena de ambos mensajes, bloqueo del indicador y aviso por canal confiable». |
| 4 · REMEDIATE | «SIMULACIÓN P01: revisadas cuentas y adjuntos del caso. No corresponde restablecer credenciales ni analizar un ejecutable según los hallazgos; comprobación documentada y sometida a aprobación». |
| 5 · RECOVER | «SIMULACIÓN P01: correo y accesos legítimos verificados; los registros posteriores del guion no muestran nuevos mensajes de la campaña». |
| 6 · LESSONS | «SIMULACIÓN P01: causa: suplantación de proveedor. Mejoras: validar facturas por canal conocido y reforzar reporte de correos. Seguimiento asignado al responsable del caso». |

**Resolución orientativa:** «SIMULACIÓN: campaña delimitada a dos destinatarios; mensajes preservados y puestos en cuarentena según el ejercicio. Sin entrega de credenciales ni interrupción en el guion. Registradas verificación de cuentas, recuperación y medidas de seguimiento».

**Evaluación de riesgo orientativa:** «Persiste el riesgo de nuevas suplantaciones. El ejercicio no muestra actividad posterior; se conserva evidencia y se asigna seguimiento de filtros y formación. Se acepta el riesgo residual del escenario sintético con esas medidas».

**Meta:** cerrar mediante cierre directo del responsable después de la aceptación de riesgo de ORG_ADMIN. Verifica máximo histórico Medio.

## 4. Caso 2 · Compromiso de cuenta comercial

**Título:** PRÁCTICA 02 · Compromiso de cuenta comercial  
**Categoría:** ACCOUNT_COMPROMISE  
**Activo:** PRÁCTICA · Buzón comercial, criticidad Alta.  
**Playbook:** Compromiso de cuenta · Respuesta inicial.

**Descripción inicial para copiar:** «SIMULACIÓN. Se reportan sesiones inusuales en comercial@empresa.example.test y una regla de reenvío no reconocida. No se han verificado identidad del solicitante ni alcance del acceso. No restablecer acceso antes de verificar identidad. Ninguna cuenta real está implicada».

**Hallazgos posteriores del guion:** identidad del titular verificada por canal alternativo; dos sesiones sobre la misma cuenta; lectura de mensajes comerciales de sensibilidad media y una regla de reenvío no autorizada. No hay cambios en documentos ni pagos en el conjunto ficticio. La contención degrada temporalmente el trabajo comercial, sostenido con una alternativa. Dos sesiones no equivalen a dos cuentas afectadas.

| Entrada | Valor | Sustento del ejercicio |
| --- | --- | --- |
| Confidencialidad | Media (Medium) | Lectura de mensajes comerciales |
| Integridad | Baja (Low) | Regla de buzón alterada |
| Disponibilidad | Sin impacto constatado (None) | Sin pérdida de disponibilidad del servicio; restricción reflejada en operación |
| Alcance | Uno (Single) | Una cuenta confirmada |
| Operación | Degradada (Degraded) | Trabajo sostenido mediante alternativa |
| Criticidad del incidente | Alta (High) | Importancia del buzón comercial |
| Severidad esperada | Alta (High) | CIA media con criticidad High |

Declara IT_STAFF, SECURITY_LOGS y MFA disponibles para el guion. La verificación de identidad y revocación de sesiones se documentan en las tareas; no son nuevas capacidades de catálogo que debas crear.

| Orden / tarea | Evidencia de texto sintética que debes revisar y asociar |
| --- | --- |
| 1 · PREPARE | «SIMULACIÓN P02: titular e identidad verificados por canal alternativo; responsable de recuperación confirmado. Sin operación sobre cuentas reales». |
| 2 · IDENTIFY | «SIMULACIÓN P02: preservados dos registros de sesión y una regla de reenvío ficticios; delimitados cuenta y mensajes. Sin pagos modificados en el guion». |
| 3 · CONTAIN | «SIMULACIÓN P02: tras aprobación registrada, el guion confirma restricción temporal, revocación de sesiones/tokens y renovación de credenciales desde equipo confiable de laboratorio». |
| 4 · REMEDIATE | «SIMULACIÓN P02: retirada la regla del guion; revisadas delegaciones, permisos de aplicaciones, MFA y métodos de recuperación». |
| 5 · RECOVER | «SIMULACIÓN P02: identidad verificada antes de devolver acceso; prueba legítima con MFA satisfactoria; sin nuevas sesiones no reconocidas en la observación sintética». |
| 6 · LESSONS | «SIMULACIÓN P02: seguimiento de alertas de inicio de sesión y reglas de reenvío; verificación comercial por canal alternativo». |

**Resolución orientativa:** «SIMULACIÓN: recuperado control de la cuenta en el guion, revocadas sesiones, retirada persistencia y verificados acceso legítimo y MFA. Alcance de una cuenta; preservadas evidencias de exposición y recuperación».

**Evaluación de riesgo orientativa:** «La exposición ocurrida no puede deshacerse. Se consideran reutilización de información y recurrencia. El guion documenta revocación, eliminación de persistencia, MFA y seguimiento; se acepta el riesgo residual del ejercicio con estos límites».

**Meta:** máximo histórico Alto; resolver, aceptar riesgo, solicitar cierre y obtener decisión ORG_ADMIN. Si coinciden responsable y revisor, practicar las declaraciones independientes de revisión propia del riesgo y autoaprobación del cierre.

## 5. Caso 3 · Ransomware simulado en archivos

**Título:** PRÁCTICA 03 · Ransomware simulado en archivos  
**Categoría:** RANSOMWARE  
**Activos:** PRÁCTICA · Estación contable y PRÁCTICA · Carpeta de facturación. El servicio de facturación tiene criticidad Alta en este escenario.  
**Playbook:** Ransomware · Contención y recuperación.

**Descripción inicial para copiar:** «SIMULACIÓN. Una estación de laboratorio muestra una nota de rescate ficticia y archivos de muestra renombrados; la carpeta compartida de facturación está inaccesible. Se desconocen alcance e integridad del respaldo. No hay malware ni es necesario cifrar, aislar o restaurar sistemas reales».

**Hallazgos posteriores del guion:** dos recursos afectados, archivos alterados y facturación principal interrumpida sin alternativa viable durante el incidente. El conjunto de observación sintético descarta lectura no autorizada dentro del universo del ejercicio; solo por esa premisa se registra confidencialidad None. Existe respaldo, pero su recuperación no se declara verificada hasta documentar la comprobación de RECOVER.

| Entrada | Valor | Sustento del ejercicio |
| --- | --- | --- |
| Confidencialidad | Sin impacto constatado (None) | Conclusión explícita del conjunto de registros ficticios |
| Integridad | Alta (High) | Archivos alterados y no confiables |
| Disponibilidad | Alta (High) | Recursos principales inaccesibles |
| Alcance | Varios (Multiple) | Estación y carpeta compartida |
| Operación | Interrupción crítica (CriticalInterruption) | Facturación sin contingencia viable durante el incidente |
| Criticidad del incidente | Alta (High) | Servicio principal de facturación |
| Severidad esperada | Crítica (Critical) | Interrupción crítica y CIA alta con criticidad High |

En un incidente real con exfiltración no investigada, confidencialidad seguiría desconocida y la clasificación completa permanecería pendiente aunque haya daños graves conocidos. Esto no debe retrasar una contención urgente autorizada.

Declara IT_STAFF, DEVICE_ISOLATION, BACKUPS y SECURITY_LOGS disponibles para el laboratorio. Respaldo disponible no significa contenido verificado ni restauración exitosa.

| Orden / tarea | Evidencia de texto sintética que debes revisar y asociar |
| --- | --- |
| 1 · PREPARE | «SIMULACIÓN P03: responsables TI y continuidad coordinados; identificados facturación y respaldo protegido. Coordinación de contención urgente prevista». |
| 2 · CONTAIN | «SIMULACIÓN P03: aprobación de aislamiento registrada. El guion confirma aislamiento de estación y protección de recurso compartido y respaldos; sin apagados improvisados». |
| 3 · IDENTIFY | «SIMULACIÓN P03: preservadas nota ficticia, lista de archivos y registros; confirmados dos recursos. La conclusión de confidencialidad corresponde solo al conjunto sintético». |
| 4 · REMEDIATE | «SIMULACIÓN P03: con aprobación, reconstrucción desde estado confiable y eliminación de persistencia confirmadas por el guion; evidencia preservada antes de reconstruir». |
| 5 · RECOVER | «SIMULACIÓN P03: con aprobación, comprobación predefinida del respaldo en destino aislado: lectura de muestras, consistencia de registros y operación de facturación satisfactorias. Reconexión gradual sin nuevos indicadores en el guion». |
| 6 · LESSONS | «SIMULACIÓN P03: mejoras y responsables de segmentación, copias protegidas y pruebas periódicas de restauración registrados. Recuperarse no borra el impacto histórico». |

**Resolución orientativa:** «SIMULACIÓN: recursos contenidos, reconstruidos y recuperados según el guion; respaldo y facturación comprobados en destino ficticio aislado. Reincorporación y monitoreo documentados. La afectación histórica fue crítica».

**Evaluación de riesgo orientativa:** «Se consideran recurrencia, pérdida de datos posteriores al respaldo y suficiencia del alcance. El guion aporta comprobación de recuperación, aislamiento y seguimiento. Se acepta el riesgo residual del ejercicio con responsables de mejora». Si falta la comprobación, rechaza o pospone la aceptación y completa primero la verificación.

**Meta:** respetar el orden de contención, comprobar la recuperación y cerrar con máximo Crítico y revisión administrativa.

## 6. Estados y problemas frecuentes

Las etiquetas combinan texto, símbolo y color. Lee el texto: el color no explica por sí solo el requisito ni concede autorización.

| Estado / situación | Qué significa para tu recorrido |
| --- | --- |
| Pendiente / Desconocido / Por revisar | Falta información, evaluación o diagnóstico suficiente. Abrir la pantalla no la completa. |
| En evaluación / En respuesta / En curso | Trabajo iniciado; no implica que todo esté realizado. |
| Esperando aprobación / En revisión | Falta una decisión autorizada sobre el contexto vigente. |
| Completado / Aprobado | Se confirmó esa tarea o decisión, no necesariamente el incidente completo. |
| Omitido | Omisión registrada; no equivale a ejecución ni satisface automáticamente dependencias. |
| Cancelado / Retirado / Revocado | Cancelación o pérdida de vigencia; conserva historia y puede requerir revisión residual. |
| Bloqueado / Rechazado | Revisa requisito o motivo antes de repetir una operación. |
| Resuelto | Resolución guardada; todavía falta confirmar el cierre. |
| Cerrado | Cierre confirmado con los controles de la API. |
| Descartado | Descarte motivado; conserva historia, no equivale a borrado físico ni cierre resuelto. |

| Problema | Cómo proceder |
| --- | --- |
| CIA no guarda sin cambiar combos | Comprueba motivo válido, formulario editable y versión actual. Diciembre admite confirmar valores iguales. Si persiste, conserva texto y reporta el error; no fuerces un cambio falso. |
| Severidad pendiente con descripción completa | Revisa las tres dimensiones CIA, alcance, operación y criticidad. Texto narrativo no sustituye entradas completas. |
| Tarea bloqueada | Revisa predecesores, estado, evidencia asociada, aprobación, capacidades y avisos. |
| Riesgo aceptado pero cierre bloqueado | Actualiza contexto y comprueba vigencia, responsable, ejecución activa y máximo histórico; Alto/Crítico requiere además revisión administrativa. |
| Conflicto de revisión (409) | Conserva el texto necesario, consulta versión actual y decide otra vez. No reenvíes automáticamente. |
| Timeout / resultado incierto | Consulta historial y estado antes de repetir: el primer intento podría haberse confirmado. |
| Sesión expirada | Reingresa y comprueba si se ofrece recuperar el borrador. Por defecto: 30 min de inactividad y máximo absoluto de 8 h. Recargar completamente pierde borradores en memoria. |
| «Comprobando tu sesión» no termina | Usa Reintentar carga si aparece y comprueba servicios locales. Si cambió la versión, conserva trabajo y pulsa Ctrl+F5. No recrees contenedores ni borres datos. |
| IA no disponible | Continúa manualmente; no es requisito de cierre. |

## 7. Lista de comprobación por caso

- [ ] Título PRÁCTICA y organización correctos; conservé el enlace.
- [ ] Responsable activo y transición a En evaluación registrados.
- [ ] Activos asociados y capacidades del caso declaradas.
- [ ] Guardé primero lo desconocido y luego los hallazgos con motivos.
- [ ] CIA, contexto y criticidad completos; severidad calculada comprobada.
- [ ] En respuesta con el playbook publicado correcto.
- [ ] Seis tareas recorridas respetando su orden y dependencias.
- [ ] Evidencias asociadas y aprobaciones necesarias confirmadas.
- [ ] Ejecución finalizada y ninguna otra activa.
- [ ] Si usé IA, revisé la salida y registré decisión humana.
- [ ] Resolución documentada; estado Resuelto.
- [ ] ORG_ADMIN aceptó el riesgo vigente y declaró revisión propia si corresponde.
- [ ] Cierre por el circuito del máximo histórico; verifiqué Cerrado.
- [ ] Revisé historial e informe y puedo explicar evidencias y riesgos.

Haz primero el caso 1 completo, después el 2 y finalmente el 3. Al detenerte, anota identificador, etapa actual, última acción confirmada y próximo requisito para retomar sin repetir comandos.

## 8. Alcance y referencias

Se contrastaron recorrido web, formularios, catálogo inicial, matriz v1 y políticas de riesgo/cierre. No se ejecutaron estos tres recorridos en la base habitual ni se realizaron acciones técnicas reales.

- [Manual general de usuario (Word)](<Manual de usuario de OpenIRP.docx>).
- [Catálogo y atribución de los playbooks](../referencia/Catalogo_Playbooks_Libres.md).
- [Matriz de severidad v1](../referencia/Propuesta_Regla_Severidad_v1.md).
- [Riesgo para todos los cierres](../iteraciones/Iteracion26_Evaluacion_Riesgo_Cierre.md).
- [Flujo guiado y sesión](../entregas/Mejoras_Usabilidad_Flujo_2026-12-07.md).

Esta guía amplía los [escenarios de evaluación](../evaluacion/escenarios.json) para aprendizaje autónomo. Los resultados esperados son ejemplos de la regla implementada, no resultados con participantes. A diferencia de los nombres conceptuales del protocolo, aquí se usan códigos reales de capacidades. Para formación se muestran todos los hallazgos; en una evaluación formal deben entregarse en el momento definido por el protocolo.
