# Catálogo inicial de playbooks de libre acceso

Entrega: 2026-11-20. Tres adaptaciones resumidas en español, editadas para OpenIRP.

| Categoría | Playbook | Fuente |
|---|---|---|
| PHISHING | Phishing · Respuesta inicial | [CERT SG, IRM 16](https://github.com/certsocietegenerale/IRM/blob/main/EN/IRM-16-Phishing.pdf) |
| ACCOUNT_COMPROMISE | Compromiso de cuenta · Respuesta inicial | [CERT SG, IRM 22: Business Email Compromise](https://github.com/certsocietegenerale/IRM/blob/main/EN/IRM-22-Business_Email_Compromise.pdf) |
| RANSOMWARE | Ransomware · Contención y recuperación | [CERT SG, IRM 17](https://github.com/certsocietegenerale/IRM/blob/main/EN/IRM-17-Ransomware.pdf) |

Cada guía tiene seis tareas, dependencias, evidencia obligatoria, aprobaciones de acciones sensibles y capacidades requeridas/recomendadas. En ransomware la contención precede al análisis detallado; preparar contactos no debe retrasar el aislamiento urgente autorizado. La guía de cuentas adapta BEC y añade comprobaciones generales de identidad: no sustituye procedimientos específicos de cada proveedor ni una respuesta especializada a compromisos privilegiados.

## Atribución y licencia

Originales de CERT Société Générale, con la colaboración de CERT aDvens, publicados en [IRM](https://github.com/certsocietegenerale/IRM), bajo [Creative Commons Attribution 3.0 Unported](https://creativecommons.org/licenses/by/3.0/). La revisión de fuentes consultada fue `21a9f05d75dc0a65227224fd8b21a2e15718a442`. La [licencia del repositorio original](https://github.com/certsocietegenerale/IRM/blob/21a9f05d75dc0a65227224fd8b21a2e15718a442/LICENSE.md) permite adaptación con atribución.

OpenIRP seleccionó, resumió, tradujo y reestructuró el material; añadió evidencia, aprobaciones, capacidades y advertencias de operación. El contenido de estas tres adaptaciones se ofrece también bajo CC BY 3.0; esto no modifica la licencia del código del aplicativo. Se conservan fuente, autores, licencia, identificación de cambios y advertencia de ausencia de garantías dentro de las instrucciones de cada playbook, visibles también al clonarlo. No existe aprobación ni respaldo de los autores originales.

## Uso en el aplicativo

1. Iniciar sesión y seleccionar una organización activa.
2. Abrir Playbooks y consultar el catálogo público publicado; filtrar por categoría si corresponde.
3. Revisar instrucciones, fuentes, tareas y capacidades. Un ORG_ADMIN puede clonar la versión publicada a su organización y adaptarla mediante el flujo de borrador/revisión/publicación.
4. Completar el contexto del incidente y evaluar la aplicabilidad del playbook. Resolver faltas de capacidades mediante los mecanismos existentes antes de iniciar la ejecución.
5. Ejecutar tareas manualmente, adjuntar evidencia y obtener las aprobaciones exigidas. Las guías no ejecutan comandos sobre sistemas externos.
6. Revisar resultados y registrar la evaluación vigente de riesgo residual de ORG_ADMIN antes del cierre.

La condición PUBLIC significa catálogo compartido entre usuarios autenticados de OpenIRP. No se habilita registro público, membresía implícita ni acceso de PLATFORM_ADMIN a incidentes de organizaciones.

## Instalación explícita en otras bases

El JSON se incluye como recurso en Infrastructure; no se descarga contenido remoto al arrancar. El servidor no instala playbooks automáticamente ni aplica migraciones. Usar una base ya migrada y respaldada. La instalación modifica únicamente el catálogo público mediante el servicio normal de creación, solicitud de revisión y publicación auditada.

Desde una consola local con `ConnectionStrings__OpenIRP` configurada por el operador:

```powershell
dotnet build apps/api/OpenIRP.slnx -c Release
$env:OPENIRP_CATALOG_INSTALL_ENABLED = 'true'
$env:OPENIRP_CATALOG_ACTOR_ID = '<GUID de un PLATFORM_ADMIN existente y activo>'
$env:OPENIRP_CATALOG_PUBLICATION_JUSTIFICATION = '<motivo explícito de la publicación con aprobación propia>'
try {
    dotnet apps/api/OpenIRP.Api/bin/Release/net10.0/OpenIRP.Api.dll --install-public-playbooks
    if ($LASTEXITCODE -ne 0) { throw 'Revisar el error de instalación antes de continuar' }
} finally {
    Remove-Item Env:OPENIRP_CATALOG_INSTALL_ENABLED, Env:OPENIRP_CATALOG_ACTOR_ID, Env:OPENIRP_CATALOG_PUBLICATION_JUSTIFICATION -ErrorAction SilentlyContinue
}
```

Este comando confía en el operador con acceso a la base y exige un administrador existente; no crea ni eleva cuentas y no pide ni cambia contraseñas. La aprobación propia queda identificada con su justificación en el historial. Un bloqueo de sesión evita importaciones simultáneas. Se verifican categorías y capacidades activas antes de crear la primera guía.

Repetir el comando conserva las entradas ya instaladas. El marcador `OpenIRP starter:<clave>:v1` de la versión original permite reconocerlas aunque se hayan renombrado o editado. Las retiradas permanecen retiradas. No se sobrescriben guías privadas ni se vuelven a publicar guías existentes. Si otro contenido público contiene el mismo marcador, el operador debe revisarlo; dos coincidencias producen un conflicto explícito.

Cada transición usa su propia transacción auditada. Si una operación falla a mitad, puede quedar un borrador o revisión pendiente. La repetición lo informa y lo conserva; un administrador debe completar o rechazar esa revisión por los endpoints habituales. La instalación del lote no es una única transacción.

## Verificación y respaldo local

Evidencias técnicas en `artifacts/public-starter-catalog/`, excluidas de Git. El respaldo local contiene datos privados: conservarlo con acceso restringido. Antes de la carga local se verifica la restauración completa del dump en otro contenedor sin conectividad de red. No se necesitan migraciones nuevas ni cambios de frontend.

Resultados finales de compilación, pruebas e instalación: consultar la bitácora de esta entrega.

### Resultado de esta entrega

Instalados y publicados los tres playbooks en la base local `openirp_dev`. Se verificó la restauración completa del respaldo antes de la carga y una segunda instalación sin duplicados. Compilación Release: 0 errores y 0 advertencias; integración: 93 pruebas aprobadas, ninguna omitida. No se aplicaron migraciones nuevas.

### Propuestas con IA y tamaño de contexto

La propuesta conserva la plantilla completa con sus controles. Se corrigió el límite que impedía consultar las tres guías iniciales: las propuestas pueden usar hasta 8192 de contexto, manteniendo respuestas breves y el modo sin razonamiento. Una plantilla mayor sigue produciendo un mensaje específico y requiere seleccionar/adaptar una plantilla más breve mediante el flujo normal; no se recorta automáticamente.

Si la API está abierta bajo VS Code con la compilación anterior, detener e iniciar nuevamente la depuración y recargar el navegador antes de seleccionar la guía. Una excepción anterior mostrada por el depurador no corresponde a una respuesta del modelo: era el rechazo local del presupuesto antes de la inferencia.

### Controles obligatorios (2026-12-16)

Las cuatro guías declaran controles por paso, tomados de sus propias instrucciones. Al ejecutar de nuevo el instalador, cada guía pública que siga igual al catálogo recibe una versión nueva con los controles; las editadas, en borrador o retiradas no cambian. Las copias privadas se actualizan desde el editor. [Textos y procedimiento](../entregas/Controles_Obligatorios_Paso_2026-12-16.md).
