# Renovación local de los casos de práctica · 2026-12-09

**COMPLETADO mediante retirada lógica**, a solicitud explícita del usuario. Operador: Codex, usando la sesión ya iniciada del ORG_ADMIN de OpenIRP, la interfaz y los servicios auditados. No hubo SQL de escritura, cambio de permisos, migraciones, reinicios, cuentas nuevas ni operaciones en GitHub.

## Preparación y respaldo

Antes de escribir se verificaron los tres UUID de la captura, organización y revisiones. Se creó un dump privado con ACL limitada al usuario y SYSTEM; se restauró en un contenedor nuevo PostgreSQL 17 sin red. Restauración sin errores; coincidieron incidentes/revisiones y conteos de organizaciones, usuarios, membresías, playbooks, evidencias, ejecuciones y eventos. Se retiró únicamente ese contenedor de restauración.

## Retirada auditada

| Caso anterior | Estado final | Revisión antes → después |
| --- | --- | --- |
| Correo sospechoso | Descartado | 20 → 21 |
| DEMO 01 - Phishing en correo de la PYME | Descartado | 16 → 19 |
| DEMO 02 - Ransomware con respaldo por verificar | Descartado | 6 → 8 |

La ejecución activa del DEMO 01 fue cancelada con motivo, sin completar sus seis tareas. Después se pasó a En evaluación y Descartado. El DEMO 02 pasó primero de Registrado a En evaluación. No se inventó resolución ni se cambiaron impactos/severidades para retirar registros. Permanecen los 42 eventos originales y las tres evidencias previas. Descartado conserva historia y permite la reapertura por el circuito normal; no es borrado físico. Todos los estados sigue incluyendo esos registros.

## Casos nuevos


| Caso existente | Identificador | Abrir |
| --- | --- | --- |
| PRÁCTICA 01 · Phishing de facturación | 5cb15fc4-b641-45ba-bb22-4d632ec361ad | [Abrir caso](https://localhost:7744/#incident/28d813ad-4571-48bd-baa7-55f36567af51/5cb15fc4-b641-45ba-bb22-4d632ec361ad/detail) |
| PRÁCTICA 02 · Compromiso de cuenta comercial | 9c32db61-6dff-43b7-a8bd-9344123cb959 | [Abrir caso](https://localhost:7744/#incident/28d813ad-4571-48bd-baa7-55f36567af51/9c32db61-6dff-43b7-a8bd-9344123cb959/detail) |
| PRÁCTICA 03 · Ransomware simulado en archivos | 8ccab0b9-981d-4c1f-814f-479d8d3a2444 | [Abrir caso](https://localhost:7744/#incident/28d813ad-4571-48bd-baa7-55f36567af51/8ccab0b9-981d-4c1f-814f-479d8d3a2444/detail) |

Los tres se verificaron Registrados, revisión 1, con responsable, CIA, contexto, criticidad, severidad y máximo histórico sin definir. No se asociaron activos ni precargaron tareas/evidencias: esas son actividades de aprendizaje de la guía.

## Verificación y continuación

- Base: 6 incidentes en total, 3 descartados y 3 nuevos; 51 eventos frente a los 42 iniciales.
- Sin cambios de conteos en usuarios (3), membresías (2), organizaciones (2), playbooks (4), evidencias (3) y ejecuciones (1, ahora cancelada).
- Interfaz: filtro Texto del incidente = PRÁCTICA, tres resultados y tres sin cerrar, todos con clasificación pendiente.
- No se ejecutaron pruebas funcionales contra la base habitual ni los recorridos completos; fue una operación de datos autorizada, con consultas finales de solo lectura.
- Evidencias privadas y respaldo: artifacts/casos-practica-20261209-0433336cc4b8486e9a44b8f4448e4bfb/, backup-verification.json y operation-verification.json. No versionar ni compartir el dump.

Abre primero PRÁCTICA 01, asigna responsable y continúa en la [guía actualizada](../manual/Guia_Practica_Tres_Casos_2026-12-09.md). No lo registres otra vez. Si se limpian filtros o se elige Todos, los anteriores se podrán consultar como Descartados.
