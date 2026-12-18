# Estado y Progreso del Proyecto (`docs/progress.md`)

Seguimiento acotado de las **últimas sesiones activas** y bloqueos de **Guitar Master**.
Para historial de Fases 1–5 anteriores, ver [docs/archive/progress-history.md](archive/progress-history.md).

---

Consulta el [estado actual](current.md) y el [historial de Styleguide y sesión](archive/styleguide-history.md). Conserva hasta cinco entradas recientes y archiva las anteriores sin perder pendientes.

## Últimas Sesiones Completadas

- **2026-12-18 · GM-Bench-01 (solo ramas de benchmark)**
  - Preparación pública aislada, tres defectos reproducidos, evaluador privado fuera de Git; router suspendido y B2 sin integración.
  - Verificación de 24 blobs contra d543554; Node: 26/26 regresiones B2 mediante adaptador, 1/6 casos públicos y 2/8 privados en baseline; referencia descartable 6/6, 8/8 y 26/26.
  - Bun no disponible; preflight nativo obligatorio antes de participantes. Sin asignación de modelos ni ejecución. Ver `benchmarks/gm01/validation.md`.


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

- **2026-12-14 · Fase 4 · Player Lab**
  - Guía con cuenta previa, clic, batería sintética, huecos, bucles A/B y respuestas simuladas. El transporte comparte evento, recorrido y vuelta entre pentagrama, TAB y mástil.
  - Tiempo inyectado para 406 selecciones A/B y 120 ataques. [Mediciones y guion manual](phase-4.md).
  - Corregidos el inicio con audio suspendido, la reanudación fuera de fase y la recuperación durante la cuenta previa. Verificación global con `bun run check`, 241 pruebas y `bun run build`.
  - Pendientes la comprobación acústica, la revisión física, el rendimiento sostenido y la aprobación visual.


