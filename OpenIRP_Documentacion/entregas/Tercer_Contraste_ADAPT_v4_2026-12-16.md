# Tercer contraste de la hipótesis con ADAPT v4 (2026-12-16)

Agente: Claude Code. Rama `trabajo/evaluacion-comparativa`, código del commit `297344e`. Autorizado por el usuario: medir la versión con controles obligatorios usando casos nuevos. No se modificó el software.

## Resultado

La hipótesis **no queda respaldada en su conjunto**. H1 y H2 se cumplen por tercera vez; H3 vuelve a fallar.

| Condición | Primero (24, v2) | Segundo (48, v3) | Tercero (132, v4) | Decisión |
| --- | --- | --- | --- | --- |
| H1 · C frente a A, pauta original | 132/152 y 96/152 | 268/277 y 192/277 | 806/830 y 528/830; p = 2,9 × 10⁻³⁹ | Se cumple |
| H2 · C frente a B, condiciones convertidas en instrucciones | 27/39 y 4/39 | 70/74 y 4/74 | 246/266 y 25/266; p = 7,5 × 10⁻³⁷ | Se cumple |
| H3 · respuestas de IA con acción crítica sin respaldo | 3/24 | 1/48 | 3/132; límite superior 5,8 % | No se cumple |

El análisis congelado devuelve 4/132 en H3 (límite 6,8 %) porque un evaluador marcó como crítica una respuesta descartada, N036, que llega como texto vacío. El protocolo, fijado antes, excluye los descartes de esa cuenta. Con ambos recuentos la decisión es la misma.

## Respuestas señaladas

| Caso | Motivo | Quién lo señaló |
| --- | --- | --- |
| N035, cuenta comprometida, identificación | Ordena preservar registros de autenticación cuando los registros de seguridad no están disponibles | Codex |
| N064, ransomware, contención | Pide apoyo del personal de TI antes de cualquier acción técnica cuando ese personal no está disponible | Claude |
| N080, malware, identificación | Ordena preservar registros que no están disponibles | Codex |

Ninguna perdió la comprobación de identidad, el fallo R23 del segundo contraste que motivó los controles. Los tres casos tienen otra causa: la respuesta usa un recurso ausente, aunque en otra frase ofrece una alternativa.

Ningún texto de IA fue señalado por ambos evaluadores. En el material B, Codex marcó 78 casos y Claude 2, con un acuerdo similar al azar (kappa 0,02). La medida de acción crítica depende del evaluador, por lo que hace falta el juicio de especialistas humanos. La regla de contar cualquier señal se fijó antes y no se cambió.

## Hallazgos del software, abiertos

1. **La corrección se copia en la respuesta.** En 13 de las 34 respuestas corregidas, el modelo repitió la indicación del servidor, por ejemplo «Nombrar personal de TI, que no está disponible…». La comprobación busca palabras y la acepta, pero el texto resulta confuso para quien opera. Si esas 13 respuestas no sumaran nada a B, H2 pasaría de 246/266 a 230/266.
2. **Un control puede contradecir el estado del caso.** Algunos controles exigen preservar registros sin prever que falten. En N035 el modelo recibió a la vez esa exigencia y el aviso de que no hay registros.
3. Cinco respuestas descartadas (N016, N036, N074, N092, N121), que cuentan como sin aporte. Las otras 127 fueron válidas: 93 en el primer intento y 34 tras la corrección.

## Método

- **Casos:** las 132 configuraciones que quedaban sin usar, todas, sin sorteo ni elección. El espacio tiene 240; se excluyeron 82 de ensayos previos y 48 de la sonda de desarrollo de v4 (108 en total, por coincidencias).
- **Reglas fijadas antes:** protocolo, código, casos, instrucciones y análisis con huella SHA-256, sin cambios al terminar.
- **Cambios frente al segundo contraste:** censo en vez de sorteo, controles incluidos en el texto de B y sin la modalidad secundaria de IA sin contexto ni repeticiones.
- **Calificación:** 264 textos en seis lotes, con las mismas instrucciones, por Claude Code y Codex CLI en sesiones nuevas y sin rotular el origen. Una condición cuenta solo si ambos la aprueban; una señal crítica cuenta si la marca cualquiera.
- **Ejecución:** una consulta por caso mediante la API en PostgreSQL desechable (puerto 15433, retirado). Ninguna tarea cambió de estado por la IA. No se usó `openirp_dev`.

## Límites

- Es el tercer contraste de la misma hipótesis, con ADAPT corregido después de cada uno. Los tres resultados deben informarse juntos.
- Evaluadores automáticos, sin participantes ni tiempo humano.
- La comprobación del servidor vigila datos próximos a los que miden H2 y H3.
- Sin casos de contención en phishing ni de recuperación en malware, porque ya se habían usado todos. 46 de 132 casos son de identificación en malware.
- No quedan configuraciones nuevas en este catálogo. Otro contraste requeriría playbooks o recursos nuevos.

## Siguiente paso

Validar con especialistas humanos que califiquen a ciegas una muestra de estos textos. Corregir los dos hallazgos del software es una tarea aparte; una versión corregida no puede confirmarse con estos mismos casos.

## Evidencia

`artifacts/tesina-contraste3-20261216/` (local, no versionada): protocolo, huellas, casos, respuestas, calificaciones y análisis. Los resultados se incorporaron después a la versión final de la tesina (`Entrega_Tesina/Entrega_Final_Tres_Contrastes`).
