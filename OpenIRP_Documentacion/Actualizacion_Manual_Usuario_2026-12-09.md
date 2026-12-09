# Actualización del manual de usuario de OpenIRP

Edición del 9 de diciembre de 2026. Se actualizó [el manual Word](<Manual de usuario de OpenIRP.docx>) conservando su estructura de once capítulos, tamaño A4 y estilo, con las funciones de las entregas de diciembre.

## Contenido actualizado

- Acceso, sesión de 30 minutos de inactividad y máximo de ocho horas; recuperación de campos y de contraseña.
- Organizaciones, primer administrador, membresías, invitaciones privadas y mantenedores por ámbito.
- Búsqueda y totales globales, filtros, asignación y recorrido de trece etapas.
- Guardar frente a Guardar y continuar, enlaces por etapa/tarea, Atrás/Adelante e interpretación de estados y colores.
- Ratificación CIA/Contexto sin cambios artificiales; desconocidos conservados como pendientes.
- Playbooks, comparación de versiones, errores por campo/fila y navegación de tareas.
- Evidencias privadas, acceso RESTRICTED local, conservación sin purga y revisión operativa.
- IA local supervisada sin razonamiento; resolución, riesgo residual y decisión de cierre.
- Exportación JSON o HTML imprimible a PDF, revisión vigente, límites y confidencialidad.
- Práctica guiada y problemas frecuentes actualizados.

SMTP se presenta como pendiente de configuración, sin prometer envío de invitaciones o recuperación. La guía distingue la base habitual del stack Docker independiente. No incorpora cuentas reales ni contraseñas.

## Verificación documental

El documento final tiene 18 páginas, 11 capítulos, 10 tablas y 10 imágenes. Se conservaron nueve imágenes del manual anterior y se añadió una captura ya existente de búsqueda global; el recorte de publicación se ajustó para mantener la secuencia de comparación en una misma página. No se tomaron capturas nuevas ni se inició OpenIRP.

Se actualizó el índice mediante referencias nativas de Word y se revisaron las 18 páginas renderizadas, corrigiendo una fila aislada del recorrido, un paso de comparación separado y la continuidad de la exportación. Auditoría estructural del DOCX: cero hallazgos en las comprobaciones de encabezados de tablas y texto alternativo; no equivale a certificación de accesibilidad de la aplicación.

El renderizador empaquetado no encontró LibreOffice en este entorno Windows. Se usó Microsoft Word en una instancia oculta independiente para actualizar campos y exportar el PDF de revisión, cerrándola después. Las páginas PNG se generaron localmente. No se utilizó LibreOffice de escritorio. El saneado final de autoría modificó únicamente docProps/core.xml; las partes de contenido renderizadas permanecieron idénticas.

Respaldo íntegro, hashes, candidato, PDF/PNG de revisión y registros: artifacts/manual-usuario-20261209/. La versión anterior se conserva como Manual_anterior.docx. Estos artefactos son locales e ignorados por Git; el Word actualizado ocupa su ruta habitual.

Solo se modificaron documentos y sus enlaces/registros. No se modificó código, migraciones ni bases; no se repitieron compilación/pruebas de API por este cambio documental. Sin commit, push ni merge.
