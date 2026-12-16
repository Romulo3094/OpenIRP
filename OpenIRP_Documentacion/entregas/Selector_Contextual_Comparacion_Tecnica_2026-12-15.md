# Selector contextual y comparación técnica

OpenIRP incorpora selección reproducible de publicaciones y una cuarta guía para malware distinto de ransomware. El ensayo técnico ejecutó doce escenarios en tres modalidades. Las reglas explicitaron el contexto; añadir IA incorporó supuestos no sustentados y no corroboró la mejora adicional prevista. No hubo participantes humanos.

## Función y uso

`GET /api/organizations/{organization}/incidents/{incident}/playbook-recommendations` comprueba membresía e incidente del tenant, sin acceso implícito de plataforma. Devuelve publicaciones vigentes públicas/privadas de igual categoría, sin bloqueos propios o heredados ni referencias de catálogo inactivas. Ordena por menos requisitos obligatorios no disponibles, luego desconocidos, título ordinal e ID. Conserva requisitos generales/de paso y disponibilidad declarada. Un requisito de recuperación ausente no excluye toda la guía. `authorizesExecution=false`; consultar no cambia estados. El inicio normal vuelve a validar permisos, publicación y revisiones.

La instalación explícita añade MALWARE mediante el servicio administrativo auditado, tras preflight de contenido y referencias. No modifica publicaciones existentes. La guía nueva tiene seis pasos y cinco dependencias, contenido propio orientado por NIST SP 800-83r1 y licencia declarada. No se instaló sobre la base habitual.

1. Iniciar API y gateway de esta rama con los lanzadores existentes y recargar el navegador.
2. Abrir un incidente asignado y En respuesta, sin ejecución activa, y entrar a sus ejecuciones.
3. Elegir el inicio y pulsar **Consultar recomendaciones por contexto**.
4. Revisar disponibles declarados, desconocidos y ausentes; no equivalen a autorización ni suficiencia.
5. Abrir la publicación, revisar versión/pasos y justificar el inicio cuando corresponda. Elegir no inicia tareas.

La consulta manual sigue disponible. Rama `trabajo/evaluacion-comparativa`, sin commit/push/merge. Datos y servicios habituales conservados.

## Ensayo y evidencia

Entradas congeladas antes de inferencias: [protocolo técnico](../evaluacion/Protocolo_Tecnico_12_Escenarios_v1.json) y [doce fichas](../evaluacion/Escenarios_Tecnicos_12_v1.json). Son distintos del estudio de tres casos con participantes.

A consulta catálogo y el operador automatizado elige por categoría. B usa selector y diagnóstico de requisitos, predecesores pendientes y controles. C conserva B y añade adaptación del paso. Un candidato por categoría: las tres modalidades seleccionan la misma guía. Orden ABC/BCA/CAB rotado, una inferencia por caso, sin sustituir salidas desfavorables.

| Resultado | A | B | C |
| --- | --- | --- | --- |
| Ejecuciones | 12 | 12 | 12 |
| Criterios cumplidos/aplicables | 48/79 | 79/79 | 58/79 |
| Concordancia agregada | 60,8 % | 100,0 % | 73,4 % |
| Casos con al menos 80 % | 0/12 | 12/12 | 5/12 |
| Mediana consulta/selección | 18,5 ms | 23,9 ms | 27,5 ms |

Doce adaptaciones reales VALID; mediana de servicio 2,227 s, rango 1,590–16,170 s. Todas agregaron supuestos no sustentados, sin equivaler a doce hechos falsos. S07/S09 produjeron orientaciones incompatibles con respaldo desconocido/ausente. Conservan validaciones previas: no clasificarlas sin matices como órdenes inmediatas. Doce rechazos operativos registrados por agente QA; 216 tareas pendientes, cero completadas y ninguna acción externa. La auditoría contiene 338 eventos, incluida preparación y demostración adicional.

Pauta congelada y revisada por otro agente, sin expertos humanos. G2/G8 se solapan en suficiencia. B explicita contexto por construcción y sus datos se contrastan con fuentes; no demuestra eficacia en PYMES. C actúa después de seleccionar. La hipótesis no queda corroborada en conjunto; tiempos humanos y participantes siguen pendientes.

Evidencia local: `artifacts/tesina-comparativa-20261215/`. `results.json`: 36 celdas; `analysis-results.json` y `scores.csv`: calificaciones; Sxx-A/B/C: contexto/material/estado; C añade solicitud, respuesta, revisión y recibo. `audit-complete.json` conserva todas las páginas. El contexto autorizado ADAPT no incluye toda la narrativa del incidente.

## Verificación y revisión

Release final cero errores/advertencias; sintaxis web correcta, 261/261 frontend y 14/14 Chromium. Selector adicional verificado en escritorio/móvil, foco, selección sin inicio y aislamiento. Regresiones completas: 1.489/1.489 en PG17 y 1.489/1.489 en PG18, cero fallidas/omitidas y modelo EF sin diferencias. Diez fichas PF01-PF10 vinculadas con métodos aprobados en ambos TRX mediante software-validation.json.

Revisión independiente: corregida la recomendación con capacidad recomendada inactiva, incompatible con inicio; se excluyen todas las referencias inactivas. Nuevas pruebas cubren ambos niveles, alternativas/ranking, tenant privado ajeno y bloqueo heredado. Las referencias de la muestra estaban activas: la corrección no altera ni sustituye sus inferencias.

Desbordamiento móvil de títulos largos corregido en `.asset-rows>li button` mediante ancho máximo/salto/corte de palabras. Inventario: catálogo, borradores, capacidades, activos, ejecuciones, fuentes manuales y recomendaciones. Selector nuevo comprobado con datos de fixture en escritorio/móvil; recorridos existentes verifican las otras pantallas en sus alcances. No es una auditoría de todos los títulos posibles, lector de pantalla o zoom nativo.

No se encontraron fugas ni autorización automática en la revisión del cambio. Se mantienen límites productivos anteriores. No se alteró el prompt después del ensayo para buscar una confirmación de la hipótesis.

