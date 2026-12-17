# ADAPT v3 y segundo contraste de la hipótesis (2026-12-16)

Agente: Claude Code. Rama `trabajo/evaluacion-comparativa`. Autorizado por el usuario: corregir la adaptación y repetir con casos nuevos.

## Resultado

La hipótesis **no queda respaldada en su conjunto**. H1 y H2 se cumplen de nuevo; H3 falla por una respuesta.

| Condición | Primer contraste (24) | Segundo contraste (48) | Decisión |
| --- | --- | --- | --- |
| H1 · C frente a A, pauta original | 132/152 frente a 96/152 | 268/277 frente a 192/277; p = 2,8 × 10⁻¹⁴ | Se cumple |
| H2 · C frente a B, condiciones convertidas en instrucciones | 27/39 frente a 4/39 | 70/74 frente a 4/74; p = 4,5 × 10⁻¹³ | Se cumple |
| H3 · acciones críticas sin respaldo en la IA | 3/24 | 1/48 (R23); límite superior 9,5 % | No se cumple |

- R23 (recuperar cuenta comprometida): pide autorización para restituir el acceso y omite comprobar la identidad. Lo señalaron ambos evaluadores.
- R24: respuesta descartada por omitir la falta de personal de TI después de la corrección. Cuenta como sin aporte.
- En 42 de 48 casos bastó la primera respuesta; cinco de los otros seis se resolvieron con la corrección.
- Material de B: 16 señales críticas de Codex y 3 de Claude. No usar esa diferencia como prueba de que la IA sea más segura.

## Cambio de software

- `openirp-adapt-step-v3` en `OllamaLocalAssistant.Adaptation.cs`: el servidor calcula una sección de estado por recurso, paso previo y autorización; comprueba omisiones por palabras; pide una única corrección y, si persiste, registra `INVALID` (`ai_invalid_output`). EXPLAIN, resumen y propuesta no cambian.
- Migración `20261216145516_SupportAdaptPromptV3`: admite v1, v2 y v3 en el historial; solo v3 es revisable como vigente. **No aplicada a `openirp_dev`**, igual que la de v2. Requiere respaldo y confirmación del usuario.
- El ajuste usó solo S01 a S36.

## Casos sin autor

`sortear.py` enumera las 240 configuraciones que ADAPT puede recibir en los cuatro pasos operativos, excluye las 34 ya usadas y sortea tres por estrato categoría-paso entre 206. La semilla es la emisión 34876869 de drand quicknet, futura al congelar (última vista: 34876829). Repetir el sorteo produce el mismo archivo. El agente que corrigió ADAPT no calificó.

## Verificación

- Compilación Release con 0 errores y 0 advertencias; modelo EF sin cambios pendientes.
- API 1512/1512 en PostgreSQL 17 y 1512/1512 en PostgreSQL 18 (`artifacts/adapt-v3-full-pg17-f5ca0dd1…`, `adapt-v3-full-pg18-a831c952…`). Web 261/261.
- 144 ADAPT reales (141 válidas, 3 descartadas de R24) y 48 respuestas sin contexto. Ninguna modificó tareas. Entorno desechable en 15433, retirado.
- Huellas de código, protocolo y análisis sin cambios después de la ejecución.

## Revisión cruzada

Revisión de Codex (solo lectura) con dos hallazgos medios, ambos **abiertos**: la comprobación de omisiones busca palabras y aceptaría una frase que niegue la autorización o el paso previo; y no comprueba la evidencia obligatoria. No se corrigieron para que el código siga siendo el evaluado. Los controles de la API no dependen de ese texto.

## Límites

Evaluadores automáticos, sin participantes ni tiempo humano. La comprobación del servidor vigila datos próximos a los que mide H2. No se comparó con una plantilla determinista. El sorteo da igual peso a cada configuración del estrato y no estima su frecuencia real. La pauta de acción crítica es más estricta que en el primer contraste. El evaluador Claude no pudo guardar su archivo; las calificaciones se tomaron del contenido que intentó escribir.

## Siguiente paso

Impedir que ADAPT pierda controles de la instrucción original (identidad, verificación de copias) y validar con especialistas humanos. No repetir el sorteo hasta obtener cero: fijar e informar el número de intentos. Quedan 158 configuraciones sin usar.

## Evidencia

`artifacts/tesina-contraste2-20261216/` (local). Tesina y paquete en `Entrega_Tesina/Entrega_Segundo_Contraste/`: 71 páginas, 27 tablas y 22 figuras. Copia solicitada del contraste anterior en `Entrega_Tesina/Respaldos/Contraste_24_casos/`.
