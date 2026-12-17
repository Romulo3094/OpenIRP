# Panel de invitaciones vacío y prueba de navegador intermitente (2026-12-16)

Agente: Claude Code. Rama `trabajo/prueba-navegador-ci`, creada por orden del usuario para investigar la falla del workflow Frontend en GitHub Actions ([ejecución](https://github.com/Romulo3094/OpenIRP/actions/runs/49942257970)).

## Qué se encontró

El recorrido de navegador falla de forma intermitente: 3 de las 12 ejecuciones con el conjunto completo de pruebas terminaron en error; dos de ellas corresponden a ramas de Dependabot. El commit `ed8c63b` falló y los dos siguientes, sin cambios de código, pasaron.

**Defecto confirmado.** En Mantenedores, si se abría «Invitaciones por correo» mientras la tabla principal todavía cargaba, el panel quedaba vacío, sin aviso ni reintento. `InvitationPanel.load()` abandonaba la consulta cuando el mantenedor estaba ocupado y nadie la retomaba. Con hasta 200 ms de espera añadida por respuesta, la apertura falló en 10 de 14 intentos; con hasta 800 ms, en 14 de 14.

**Relación con GitHub, sin confirmar.** El defecto hace fallar la prueba de revocación de invitaciones cuando el equipo responde lento. Es compatible con la duración de dos de las ejecuciones fallidas (175 y 176 s). La de `ed8c63b` duró 92 s y podría tener otra causa. Su registro exige iniciar sesión en GitHub y no se revisó.

## Qué cambió

- `account-access.js`: si el mantenedor está ocupado, el panel muestra «Consultando invitaciones…» y deja la consulta pendiente.
- `maintenance.js`: al terminar de cargar o guardar, avisa al panel para que la retome.
- `app.spec.mjs`: prueba nueva que retiene la carga de la tabla y abre el panel.
- `playwright.config.mjs`: en GitHub Actions, cada prueba fallida aparece como anotación, visible sin iniciar sesión.

## Revisión transversal

Se buscaron en `apps/web/public` las consultas que se abandonan si la vista está ocupada: administración de membresías, inicio, incidentes y sus secciones, evidencias, IA, ejecuciones, borradores de playbooks y mantenedores. La revisión fue por lectura de código. Ninguna otra deja un panel vacío: muestran su propio estado de carga o solo se bloquean al guardar, con los controles deshabilitados. Las pestañas de Mantenedores ignoran un clic hecho durante la carga, pero conservan la tabla y su aviso; no se modificaron.

## Verificación

| Comprobación | Resultado |
| --- | --- |
| Prueba nueva con el código anterior | Falla, como se esperaba; las otras 14 pasan |
| Recorridos Chromium con la corrección | 15/15 |
| Tres repeticiones completas, con datos nuevos y hasta 800 ms de espera por respuesta | 15/15 en cada una |
| Pruebas web y `check` | 267/267, sin errores |

Todo se ejecutó en Windows con PostgreSQL desechable, ya retirado. No se usó `openirp_dev`. La API no cambió.

## Pendiente

- Revisión cruzada por Codex.
- Ejecución en GitHub Actions, que ocurre al integrar en `master` o abrir una solicitud de cambios.
- Confirmar la causa de la ejecución de 92 s con su registro.
