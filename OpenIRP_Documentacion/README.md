# Documentación de OpenIRP


Corrección web: [panel de invitaciones y prueba de navegador intermitente](entregas/Panel_Invitaciones_Prueba_Navegador_2026-12-16.md).

Tercer contraste: [ADAPT v4 con las 132 configuraciones restantes](entregas/Tercer_Contraste_ADAPT_v4_2026-12-16.md).

Lineamientos para la IA: [controles obligatorios por paso y cómo definirlos en un playbook nuevo](entregas/Controles_Obligatorios_Paso_2026-12-16.md).

ADAPT v3: [corrección y segundo contraste con 48 casos sorteados](entregas/ADAPT_v3_Segundo_Contraste_2026-12-16.md).

Evaluación de la hipótesis: [contraste con 24 casos nuevos, resultados y límites](entregas/Contraste_Hipotesis_2026-12-16.md).

Entrega de asistencia: [ADAPT v2, réplica de doce escenarios y límites de sus resultados](entregas/IA_Contextual_Replica_2026-12-16.md).

Índice de la documentación del proyecto. Si vas a retomar el trabajo, empieza por el [estado del proyecto](Estado_Proyecto.md).

## Documentos vivos (raíz)

Entrega de selección y evaluación: [selector contextual y comparación técnica de doce escenarios](entregas/Selector_Contextual_Comparacion_Tecnica_2026-12-15.md).

Se actualizan en cada entrega y los usan los agentes y hooks del repositorio, por eso permanecen en la raíz.

| Documento | Contenido |
| --- | --- |
| [Estado_Proyecto.md](Estado_Proyecto.md) | Estado vigente, pendientes, errores conocidos y registro de sesiones. Lectura obligatoria al retomar. |
| [Bitacora_Desarrollo_OpenIRP.md](Bitacora_Desarrollo_OpenIRP.md) | Historia del desarrollo, con una sección numerada por cambio. |
| [OpenIRP_Planificacion_Integral.md](OpenIRP_Planificacion_Integral.md) | Documento maestro de planificación y diseño técnico, con trazabilidad de cada entrega. |

`Registro_Administrador_OpenIRP.md` es privado y local: Git lo ignora y no se publica.

## Subcarpetas

