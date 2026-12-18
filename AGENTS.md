# Guitar Practice Lab

## Gobierno
Rige AGENTS.md, luego docs/decisions.md. Ante contradicciones entre documentos o con ideas centrales, detente y pide feedback antes de programar. Lee docs/permissions.md antes de comandos o ediciones sensibles. Respeta niveles y bloqueos. docs/test.md siempre de solo lectura en ejecución.

**Router de modelos: SUSPENDIDO temporalmente para benchmarks.** Hasta autorización explícita del usuario para reactivarlo, el agente principal no aplica .agents/skills/task-router/SKILL.md, no ejecuta el selector y no realiza selección automática, sustitución de modelos ni delegación a otros modelos, incluida la revisión delegada. Ejecuta las tareas con el modelo seleccionado manualmente por el usuario; si una revisión independiente es necesaria y no está disponible, informa la limitación y conserva las aprobaciones obligatorias. Los ejecutores no delegan. Se conservan intactos el router, su skill y las reglas de enrutamiento para su posterior reactivación. Las demás reglas del harness siguen vigentes.

## Invariantes
- TypeScript strict + noUncheckedIndexedAccess, Svelte 5 runes. Sin any injustificado, export let ni $:.
- Canvas 2D a 60 fps y AudioWorklet + Worker nunca disparan reactividad Svelte por frame.
- Activa ui-design-system antes de tocar src/ui o src/renderer y highway-renderer para Canvas. Solo var(--token) de theme.css y PALETTE de palette.ts respectivamente. Sin hex fuera de esos archivos. Primitivas y aprobación visual en styleguide antes de integrar.
- Consulta Modern Web Guidance (modern-web-guidance-plugin) para APIs web modernas, CSS, rendimiento o accesibilidad.

## Contexto en docs/
En context.ts agrupa consultas con `--also`. Presupuesto conjunto de 8192 bytes ajustable con `--bytes`. Con salida 2 continúa desde el `--offset` indicado hasta recuperar todas las secciones obligatorias.
Desde la raíz, `bun .agents/context.ts adr|lesson|ui|progress [texto]` lista encabezados o recupera secciones. Busca primero símbolos. Lee secciones pertinentes y amplía si hay dependencias o incertidumbre.
- current.md para continuidad y phase-1.md para avances de Tiempo. decisions.md para decisiones técnicas y de producto antes de cambiar arquitectura, stack o algoritmos. sdd.md para contratos y examples.md para ejemplos. harness-roadmap.md para el registro de tareas del harness (recupéralas con bun .agents/context.ts harness H-XXX).
- Antes de cambiar reproductor o pedagogía consulta phase-0/README.md. Distingue auditoría de propuestas. Antes de implementar fases identifica la salida en phase-0/roadmap.md. Para lecciones usa examples/AUG_MUSIC_THEORY/lecciones/INDEX.md.
- Reproductor: verifica identidad musical y continuidad temporal entre vistas con Mock Loop (phase-0/player-lab.md). Documenta simulación, medición y aprobación visual pendiente.
- Conserva ayudas opcionales, práctica sin revisión obligatoria y distinción entre desempeño asistido y recuerdo independiente.

## Cierre
Aplica verify-and-close y docs/test.md. Tras la última edición ejecuta bun run check y bun test, también bun run build al cerrar fase o tocar audio, workers o renderer. Tras dos fallos del mismo problema detente y aplica el cortafuegos, incluso si cambió el modelo. Consulta lessons.md ante fallos o aprendizajes (tres puntos). Actualiza progress.md al completar, cambiar de fase o bloquearte y current.md si cambia el estado.
