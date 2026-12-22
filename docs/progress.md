# Estado y Progreso del Proyecto (`docs/progress.md`)

Registro de hitos, cambios de fase y bloqueos de **Guitar Master**. Los cambios rutinarios se consultan en Git.
Para historial de Fases 1–5 anteriores, ver [docs/archive/progress-history.md](archive/progress-history.md).

---

Consulta el [estado actual](current.md) y el [historial de Styleguide y sesión](archive/styleguide-history.md). Conserva hasta cinco entradas recientes y archiva las anteriores sin perder pendientes.

## Hitos y bloqueos recientes

- **2026-12-22 · Marcadores A/B alineados con el metrónomo**
  - Cambios · `Timeline.Start` y `Timeline.End` comparten ancho fijo de 39 px con `Transport.Metronome` en el panel de reproducción, conservando sus `data-part` y el ajuste de Practice Lab. Añadida prueba de regresión en `tests/ui-components.test.ts`.
  - Verificación · `bun run verify` — `bun run check` sin errores ni avisos y 484 pruebas correctas en 53 archivos.
  - Visual · Pendiente la aprobación visual en navegador.
  - Incidente · ninguno

- **2026-12-20 · ChordSlab Liquid Chevron en styleguide, Mock Loop y Practice Lab**
  - Cambios · Motor compartido [ChordSlab](practice-lab.md#chordslab-liquid-chevron) en `src/renderer/chord-slab.ts` y `highway-primitives.ts`, con slab adaptativa, cápsula de trastes, marcadores, tipografía medida y cinco estados. `StyleguideView` demuestra direcciones, estados, voicings 6/5/4/3, exclusiones, al aire, trastes dobles, nombres largos, slab estrecha, palm mute y rake muerto; `HighwayCanvas` usa la fase del reloj y respeta movimiento reducido; Practice Lab y Mock Loop consumen el mismo motor.
  - Verificación · `bun run check` (tsc, svelte-check y biome, 0 errores), `bun test` — 426 pruebas en 49 archivos, 56384 aserciones, y `bun run build` correcto.
  - Visual · Chrome sin interfaz a 1440×1000 y 390×844: capturas de styleguide, Mock Loop reproducible y Practice Lab con datos reales. El hash de píxeles confirmó animación de chevrones y estado Active, Ghosted estática y `prefers-reduced-motion` sin movimiento. Sin errores de consola. Aprobación visual humana y dispositivo físico pendientes.
  - Incidente · ninguno

- **2026-12-19 - Practice Lab en validación**
  - Cambios · [Practice Lab](practice-lab.md) comparte reloj, vistas y transporte. Configuración de lecciones, ayudas y gestos. Resuelto el bloqueo de declaración y contratos de reloj.
  - Verificación · `bun test` sobre nueve archivos de UI, proyección, gestos y reproductor, 81 pruebas aprobadas y 4968 aserciones.
  - Visual · Chrome aislado, sin aprobación visual ni prueba en dispositivo.
  - Incidente · L-053

- **2026-12-19 · Harness, ejecución, calidad y catálogo**
  - Cambios · [Contrato por intento](model-routing.md#contrato-de-ejecución-por-intento), calidad declarada por tarea y pruebas Python integradas en Bun. [GM02](archive/gm-bench-02.md) incorpora herramientas de planificación, evaluación y comparación. Piloto detenido. [Catálogo y política](model-routing.md#identidad-y-política) separados sin cambiar preferencias. [Simulación Astra](model-routing.md#simulación-de-esfuerzo-astra) sin despacho. [Lanzador Node](model-routing.md#portabilidad-del-harness) opcional para estado, contexto y verificación.
  - Verificación · `bun test tests/harness.test.ts` — 23 pruebas, 212 aserciones. `bun run verify` pasó 364 pruebas sin editar progreso, estado ni lecciones.
  - [GM02](gm02-split-protocol.md) · A1 y B1 pasaron bajo MXC y las seis entregas superaron la evaluación automática. No se alcanzaron los objetivos. [Plan del harness](harness-roadmap.md) en pausa. Selección manual y contexto a demanda.
  - Visual · Coincidencia de píxeles del marcador en ambos tamaños. Sin aprobación visual ni revisión ciega independiente. H-016 sigue abierto.
  - Incidente · L-048, L-049, L-050, L-051, L-052

- **2026-12-18 · H-010 y H-016, validación de Codex y GM02**
  - Cambios · [H-010](model-routing.md#compatibilidad-de-codex-en-sesiones-de-proyecto) con identidad v2 en 9 de 15 turnos y contraste acumulado en 7. [GM02](archive/gm-bench-02.md) sin ahorro en tres pares. H-009 reconstruyó cinco consultas sin pérdidas. Segunda ronda detenida por falta de entrega SVG. La comprobación manual de archivos distinguió las tres entregas de los tres árboles sin cambios.
  - Pruebas adicionales · `python -B benchmarks/gm02/test_submission.py` — 7 pruebas correctas.
  - Verificación · `bun test tests/harness.test.ts tests/codex-gm01.test.ts` — 27 pruebas, 218 aserciones.
  - Visual · Capturas SVG del control medidas, aprobación humana pendiente. H-010 y H-016 abiertos. Sin importaciones ni activación de recogida o routing.
  - Incidente · L-046, L-047, L-048

Archivo documental del 14 de diciembre de 2026 · [Conversación de diseño y Fase 0](archive/design-conversation/README.md). Se preservaron 33 mensajes, ocho citas y la imagen de referencia sin cambiar la fase activa.

El 16 de diciembre, Astra 6.3 contrastó la evaluación del proyecto con la implementación. El [roadmap](phase-0/roadmap.md) enlaza 15 [tickets por fase](phase-0/tickets.md) con criterios de aceptación y dependencias.

El usuario aprobó la enmienda a ADR-012 y autorizó ejecutar los tickets pendientes hasta la fase 6. Se comprobó el selector Staff pitch, la continuidad temporal y la preferencia guardada. El [registro de validación](phase-2-6-validation.md) recoge la evidencia y los criterios pendientes.
