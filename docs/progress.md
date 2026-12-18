# Estado y Progreso del Proyecto (`docs/progress.md`)

Seguimiento acotado de las **últimas sesiones activas** y bloqueos de **Guitar Master**.
Para historial de Fases 1–5 anteriores, ver [docs/archive/progress-history.md](archive/progress-history.md).

---

Consulta el [estado actual](current.md) y el [historial de Styleguide y sesión](archive/styleguide-history.md). Conserva hasta cinco entradas recientes y archiva las anteriores sin perder pendientes.

## Últimas Sesiones Completadas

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

- **2026-12-16 · Investigación de grabado musical**
  - Medición en Chrome headless (1440×900 y 553×320) de A/B/C/Astage sobre los cuatro fixtures canónicos: deformación no uniforme de 17,08–39,70 %, cabezas de proporción 1,33 frente a 1,18 de Bravura y anclaje fijo pulso→x.
  - Prototipos aislados en `tests/visual/` con contornos Bravura/SMuFL propios y referencia VexFlow; capturas y `measurements.json` en `docs/engraving-evidence/`. Sin cambios en producción ni en `package.json`; assets de evaluación ignorados en Biome.
  - Informe [engraving-investigation.md](engraving-investigation.md) con comparativa y recomendación de la estrategia B (contornos Bravura/SMuFL) más propuesta de enmienda a ADR-011 sin aplicar.
  - Verificación global con `bun run check`, 294 pruebas y `bun run build`. Pendiente la aprobación visual y de la enmienda antes de integrar.

- **2026-12-14 · Fase 6 · Aplicación y audio real**
  - Práctica con cinco melodías en **Song**, junto a Scale y Chord, transporte y cola existentes, calibración de ruido, compensación manual de latencia y grabación privada opcional en memoria.
  - Edge comprobó cuatro ventanas y fallos con entrada virtual. La evaluación omite entradas inciertas. [Mediciones y límites](phase-6.md).
  - Revisión aplicada a la evaluación de acordes, los impulsos de ruido, el cambio automático de velocidad y la máscara de cuenta previa. Verificación global con `bun run check`, 258 pruebas y `bun run build`.
  - Pendientes las pruebas acústicas y de rendimiento en equipo físico y la aprobación visual.
  - Mock Loop comparte barras y pulsos entre pentagrama y TAB. Las pastillas muestran la duración escrita y el retorno A/B se marca por separado. Cinco pruebas cubren compases, anacrusa, ligaduras, silencios y movimiento reducido. Verificación global con 263 pruebas y build. Pendiente revisión visual.
  - TechniquePill comparte el cuerpo y los símbolos entre la guía y Mock Loop. Pasaron 31 comparaciones visuales en tres tamaños, con acierto, fallo, duraciones distintas y seis cuerdas simultáneas. [Regresión visual](../tests/visual/README.md). Pendiente la comparación auditiva con Songsterr.
  - 2026-12-15 · Guía: restaurado el aspecto aprobado de **Articulation & technique visuals** con extrusión 3D tipo NotePill, estados default/hit/missed/ghost y demostración interactiva en la sección 05.
  - 2026-12-15 · Guía: la insignia de técnica y el conector quedaron dentro de la píldora con letra mayor (14px) y la marca de palm mute pasó de `P.M.` a `M`.
  - Notas de 3D Highway sin brillo: `drawNotePill` perdió el glint superior y las píldoras de técnica usan caras planas sin gradiente. Verificación global con `bun run check`, 275 pruebas y `bun run build`.
  - 2026-12-15 · Guía: los especímenes Full, Power y Dead rake de **ChordSlab & FretboardPlane** comparten la geometría de `Cmaj7` (chevrones anchos, bisel y etiqueta ajustada) y el slab cubre solo las cuerdas del voicing (G5: E-A-D; C: A-e; dead rake: las seis). Down dibuja chevrones hacia arriba y Up hacia abajo; Hit usa escala verde, Missed roja, y Active/Hit anima el flujo direccional de chevrones respetando movimiento reducido.
  - Pendiente la revisión visual de la nueva demo interactiva y del contraste de las caras 3D.

- **2026-12-14 · Fase 5 · Transiciones**
  - Las etiquetas y ayudas cambian durante la reproducción. Los cambios de composición esperan al compás o retorno como aproximación a los límites de frase.
  - Edge comprobó la continuidad de evento, recorrido y vuelta, la pausa y el movimiento reducido. El intervalo mediano de 17,24 ms superó el presupuesto de 16,67 ms. [Evidencia](phase-5.md).
  - La revisión corrigió los saltos al cambiar velocidad, las etiquetas bloqueadas por una cámara pendiente y los cortes prematuros cerca del retorno. Verificación global con 249 pruebas y build.
  - Pendientes la aprobación visual, la evaluación acústica y la medición física de rendimiento.
