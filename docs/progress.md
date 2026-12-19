# Estado y Progreso del Proyecto (`docs/progress.md`)

Registro de hitos, cambios de fase y bloqueos de **Guitar Master**. Los cambios rutinarios se consultan en Git.
Para historial de Fases 1–5 anteriores, ver [docs/archive/progress-history.md](archive/progress-history.md).

---

Consulta el [estado actual](current.md) y el [historial de Styleguide y sesión](archive/styleguide-history.md). Conserva hasta cinco entradas recientes y archiva las anteriores sin perder pendientes.

## Hitos y bloqueos recientes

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

- **2026-12-18 · H-014 y cobertura H-015**
  - Cambios · Verificación de cierre y lecciones en state.ts, invalidación de recibos en verify.ts y pruebas de integración con repositorios temporales.
  - Verificación · `bun test tests/harness.test.ts tests/task-router.test.ts` — 31 pruebas, 246 aserciones.
  - Visual · No aplica al harness. H-015 sigue abierto para los siguientes incrementos. Router y recogida automática suspendidos.
  - Incidente · L-045

- **2026-12-18 · Auditoría y primeras mejoras del harness**
  - [Informe y protocolo GM02](archive/harness-v3-audit.md) y [registro aprobado](harness-roadmap.md).
  - H-010 · [Dictamen independiente APPROVED](harness-roadmap.md#h-010--telemetría-automática-de-peticiones) de `bf6559d` respecto a `57405a7` solo para el adaptador manual de lectura GM01 P01–P04. Pasaron 7 pruebas con 39 aserciones. H-010 sigue abierto para otras fuentes y recogida automática, sin autorización para ampliar ni activar.
  - H-009 y H-011 cerrados tras revisión estándar. Corregidos IDs en títulos, recuento por intento y anexado JSONL. Pasaron 15 pruebas de harness (136 aserciones) y 7 de GM01 (39). H-008, H-014 y H-015 siguen en progreso.
  - H-012 cerrado tras revisión estándar. Doctor correcto y 6 pruebas de harness con 53 aserciones. Registro real pendiente en H-013.
  - H-007 · [Inventario local](model-routing.md#inventario-local-h-007) y 19 pruebas de harness y router con 127 aserciones. Pendientes integración y revisión arquitectónica. Router suspendido y B2 pendiente de aprobación visual.

Archivo documental del 14 de diciembre de 2026 · [Conversación de diseño y Fase 0](archive/design-conversation/README.md). Se preservaron 33 mensajes, ocho citas y la imagen de referencia sin cambiar la fase activa.

El 16 de diciembre, Astra 6.3 contrastó la evaluación del proyecto con la implementación. El [roadmap](phase-0/roadmap.md) enlaza 15 [tickets por fase](phase-0/tickets.md) con criterios de aceptación y dependencias.

El usuario aprobó la enmienda a ADR-012 y autorizó ejecutar los tickets pendientes hasta la fase 6. Se comprobó el selector Staff pitch, la continuidad temporal y la preferencia guardada. El [registro de validación](phase-2-6-validation.md) recoge la evidencia y los criterios pendientes.

- **2026-12-17 · Grabado B2 aislado y correcciones responsive**
  - Enmienda ADR-011 aprobada en `docs/decisions.md` §6. B2 implementado solo en `src/engraving/` con glifos Bravura/SMuFL, proyección temporal compartida, políticas `full`/`compact`/`minimal` y reproducción ligada a `PlaybackClock`; no se integró en producción.
  - `tests/engraving-b2.test.ts` pasa 26 pruebas (7506 aserciones) tras aplicar las correcciones de revisión externa: encabezado fijo, despeje de encabezado/alteraciones, indicador de octava de guitarra, acordes al inicio del compás, límites de técnicas/tresillos, medición de texto por Canvas, staff-space adaptativo con ayudas requeridas y plan de altura experimental aislado (`stage-layout.ts`). Detalle en `docs/engraving-b2-review/review-corrections.md` y capturas en `07-revised-b2/`.
  - Evidencia de evaluación B2, colisiones, error ruidoso y producción en `docs/engraving-evidence/measurements.json`. `tests/visual/techniques.html` pasa 31 comparaciones.
  - Producción corrige deformación no uniforme y composición vertical (`RhythmNotationView`), apila Mock Loop por debajo de 814 px (`StyleguideView`) y conserva el reparto 120/240; medido en 1440/1152/844/667/390/553 con 0 anotaciones recortadas.
  - Verificación global con `bun run check` (0 errores/avisos), `bun test` (320 pruebas) y `bun run build`; evaluación real en Chromium de los cuatro fixtures a 120/240 px, ayudas conservadas, guitarra/concierto y quintillo rechazado. Pendiente la integración experimental en el Mock Loop real, la aprobación visual explícita de B2 y la validación física/acústica de Fase 6.
