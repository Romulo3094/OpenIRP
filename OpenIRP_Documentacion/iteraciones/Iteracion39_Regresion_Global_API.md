# Iteración39 — regresión global de la API

Fecha:2026-10-30. **Completada para el MVP funcional local.**

Suite global completa sin filtro: **1426/1426 PostgreSQL17.11 y 1426/1426 PostgreSQL18.6**, sin fallidas ni omitidas, mismos IDs únicos y nombres/parametrizaciones y32 casos nuevos de conversión incluidos. Es una ejecución final única por motor; no una unión de selecciones parciales ni la suma de casos solapados. Compilación Release0 errores/advertencias, EF sin diferencias pendientes. Las fuentes C# y ensamblados se conservaron por hash durante las pruebas.

Cubre los módulos existentes de identidad, organizaciones, catálogos, incidentes/severidad, ciclo de vida/cierre/riesgo, playbooks/publicación/clones, ejecución/dependencias/aprobaciones/omisiones/excepciones/seguridad, evidencias/RESTRICTED y asistencia local. La nueva selección valida propuesta→borrador PRIVATE→publicación ordinaria y los controles de inicio: sin publicar se niega; con retirada heredada se niega. Las ejecuciones y cierres ordinarios se prueban en sus escenarios globales respectivos. El transporte IA de estas suites es simulado y acotado; no equivale a ejecutar inferencias reales para cada caso ni a evaluar pertinencia empírica.

Los servidores/bases de prueba son temporales e independientes de openirp_dev; no se usó la base habitual para cuentas/datos sintéticos. Los runners prueban migraciones desde vacío, verificaciones SQL existentes, consistencia EF y, en PG18, bootstrap offline deshabilitado/habilitado/repetido. Las pruebas nuevas incluyen cuenta SQL limitada y concurrencia/rollback de auditorías.

HTTPS local real comprueba health/OpenAPI/Swagger200, contratos públicos y seis operaciones protegidas401 anónimas. Las respuestas autenticadas/CSRF y reglas de negocio se comprueban adicionalmente en bases temporales. Esto no afirma un smoke real de todas las rutas ni una prueba de carga.

[Matriz TRX/hashes](../../artifacts/playbook-proposal-conversion/validation.json). [Cierre y límites](../entregas/Cierre_API_Iteraciones38_40.md). Comandos públicos reproducibles: ./ci/Test-IdentityDocker.ps1 y ./ci/Test-IdentityLocal.ps1; el runner nativo inicia pg_ctl oculto con salidas separadas para evitar heredar pipes del servidor.