| Carpeta | Contenido |
| --- | --- |
| [iteraciones/](#iteraciones) | Guías de cada iteración de la API: el Paso 26 y las iteraciones 2 a 40. |
| [entregas/](#entregas) | Cierres de bloques de iteraciones, auditorías y entregas posteriores al MVP. |
| [frontend/](#frontend) | Estado y alcance de la web local. |
| [operacion/](#operación) | Cómo ejecutar, depurar y probar la API en local. |
| [referencia/](#referencia) | Material de diseño y contenido de apoyo. |
| [evaluacion/](#evaluación) | Protocolo de evaluación empírica y sus plantillas. |
| [manual/](#manual) | Manual de usuario en Word, sus figuras y el registro de su actualización. |

## Iteraciones

| Iteración | Guía |
| --- | --- |
| 1 (Paso 26) | [Identity y administración local](iteraciones/Paso26_Administracion_Local.md) · [Auditoría administrativa básica](iteraciones/Paso26_Auditoria_Local.md) |
| 2 | [Catálogos, capacidades y activos](iteraciones/Iteracion02_Catalogos_Capacidades_Activos.md) |
| 3 | [Registro inicial de incidentes](iteraciones/Iteracion03_Registro_Incidentes.md) |
| 4 | [Activos afectados por incidente](iteraciones/Iteracion04_Activos_Incidente.md) |
| 5 | [Capacidades y limitaciones por incidente](iteraciones/Iteracion05_Capacidades_Incidente.md) |
| 6 | [Evaluación CIA](iteraciones/Iteracion06_Evaluacion_CIA.md) |
| 7 | [Alcance y afectación operacional](iteraciones/Iteracion07_Contexto_Incidente.md) |
| 8 | [Criticidad evaluada](iteraciones/Iteracion08_Criticidad_Incidente.md) |
| 9 | [Severidad actual y máximo histórico](iteraciones/Iteracion09_Severidad_Incidente.md) |
| 10 | [Ciclo de vida y cierre](iteraciones/Iteracion10_Ciclo_Vida_Cierre.md) |
| 11 | [Catálogo de playbooks y borradores](iteraciones/Iteracion11_Catalogo_Borradores_Playbooks.md) |
| 12 | [Revisión, publicación y vigencia de versiones](iteraciones/Iteracion12_Publicacion_Versiones_Playbooks.md) |
| 13 | [Clonación autorizada de playbooks](iteraciones/Iteracion13_Clonacion_Playbooks.md) |
| 14 | [Ejecuciones, tareas y dependencias](iteraciones/Iteracion14_Ejecuciones_Tareas.md) |
| 15 | [Aprobaciones de pasos](iteraciones/Iteracion15_Aprobaciones_Pasos.md) |
| 16 | [Evidencias TEXT/REFERENCE](iteraciones/Iteracion16_Evidencias_Incidente_Tarea.md) |
| 17 | [Archivos privados de evidencia](iteraciones/Iteracion17_Archivos_Privados_Evidencia.md) |
| 18 | [Omisiones autorizadas](iteraciones/Iteracion18_Omisiones_Autorizadas.md) |
| 19 | [Cobertura de capacidades por ejecución](iteraciones/Iteracion19_Cobertura_Capacidades_Ejecucion.md) |
| 20 | [Excepciones por dependencia](iteraciones/Iteracion20_Excepciones_Dependencias.md) |
| 21 | [Estado actual de dependencias](iteraciones/Iteracion21_Vigencia_Dependencias.md) |
| 22 | [Revocación de excepciones](iteraciones/Iteracion22_Revocacion_Excepciones.md) |
| 23 | [Bloqueo de seguridad y continuidad](iteraciones/Iteracion23_Bloqueo_Seguridad_Continuidad.md) |
| 24 | [Preparación para el cierre](iteraciones/Iteracion24_Preparacion_Cierre.md) |
| 25 | [Contexto para revisar el cierre](iteraciones/Iteracion25_Contexto_Revision_Cierre.md) |
| 26 | [Evaluación y aceptación de riesgo de cierre](iteraciones/Iteracion26_Evaluacion_Riesgo_Cierre.md) |
| 27 | [Soporte de evidencias por ejecución](iteraciones/Iteracion27_Soporte_Evidencias_Ejecucion.md) |
| 28 | [Revisión técnica humana de evidencias](iteraciones/Iteracion28_Revision_Tecnica_Evidencias.md) |
| 29 | [Alternativas operativas verificadas](iteraciones/Iteracion29_Alternativas_Operativas_Validadas.md) |
| 30 | [Avisos de seguridad en versiones derivadas](iteraciones/Iteracion30_Propagacion_Avisos_Seguridad.md) |
| 31 | [Evidencias RESTRICTED](iteraciones/Iteracion31_Evidencias_RESTRICTED.md) |
| 32 | [Verificación y diagnóstico sin purga](iteraciones/Iteracion32_Diagnostico_Archivos_Privados.md) |
| 33 | [Explicación de pasos con IA local](iteraciones/Iteracion33_Asistencia_Local_Explicacion_Pasos.md) |
| 34 | [Revisión humana de la asistencia](iteraciones/Iteracion34_Revision_Humana_Asistencia.md) |
| 35 | [Adaptación de pasos con IA local](iteraciones/Iteracion35_Adaptacion_Local_Pasos.md) |
| 36 | [Resumen de incidentes con IA local](iteraciones/Iteracion36_Resumen_Local_Incidentes.md) |
| 37 | [Propuestas de playbooks supervisadas](iteraciones/Iteracion37_Propuestas_Playbooks.md) |
| 38 | [Conversión de propuestas a borrador PRIVATE](iteraciones/Iteracion38_Conversion_Propuestas_PRIVATE.md) |
| 39 | [Regresión global de la API](iteraciones/Iteracion39_Regresion_Global_API.md) |
| 40 | [Entrega y comprobación operativa local](iteraciones/Iteracion40_Entrega_Operativa_Local.md) |

## Entregas

En orden cronológico:

- [Entrega previa a IA (iteraciones 28–32)](entregas/Entrega_PreIA_Iteraciones28_32.md)
- [Cierre de la API (iteraciones 38–40)](entregas/Cierre_API_Iteraciones38_40.md)
- [API: entrega y operación local del MVP](entregas/API_MVP_Entrega_Local.md)
- [Auditoría UX/UI y plan de corrección (2026-11-20)](entregas/Auditoria_UX_UI_Plan_Correccion_2026-11-20.md)
- [Correcciones UX/UI (2026-11-20)](entregas/Correcciones_UX_UI_2026-11-20.md)
- [Usabilidad, flujo guiado y mantenedores (2026-12-07)](entregas/Mejoras_Usabilidad_Flujo_2026-12-07.md)
- [Mejoras integrales: Docker, búsqueda, acceso privado e informes (2026-12-08)](entregas/Mejoras_Integrales_2026-12-08.md)
- [Endurecimiento del acceso y controles de calidad (2026-12-09)](entregas/Endurecimiento_Acceso_Calidad_2026-12-09.md)

- [Tabla de incidentes: cabecera y paginación (2026-12-09)](entregas/Tabla_Incidentes_Paginacion_2026-12-09.md)

- [Revisión transversal de once variantes de tabla (2026-12-09)](entregas/Revision_Transversal_Tablas_2026-12-09.md)

- [Sistema de diseño y consistencia UX/UI del frontend (2026-12-13)](entregas/Sistema_Diseno_UX_2026-12-13.md)

## Frontend

- [Frontend local: acceso, incidentes y playbooks](frontend/Frontend_Local.md): documento vivo, con una sección por entrega de la web.
- [Frontend4I: aceptación completada (2026-11-06)](frontend/Frontend4I_Estado_Local.md)

## Operación

- [Renovación de los tres casos de práctica (2026-12-09)](operacion/Renovacion_Casos_Practica_2026-12-09.md).

- [Ejecución y depuración local](operacion/Ejecucion_Depuracion_Local.md)
- [Swagger UI local](operacion/Swagger_Local.md)
- [Verificación de hooks Claude/Codex (2026-12-09)](operacion/Verificacion_Hooks_2026-12-09.md)

## Referencia

- [Catálogo inicial de playbooks de libre acceso](referencia/Catalogo_Playbooks_Libres.md)
- [Propuesta de regla determinista de severidad v1](referencia/Propuesta_Regla_Severidad_v1.md)

## Evaluación

- [Protocolo de evaluación empírica v1](evaluacion/Evaluacion_Empirica_Protocolo_v1.md)
- Plantillas: [escenarios.json](evaluacion/escenarios.json) y [registro.csv](evaluacion/registro.csv)

## Manual

- [Guía práctica de tres casos](manual/Guia_Practica_Tres_Casos_2026-12-09.md) · [Versión para leer e imprimir](manual/Guia_Practica_Tres_Casos_2026-12-09.html).

- [Manual de usuario de OpenIRP (Word)](<manual/Manual de usuario de OpenIRP.docx>), con sus imágenes en [figuras/](manual/figuras/)
- [Actualización del manual (2026-12-09)](manual/Actualizacion_Manual_Usuario_2026-12-09.md)

## Convenciones

- Cada iteración de API va en `iteraciones/IteracionNN_<Tema>.md`, con número de dos dígitos para que el listado quede en orden.
- Cada entrega posterior va en `entregas/<Tema>_<YYYY-MM-DD>.md`.
- Toda guía nueva se enlaza en este índice y se resume en una sección nueva de la bitácora y de la planificación.
- Las secciones históricas no se reescriben: las correcciones se agregan como entradas nuevas.
