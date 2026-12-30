# Guitar Master

Aplica AGENTS.md y luego docs/decisions.md. Si hay contradicciones con otros documentos o principios del proyecto, pide aclaración antes de programar. Consulta docs/permissions.md antes de acciones sensibles. Respeta sus niveles y bloqueos. docs/test.md es de solo lectura.

Usa el modelo elegido por el usuario. El enrutamiento automático sigue suspendido. Sin autorización explícita, no uses task-router ni el selector. Tampoco sustituyas modelos ni delegues tareas o revisiones. Los ejecutores no delegan. Si falta una revisión independiente obligatoria, indícalo y conserva las aprobaciones pendientes. Mantén desactivada la recogida automática de telemetría.

## Desarrollo

Elige el método según la tarea. Busca los símbolos relevantes y consulta solo el contexto necesario. Para retomar trabajo usa docs/current.md. Consulta docs/decisions.md antes de cambiar arquitectura, stack o algoritmos y docs/sdd.md para contratos. Si el cliente no carga skills, lee el SKILL.md correspondiente en `.agents/skills/<nombre>/`.

- TypeScript estricto con noUncheckedIndexedAccess. Svelte 5 con runes. Evita any injustificado, `export let` y `$:`.
- Mantén Canvas 2D a 60 fps. Evita reactividad Svelte por frame desde Canvas, AudioWorklet o Worker.
- Antes de tocar src/ui o src/renderer aplica ui-design-system. Para Canvas aplica también highway-renderer. Usa var(--token) de theme.css en UI y PALETTE de palette.ts en Canvas. Sin códigos hex fuera de esos archivos. Valida primitivas y variantes en el styleguide y espera aprobación visual antes de integrar.
- Consulta Modern Web Guidance (modern-web-guidance-plugin) para APIs web modernas, CSS, rendimiento o accesibilidad.
- Antes de cambiar reproductor o pedagogía consulta docs/phase-0/README.md. Distingue auditoría de propuestas. Verifica identidad musical y continuidad entre vistas con Mock Loop según docs/phase-0/player-lab.md. Distingue simulación, medición y aprobación visual.
- Mantén las ayudas opcionales y la práctica sin revisión obligatoria. Separa desempeño asistido de recuerdo independiente. Para fases consulta docs/phase-0/roadmap.md y para lecciones docs/examples/AUG_MUSIC_THEORY/lecciones/INDEX.md.

## Verificación

Tras la última edición ejecuta `bun run verify`. Aplica el nivel más alto del cambio según [la política de verificación](.agents/skills/verify-and-close/SKILL.md).

- Solo [canciones](src/content/songs/README.md) y datos de Playlist admitidos en JSON · validación de contenido y regresiones focalizadas automáticas.
- Funcionalidad, código, configuración o cambios mixtos · check y suite completa. Usa `--full` para forzar ese nivel.
- Arquitectura, audio, DSP, transporte, workers o renderer · `bun run verify --build` y pruebas de navegador aplicables. Todo cierre de fase o hito requiere `--build`, incluso si solo cambió contenido.

Cumple las pruebas aplicables de docs/test.md. Tras dos fallos del mismo problema, incluso al cambiar de modelo, detente y aplica el cortafuegos. Consulta verify-and-close para alternativas y bloqueos.

Informa del resultado y de lo pendiente. Actualiza docs/current.md si cambia el estado del proyecto. Reserva docs/progress.md para hitos, cambios de fase y bloqueos, y docs/lessons.md para incidentes con aprendizaje reutilizable.
