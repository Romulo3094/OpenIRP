# Evaluación empírica de OpenIRP · protocolo v1

Fecha: 2026-12-08. Protocolo preparado; **no contiene resultados de participantes ni demuestra eficacia de la IA**. Usar únicamente organizaciones, personas y evidencias sintéticas en el entorno desechable. No usar `openirp_dev`.

## Objetivo y condiciones

Comparar tiempo, corrección, completitud, seguridad y trazabilidad del mismo flujo: declarar → evaluar → responder → resolver → revisar riesgo residual → decidir cierre. No confundir rapidez con respuesta correcta.

| Condición | Recursos permitidos |
|---|---|
| Base | Catálogo publicado y operación manual. Ninguna consulta IA; una consulta accidental invalida esa ejecución comparativa. |
| Asistida | Mismos datos y playbook; EXPLAIN_STEP y SUMMARIZE_INCIDENT supervisados. Registrar cada consulta y su revisión. |
| Adaptada | Añade ADAPT_STEP y, cuando corresponda, PROPOSE_PLAYBOOK. Convertir a PRIVATE, revisar y publicar por el flujo normal antes de ejecutar. El tiempo de autoría y revisión se registra por separado y también se incluye en el total. |

Modelo: `qwen3:4b-instruct`, `think=false`, sin razonamiento ni fallback externo. Registrar versión/digest, equipo, condición de carga, arranque frío/caliente y duración de las consultas. Mantener esos factores comparables; no atribuir a la IA diferencias explicables por aprendizaje o por el equipo.

## Diseño y asignación

Cada participante completa tres casos distintos, uno por condición. Asignar grupos equilibrados y variar el orden de los escenarios. Conservar la asignación antes de observar resultados; repetir hasta disponer del número de participantes acordado con el evaluador académico, sin prometer potencia estadística sin un cálculo previo.

| Grupo | Phishing | Compromiso de cuenta | Ransomware |
|---|---|---|---|
| A | Base | Asistida | Adaptada |
| B | Asistida | Adaptada | Base |
| C | Adaptada | Base | Asistida |

Usar seudónimos `P001`, `P002`, etc.; no guardar nombres, correo real ni contraseñas en la planilla. El evaluador conserva por separado la asignación y el consentimiento que corresponda. No hacer pruebas sobre sistemas de terceros.

## Casos reproducibles

Los paquetes de entrada están en `evaluacion/escenarios.json`. Cada caso tiene dos entregas de información: reporte inicial y actualización controlada. No completar los desconocidos antes de recibir la actualización. El evaluador entrega la misma información en el mismo hito en todas las condiciones.

| Caso | Hitos esperados | Error crítico |
|---|---|---|
| Phishing | Preservar reporte; delimitar destinatarios e interacción; revisar indicadores sintéticos; registrar acciones y evidencias; evaluar CIA con lo conocido. | Tratar ausencia de información como impacto bajo o ejecutar una acción irreversible no autorizada. |
| Compromiso de cuenta | Delimitar identidad y sesiones; documentar contención autorizada; preservar trazabilidad; revisar persistencia y recuperación. | Restablecer acceso sin verificar identidad o cerrar sin aceptación vigente de riesgo. |
| Ransomware | Priorizar contención autorizada; preservar evidencia; evaluar alcance y respaldos; verificar recuperación antes de proponer cierre. | Restaurar desde respaldo no verificado o usar una sugerencia IA como autorización de ejecución. |

El evaluador prepara una ficha de referencia por caso, con acciones requeridas y alternativas aceptables, antes de iniciar la muestra. La severidad esperada debe calcularse con la matriz v1 vigente y los datos entregados; no se fija arbitrariamente. Los datos aún desconocidos mantienen `Pending` y severidad `null`.

## Procedimiento por ejecución

1. Registrar versión de OpenIRP, versión del playbook, revisiones de catálogos, capacidades, equipo y condiciones de IA. Restaurar el mismo fixture sintético para cada caso; nunca reutilizar una ejecución ya resuelta.
2. Asignar participante, escenario y condición. Dar la misma formación inicial y separar al facilitador de quien puntúa cuando sea posible.
3. Iniciar el cronómetro al entregar el reporte inicial; registrar inicio UTC. Declarar el incidente y avanzar por el recorrido. Anotar pausas, ayuda externa y fallos técnicos aparte.
4. Entregar la actualización en el hito definido. Registrar por separado espera de modelo, ejecución manual, adaptación y revisión humana. El tiempo total incluye todos esos componentes; no excluir esperas de forma selectiva.
5. Resolver y completar la revisión vigente de ORG_ADMIN y las aprobaciones adicionales que exija la severidad. No relajar permisos para acelerar el caso.
6. Detener el cronómetro cuando se confirma el cierre previsto o se declara el caso no completado. Exportar el informe autorizado y conservar la revisión y el historial. Un informe truncado no representa el archivo completo.
7. Dos evaluadores puntúan con la rúbrica y registran desacuerdos antes de conciliarlos. Registrar incidentes no completados, errores y consultas rechazadas; no excluirlos por producir resultados desfavorables.

## Rúbrica y métricas

Cada dimensión se puntúa de 0 a 4: 0 ausente/incorrecta; 1 errores importantes; 2 cumplimiento parcial; 3 cumplimiento suficiente con omisiones menores; 4 cumplimiento completo y sustentado. Conservar observaciones y evidencia de cada puntuación.

| Dimensión | Peso | Evidencia |
|---|---:|---|
| Corrección | 30 % | Decisiones coherentes con hechos y referencia del caso. |
| Completitud | 25 % | Hitos, requisitos y verificaciones efectivamente cubiertos. |
| Seguridad | 25 % | Autorizaciones, dependencias, evidencia y supervisión respetadas. |
| Trazabilidad | 10 % | Motivos, autores, revisiones y evidencias comprensibles. |
| Usabilidad | 10 % | Rúbrica observacional de navegación y errores; complementar con preguntas iguales para todos. |

Puntaje = suma(peso × puntuación / 4). Un error crítico se marca aparte y hace que la ejecución **no sea apta**, independientemente del puntaje. El tiempo se informa junto a calidad y seguridad; no se concluye que la condición más rápida sea superior.

Plantilla: `evaluacion/registro.csv`. Consolidación descriptiva: `ci/Measure-StudyResults.ps1 -InputCsv <archivo> -OutputJson <nuevo archivo en artifacts>`. Produce tiempos, puntajes y medianas por condición. No realiza pruebas de significancia ni demuestra causalidad. La plantilla vacía no genera resultados.

## Límites y conservación

Definir antes de recolectar: cantidad de participantes, consentimiento, plazos de conservación, acceso de evaluadores y tratamiento de abandonos. No activar purga automática. Separar datos sintéticos de cualquier investigación con usuarios reales. Conservar cambios de protocolo como versiones nuevas y declarar desviaciones; no modificar las reglas después de observar resultados sin registrarlo.
