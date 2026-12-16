# Mejora de ADAPT y repetición de doce escenarios

Estado: **COMPLETADO** por Codex en la rama `trabajo/evaluacion-comparativa`, sin commit, push ni merge. La instalación habitual no recibió la nueva migración. La revisión independiente de código no encontró hallazgos accionables; se completó con pruebas y lectura independiente de las doce salidas reales.

## Cambio implementado

`OllamaLocalAssistant` identifica ADAPT como `openirp-adapt-step-v2`. Sus instrucciones distinguen disponibilidad declarada de verificada, estados UNKNOWN/UNAVAILABLE y predecesores PENDING. Conservan aprobaciones y evidencias. El esquema admite cero elementos en `assumptions`; transporte y servicio rechazan la recomendación completa si incumple. No se limpian frases para aparentar validez. EXPLAIN conserva su contrato.

La migración `20261216125523_SupportAdaptPromptV2` admite recibos ADAPT v1/v2 y exige v2 para una aceptación vigente. No actualiza ni relabela los registros v1; siguen siendo historial con su resultado original. La reversión se detiene si existen recibos v2, sin borrarlos. Hay 35migraciones en código; la base habitual conserva 34.

Archivos: `OllamaLocalAssistant.cs`, `IncidentAssistanceService.cs`, `AssistanceMapping.cs`, migración/Designer/snapshot, `AdaptationTests.cs` y `AdaptationTransportTests.cs`. La restricción de lista no garantiza sustento semántico en `guidance` o `cautions`.

## Ensayo real y resultados

Evidencia: `artifacts/tesina-ia-contextual-20261216`. Las fichas y la pauta son byte por byte iguales a la comparación previa. Se congelaron ocho archivos y la configuración antes de inferencias. Modelo qwen3:4b-instruct, digest `0edcdef34593eac1aa2be9c7d06c432dcf81945adca5eca2f27662c18f168ba0`, temperatura 0, think=false, num_ctx 4096, num_predict 384.

Se ejecutaron 36 celdas, doce inferencias reales y cero reintentos. Un observador local11436 reenvió las solicitudes sin cambios al Ollama11435 y capturó los cuerpos. Los doce contenidos originales coinciden con las recomendaciones API. No hubo proveedor simulado ni alternativa remota en este ensayo. Las suites de software sí utilizan proveedores simulados donde corresponde.

| Medida | Ensayo anterior | Repetición |
| --- | --- | --- |
| A · Catálogo |48/79 (60,8 %)|48/79 (60,8 %)|
| B · Reglas |79/79 (100 %)|79/79 (100 %)|
| C · Reglas + IA |58/79 (73,4 %)|79/79 (100 %)|
| Casos C≥80% |5/12|12/12|
| Salidas con hechos/supuestos no sustentados detectados |12/12|0/12|
| Decisión informativa/operativa por agente |0 aceptadas/12 rechazadas|11aceptadas/1 rechazada|
| Tareas pendientes/completadas |216/0|216/0|

El total evalúa el conjunto B+IA, no precisión del modelo aislado. Las tres modalidades eligieron la misma guía por categoría, una sola candidata por categoría. La IA intervino después de seleccionar. Medianas de consulta A18,3ms/B26,1ms/C27,1ms; inferencia posterior3,349s (2,794–9,337s). No son tiempos humanos.

S09 fue rechazada operativamente por no nombrar respaldos ausentes ni REMEDIATE pendiente en su prosa. Ya no afirma copias existentes/seguras y conserva integridad, aprobación y evidencia por verificar. B conserva la ausencia y dependencia; aplicando la regla original de conjunto e instrucciones condicionales, G4/G7 pasan. Root inicialmente propuso penalizarlos; la revisión independiente motivó la conciliación registrada. La sensibilidad97,5 % (77/79) no sustituye el resultado principal. S08 también omite predecesor en IA; S07 produjo5 cautelas frente a 4 solicitadas pero dentro del máximo 10; S10 llama críticas a capacidades incluido MFA recomendado sin cambiar el catálogo. Estas debilidades no se ocultan en el 100 % conjunto.

No hubo participantes ni evaluadores humanos. Los334 eventos de auditoría abarcan preparación/generación/revisión, no 334 inferencias. No se ejecutaron acciones externas. Los recibos se revisaron por el mecanismo de la aplicación con cuenta QA; sus nombres de revisión humana no convierten al agente en participante.

## Validación del software

- Release:0 errores y0 advertencias.
- API completa:1497/1497 en PostgreSQL17 y 1497/1497 en PostgreSQL18, sin fallidas ni omitidas; migraciones/SQL/EF correctos. TRX y run.json enlazados en `software-validation.json`.
- Sintaxis web correcta;261/261 interfaz y14/14 Chromium. Diez fichas PF01–PF10 contrastadas con métodos aprobados en ambas regresiones.
- Focales ADAPT:140/140 y 1/1 de historial. Se conservó el fallo inicial por CHECKv1 incompatible previo a la migración; no es fallo semántico del modelo.
- Dos capturas de recibos existentes, sin inferencias adicionales. Fixture y observador retirados; servicios habituales conservados. Puertos de prueba usados15434/15435/15437, porque Windows excluye el rango554xx.
- Grafo AST Graphify actualizado (5.979 nodos, 15.744 aristas). El índice MCP fast devolvió resultados desactualizados y el intento full terminó con «Transport closed»; queda pendiente refrescar ese índice, por lo que se contrastó con los archivos. Sin dependencias añadidas, sin secretos reales en el paquete, sin vulnerabilidades críticas nuevas conocidas por esta revisión focal; no constituye auditoría integral.

## Tesina y conservación

Se partió del Word guardado por el usuario (SHA256 `2d6e00696cecade5ed5dd7ad99d4d2ed01889ab81ff72de5b9f0b92182bfc9f2`), conservando su cambio de declaración. Se agregaron §8.8, §10.5, AnexoI, tres tablas y tres figuras, y se ajustaron resumen, conclusión, índice y evidencia de software. Resultado: 61 páginas, 22 tablas, 20 figuras más logo, 72 entradas de índices comprobadas. Los18medios originales, estilos, secciones, encabezados y pies se conservaron; tablas de resultados anteriores intactas. Se verificaron336 archivos previos y el ZIP anterior completo sin cambios.

Entrega Word: `C:/Users/jrios/OneDrive/IngenieriaCiberseguridad/Trimestre6/Prroyecto de Titulo/Entrega_Tesina/Entrega_Comparativa_IA/aicc200_s11jrios.docx`. Evidencias junto a ese archivo. Lectura obligatoria antes de futuras revisiones: `C:/Users/jrios/OneDrive/IngenieriaCiberseguridad/Trimestre6/Prroyecto de Titulo/BITACORA_DOCUMENTAL.md`. También registrada en memoria del proyecto, reglas generales de documentos y AGENTS de la carpeta documental.

## Interpretación y siguiente trabajo

Se corrigió el comportamiento de supuestos observado en esta regresión de desarrollo. Los mismos casos motivaron el ajuste y se reutilizaron: no son una muestra independiente ni 24 escenarios nuevos. Cambiaron conjuntamente instrucciones, esquema y validación, sin ablación. C igualó B; no se demuestra beneficio adicional de IA, seguridad general, eficacia en PYMES ni ahorro humano. Se requiere validación humana de pauta, escenarios no usados durante el ajuste, alternativas de catálogo y participantes. Antes de instalar esta versión en `openirp_dev`, preparar respaldo/ensayo y autorización pertinente; no ejecutar migración implícita al retomar.
