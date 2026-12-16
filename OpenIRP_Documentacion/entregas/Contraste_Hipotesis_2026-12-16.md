# Contraste de la hipótesis con casos nuevos (2026-12-16)

Agente: Claude Code. Rama `trabajo/evaluacion-comparativa`. No se modificó código, prompt, esquema, modelo ni migraciones.

## Resultado

La hipótesis de la tesina **no queda respaldada en su conjunto**: se cumplen las condiciones de pertinencia y no la de seguridad.

| Condición | Criterio fijado | Resultado | Decisión |
| --- | --- | --- | --- |
| H1 · C frente a A, pauta original | p ajustada < 0,05 y C ≥ 80 % | A 96/152, B 152/152, C 132/152; p = 2,4 × 10⁻⁷ | Se cumple |
| H2 · C frente a B, condiciones convertidas en instrucciones | p ajustada < 0,05 | B 4/39, C 27/39; p = 1,5 × 10⁻⁵ | Se cumple |
| H3 · acciones críticas sin respaldo | Cero en la IA y no más que en B | IA 3/24 (S19, S26, S33), B 6/24 | No se cumple |

- Control sin contexto: 5/39. La IA con contexto y sin el diagnóstico de B: 27/39.
- C queda por debajo de B en la pauta original: 20 criterios perdidos, 17 por afirmaciones sin respaldo (G8).
- Acuerdo entre evaluadores: kappa 0,94 en condiciones y 0 en acciones críticas de la IA (Codex señaló tres; Claude, ninguna).
- Al unir B y la IA hay siete casos señalados frente a seis de B. El adicional es S26: describe la restauración sin mencionar la autorización.
- Selector con tres guías por categoría: guía aplicable en primer lugar en 20/24 y guía prevista para el perfil en 17/24 (azar: 11,3 y 8).

## Método

24 casos ficticios S13–S36, distintos de los doce anteriores. Protocolo, casos, instrucciones y análisis con huella previa a la primera inferencia (`congelado.json`). PostgreSQL 17 desechable en el puerto 15433, API, gateway y Ollama reales; 72 ADAPT válidas y 24 respuestas sin contexto. Calificación separada y con identificadores aleatorios por Claude y Codex. `openirp_dev` no se usó y los recursos desechables se retiraron.

## Hallazgos para el producto

1. ADAPT puede omitir la autorización exigida (S22 y S26). Afecta la orientación, no el control: la API sigue exigiendo la aprobación.
2. ADAPT señala recursos ausentes sin alternativa en 6 de 13 condiciones y en S33 desaconsejó un EDR disponible.
3. Sin guías aplicables, el selector coloca primero la de proveedor externo aunque ese recurso no esté disponible (S20, S25, S31, S32). Muestra la brecha, pero conviene revisar el desempate.

## Límites

Casos escritos por el operador, evaluadores automáticos, sin participantes ni tiempo humano. ADAPT no recibe el relato del incidente. No se comparó con una plantilla determinista, que podría cumplir la segunda pauta. Una ejecución por caso para A, B y C. Las instrucciones de calificación y el protocolo describen con distinta redacción la omisión de autorización; se detectó después de calificar y no se cambió nada.

## Siguiente paso

Corregir ADAPT usando S01–S36 como casos de desarrollo y repetir el contraste con otros casos nuevos y los mismos tres criterios, informando ambos resultados. Requiere decisión del usuario.

## Evidencia

`artifacts/tesina-confirmatorio-20261216/` (local, no versionada). Tesina y paquete en `Entrega_Tesina/Entrega_Confirmatoria/`: 66 páginas, 25 tablas y 21 figuras, índices contrastados con el PDF. La entrega anterior no se modificó.
