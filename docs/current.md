# Estado actual — 2026-12-19

Fase 6 (Aplicación y audio real) implementada en práctica y **abierta**: faltan validación acústica, rendimiento y revisión en equipo físico, y la aprobación visual de transiciones. [Evidencia de fase 6](phase-6.md).

- [Audio acústico](acoustic-playback.md): candidato en revisión; 34 muestras CC0, 6 pruebas específicas en Node. Pendientes Bun, build, escucha y revisión visual.
- [Practice Lab](practice-lab.md) en revisión visual y física. L-053 resuelto. Se conservan / y Mock Loop.
- [Grabado](engraving-investigation.md): enmienda ADR-011 aprobada. Candidato B2 aislado en `src/engraving/` con 26 pruebas y evidencia en `docs/engraving-evidence/`; correcciones de revisión externa aplicadas ([nota](engraving-b2-review/review-corrections.md)). **Integración bloqueada hasta aprobación visual explícita**. Producción ya usa escala uniforme, composición `full`/`compact`/`minimal` y Mock Loop apilado por debajo de 814 px, conservando 120/240.
- [F2-01](phase-2.md) abierto. Play pierde el foco al arrancar el audio. Las vistas dobles desbordan en 667 y 844. [Pendientes](phase-2-6-validation.md) de teléfono físico, glifos, técnicas y escucha comparativa.
- Staff pitch guarda guitarra/concierto (ADR-012). [Últimas comprobaciones](progress.md) y [política de modelos](model-routing.md).

Reemplaza este resumen cuando cambien fase, objetivo o bloqueos. Mantén menos de 400 tokens y conserva la historia en progress.md.
