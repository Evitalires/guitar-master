# Archivo Histórico de Progreso (`docs/archive/progress-history.md`)

- **2026-12-23 · PL-PLAYLIST · Fase 0 (Investigación y planificación)**
  - Cambios · Registrada la iniciativa **Practice Lab — Unified Playlist System** (`PL-PLAYLIST`, sub-hitos `PL-P0`–`PL-P8`) en [roadmap.md](../phase-0/roadmap.md#iniciativa--practice-lab--unified-playlist-system-pl-playlist) y referenciada en [current.md](../current.md), sin renumerar fases 0–8 ni tocar código de producción. Documentados el mapeo de **Chromatic Ink — Refined** sobre tokens existentes de `theme.css`, la auditoría de `Routine`/`Queue`/`Electives`, riesgos de continuidad (`removeQueueItem`/`moveQueueItem`/`completePass`/`advanceQueue`), cobertura actual y cambios locales previos de Settings preservados.

Historial completo de fases y sesiones anteriores movido desde [docs/progress.md](../progress.md) para mantener acotado el contexto activo.

---

## Sesión 2026-12-18

- **2026-12-18 · Auditoría y primeras mejoras del harness**
  - [Informe y protocolo GM02](harness-v3-audit.md) y [registro aprobado](../harness-roadmap.md).
  - H-010 · [Dictamen independiente APPROVED](../harness-roadmap.md#h-010--telemetría-automática-de-peticiones) de `bf6559d` respecto a `57405a7` solo para el adaptador manual de lectura GM01 P01–P04. Pasaron 7 pruebas con 39 aserciones. H-010 sigue abierto para otras fuentes y recogida automática, sin autorización para ampliar ni activar.
  - H-009 y H-011 cerrados tras revisión estándar. Corregidos IDs en títulos, recuento por intento y anexado JSONL. Pasaron 15 pruebas de harness (136 aserciones) y 7 de GM01 (39). H-008, H-014 y H-015 siguen en progreso.
  - H-012 cerrado tras revisión estándar. Doctor correcto y 6 pruebas de harness con 53 aserciones. Registro real pendiente en H-013.
  - H-007 · [Inventario local](../model-routing.md#inventario-local-h-007) y 19 pruebas de harness y router con 127 aserciones. Pendientes integración y revisión arquitectónica. Router suspendido y B2 pendiente de aprobación visual.

- **2026-12-18 · H-014 y cobertura H-015**
  - Cambios · Verificación de cierre y lecciones en state.ts, invalidación de recibos en verify.ts y pruebas de integración con repositorios temporales.
  - Verificación · `bun test tests/harness.test.ts tests/task-router.test.ts` — 31 pruebas, 246 aserciones.
  - Visual · No aplica al harness. H-015 sigue abierto para los siguientes incrementos. Router y recogida automática suspendidos.
  - Incidente · L-045
  - [Archivado el 2026-12-23] Se conserva como quinta entrada al añadir el hito del modal de configuración:

- **2026-12-18 · H-010 y H-016, validación de Codex y GM02**
  - Cambios · [H-010](model-routing.md#compatibilidad-de-codex-en-sesiones-de-proyecto) con identidad v2 en 9 de 15 turnos y contraste acumulado en 7. [GM02](archive/gm-bench-02.md) sin ahorro en tres pares. H-009 reconstruyó cinco consultas sin pérdidas. Segunda ronda detenida por falta de entrega SVG. La comprobación manual de archivos distinguió las tres entregas de los tres árboles sin cambios.
  - Pruebas adicionales · `python -B benchmarks/gm02/test_submission.py` — 7 pruebas correctas.
  - Verificación · `bun test tests/harness.test.ts tests/codex-gm01.test.ts` — 27 pruebas, 218 aserciones.
  - Visual · Capturas SVG del control medidas, aprobación humana pendiente. H-010 y H-016 abiertos. Sin importaciones ni activación de recogida o routing.
  - Incidente · L-046, L-047, L-048

## Sesión anterior

- **2026-12-16 · Investigación de grabado musical**
  - Medición en Chrome headless (1440×900 y 553×320) de A/B/C/Astage sobre los cuatro fixtures canónicos: deformación no uniforme de 17,08–39,70 %, cabezas de proporción 1,33 frente a 1,18 de Bravura y anclaje fijo pulso→x.
  - Prototipos aislados en `tests/visual/` con contornos Bravura/SMuFL propios y referencia VexFlow; capturas y `measurements.json` en `docs/engraving-evidence/`. Sin cambios en producción ni en `package.json`; assets de evaluación ignorados en Biome.
  - Informe [engraving-investigation.md](../engraving-investigation.md) con comparativa y recomendación de la estrategia B (contornos Bravura/SMuFL) más propuesta de enmienda a ADR-011 sin aplicar.
  - Verificación global con `bun run check`, 294 pruebas y `bun run build`. Pendiente la aprobación visual y de la enmienda antes de integrar.

- **2026-12-14 · Fase 6 · Aplicación y audio real**
  - Práctica con cinco melodías en **Song**, junto a Scale y Chord, transporte y cola existentes, calibración de ruido, compensación manual de latencia y grabación privada opcional en memoria.
  - Edge comprobó cuatro ventanas y fallos con entrada virtual. La evaluación omite entradas inciertas. [Mediciones y límites](../phase-6.md).
  - Revisión aplicada a la evaluación de acordes, los impulsos de ruido, el cambio automático de velocidad y la máscara de cuenta previa. Verificación global con `bun run check`, 258 pruebas y `bun run build`.
  - Pendientes las pruebas acústicas y de rendimiento en equipo físico y la aprobación visual.
  - Mock Loop comparte barras y pulsos entre pentagrama y TAB. Las pastillas muestran la duración escrita y el retorno A/B se marca por separado. Cinco pruebas cubren compases, anacrusa, ligaduras, silencios y movimiento reducido. Verificación global con 263 pruebas y build. Pendiente revisión visual.
  - TechniquePill comparte el cuerpo y los símbolos entre la guía y Mock Loop. Pasaron 31 comparaciones visuales en tres tamaños, con acierto, fallo, duraciones distintas y seis cuerdas simultáneas. [Regresión visual](../../tests/visual/README.md). Pendiente la comparación auditiva con Songsterr.
  - 2026-12-15 · Guía: restaurado el aspecto aprobado de **Articulation & technique visuals** con extrusión 3D tipo NotePill, estados default/hit/missed/ghost y demostración interactiva en la sección 05.
  - 2026-12-15 · Guía: la insignia de técnica y el conector quedaron dentro de la píldora con letra mayor (14px) y la marca de palm mute pasó de `P.M.` a `M`.
  - Notas de 3D Highway sin brillo: `drawNotePill` perdió el glint superior y las píldoras de técnica usan caras planas sin gradiente. Verificación global con `bun run check`, 275 pruebas y `bun run build`.
  - 2026-12-15 · Guía: los especímenes Full, Power y Dead rake de **ChordSlab & FretboardPlane** comparten la geometría de `Cmaj7` (chevrones anchos, bisel y etiqueta ajustada) y el slab cubre solo las cuerdas del voicing (G5: E-A-D; C: A-e; dead rake: las seis). Down dibuja chevrones hacia arriba y Up hacia abajo; Hit usa escala verde, Missed roja, y Active/Hit anima el flujo direccional de chevrones respetando movimiento reducido.
  - Pendiente la revisión visual de la nueva demo interactiva y del contraste de las caras 3D.

- **2026-12-14 · Fase 5 · Transiciones**
  - Las etiquetas y ayudas cambian durante la reproducción. Los cambios de composición esperan al compás o retorno como aproximación a los límites de frase.
  - Edge comprobó la continuidad de evento, recorrido y vuelta, la pausa y el movimiento reducido. El intervalo mediano de 17,24 ms superó el presupuesto de 16,67 ms. [Evidencia](../phase-5.md).
  - La revisión corrigió los saltos al cambiar velocidad, las etiquetas bloqueadas por una cámara pendiente y los cortes prematuros cerca del retorno. Verificación global con 249 pruebas y build.
  - Pendientes la aprobación visual, la evaluación acústica y la medición física de rendimiento.

- **2026-12-14 · Fase 4 · Player Lab**
  - Guía con cuenta previa, clic, batería sintética, huecos, bucles A/B y respuestas simuladas. El transporte comparte evento, recorrido y vuelta entre pentagrama, TAB y mástil.
  - Tiempo inyectado para 406 selecciones A/B y 120 ataques. [Mediciones y guion manual](../phase-4.md).
  - Corregidos el inicio con audio suspendido, la reanudación fuera de fase y la recuperación durante la cuenta previa. Verificación global con `bun run check`, 241 pruebas y `bun run build`.
  - Pendientes la comprobación acústica, la revisión física, el rendimiento sostenido y la aprobación visual.

- **2026-12-14 · Harness P0–P2**
  - Selector por categoría, preferencias locales y fallos por hilo. Diagnóstico, revisión según riesgo, medición por tarea y [lista de Tiempo](phase-1.md).
  - Sol completó la prueba de lectura solo GPT. OpenCode rechazó el envío por límite gratuito. El selector propuso Luna sin ejecutar el relevo. Gemini excluido en este equipo.
  - Revisión independiente de Astra y nueve pruebas nuevas. Diagnóstico correcto, 120 archivos sin errores ni avisos, 184 pruebas en 26 archivos, 4771 aserciones y build correcto. Salida resumida de 17 531 a 246 bytes. Consumo real por proveedor pendiente de telemetría.

## Primer incremento de Tiempo

- **2026-12-14 · Fase 1 · Primer incremento de tiempo**
  - El reloj conserva su posición al cambiar velocidad. El chart expone pulsos principales de 3/4 y 6/8 y conserva los ataques al reagrupar.
  - Pruebas de caja negra con tiempo simulado, sin DOM ni audio real. Verificadas las cinco canciones, 116 archivos sin errores ni avisos, 175 pruebas en 25 archivos, 4719 aserciones y build correcto.
  - Pendientes la medición visual de continuidad y la aprobación de Mock Loop. La integración en App sigue programada para Fase 6.

## Optimización del entorno de agentes

- **2026-12-14 · Optimización del entorno de agentes**
  - Selección por riesgo y disponibilidad, consultas por sección, lecciones etiquetadas, historial archivado y datos de práctica separados del styleguide.
  - Verificados 115 archivos sin errores ni avisos, 170 pruebas en 24 archivos y 4706 aserciones. Build correcto. Stop reutilizó el resultado sin cambios.
  - Casos de selección simulados. Pendientes de medición el coste real, las cuotas y la activación de hooks por proveedor.

## Consolidación documental

- **2026-12-14 · [Fase 0](phase-0/README.md) · Consolidación documental**
  - Visión, pedagogía AUG, auditoría, contratos propuestos, benchmark y plan enlazados desde AGENTS y SDD. Sin cambios en el runtime.
  - Corregida la expectativa de altura diatónica en tests/highway-songs.test.ts. Verificados bun run check (110 archivos, sin errores ni avisos), bun test (167/167 en 23 archivos, 4681 aserciones) y bun run build (229 módulos).
  - El caso 844 × 390 sigue pendiente de corrección en la aplicación. Mock Loop conserva su aprobación visual pendiente.
  - Siguiente paso en el nuevo ciclo de trabajo — distinguir pulso y duración en 3/4 y 6/8 con tiempo simulado.

## Fases 1–5 Completadas (Historial Detallado)

- **Gobernanza y Especificación Base:**
  - `AGENTS.md`, `docs/permissions.md`, `docs/sdd.md`, `docs/decisions.md`, `docs/examples.md`, `docs/test.md`, `docs/lessons.md` y `docs/progress.md` creados y alineados.
- **Fase 1 (Scaffolding & CI/CD Foundation) — Completada en verde.**
- **Fase 2 (Motor Musical Puro & Repetición Espaciada) — Completada en verde.**
- **Fase 3 (Audio en Tiempo Real & DSP Worker) — Completada en verde.**
- **Fase 4 (Renderizado Canvas 2D 60fps & Persistencia IndexedDB) — Completada en verde:**
  - `src/renderer/highway-canvas.ts`: Highway 60fps con perspectiva, píldoras ROY G BIV, bloques de acordes, arcos parabólicos + bola guía, feedback flotante y *hit-testing*.
  - `src/renderer/timeline-roll.ts`: Minimap interactivo *scrubbable* con historial de pasadas.
  - `src/storage/db.ts`: `IndexedDB` (`idb`) con fallback a `localStorage` y export/import `.json`.
  - Verificado tras la última edición: `bunx tsc --noEmit` (0 errores), `bunx svelte-check` (0 errores, 0 advertencias), `bunx biome check .` (26 archivos, 0 errores), `bun test` (29/29 tests aprobados) y `bun run build` (`dist/` generado en 355 ms).

- **Fase 5 — Sistema de diseño global y tokens compartidos (ADR-009) — Completado en verde:**
  - `src/ui/styles/theme.css`: custom properties `:root` (superficies, acentos, texto y familias) y carga de **Space Grotesk** (headlines), **Geist** (body) y **JetBrains Mono** (labels/telemetría), importado desde `src/main.ts`.
  - `src/renderer/palette.ts`: objeto `PALETTE` inmutable y estrictamente tipado como espejo de los tokens para Canvas 2D; `highway-canvas.ts` y `timeline-roll.ts` consumen las constantes en el loop de 60fps sin leer estilos del DOM.
  - `tests/palette.test.ts`: salvaguarda que mantiene sincronizados `theme.css` y `PALETTE`.
  - Verificado: `bunx tsc --noEmit` (0 errores), `bunx svelte-check` (0 errores, 0 advertencias), `bunx biome check .` (33 archivos, 0 errores), `bun test` (40/40 tests) y `bun run build` (`dist/` generado en 560 ms).

- **Fase 5 — Componentes UI base con Svelte 5 Runes — Completado en verde:**
  - `src/ui/components/Button.svelte`: variantes `primary` (relleno ámbar con texto `--bg-canvas`), `secondary`, `inverted` y `outlined`, con estados hover/active/focus-visible/disabled.
  - `src/ui/components/SearchInput.svelte`: superficie oscura, icono SVG de lupa y placeholder/texto en **JetBrains Mono**, con `value` bindable.
  - `src/ui/components/MetricBar.svelte`: barra de progreso con `tone` `primary`/`secondary`/`tertiary`, valores accesibles (`role="progressbar"`) y `clampPercent` puro en `metric-bar.ts`.
  - `src/ui/components/IconBadge.svelte`: badge cuadrado de acción para `primary`/`secondary`/`tertiary`/`danger` con estado activo, disabled y foco visible.
  - `src/ui/components/FloatingDock.svelte`: dock redondeado flotante con ítem activo cuadrado en ámbar (`--color-primary`) y `aria-current`.
  - `src/ui/StyleguideView.svelte`: página independiente que inspecciona todos los estados, accesible en `/uistyleguide` con enlace de retorno a la práctica; ya no se muestra como overlay modal.
  - `src/ui/routing.ts` + `src/main.ts`: montan el styleguide cuando el pathname es `/uistyleguide` (con o sin barra final) y la app en el resto, sin añadir un router.
  - Se corrigió el bloqueo de scroll de `/uistyleguide`: el CSS global del App (`html/body { overflow:hidden }`) ahora se acota con `:has(.practice-app)`, así la app sigue anclada al viewport y la página del styleguide desplaza su contenido normalmente.
  - Pruebas: `tests/metric-bar.test.ts` cubre el contrato de `clampPercent`; `tests/ui-components.test.ts` verifica que los componentes usan tokens (sin hex crudos), que existen todas las variantes/tonos y que el ítem activo del dock usa ámbar; `tests/routing.test.ts` valida la ruta `/uistyleguide`.
  - Verificado: `bunx tsc --noEmit` (0 errores), `bunx svelte-check` (0 errores, 0 advertencias), `bunx biome check .` (44 archivos, 0 errores), `bun test` (49/49 tests en 11 archivos) y `bun run build` (`dist/` generado en 565 ms).

- **Fase 5 — Componentes UI de dominio y styleguide interactivo (detalle completo):**
  - `src/ui/components/TopNav.svelte`: cabecera fija con marca, 8 pestañas (Lessons…Concerts), píldora activa ámbar con texto `--bg-canvas`, racha `6d`, Tuner y Profile; pestañas desplazables en móvil.
  - `src/ui/components/PageHeader.svelte` + `FilterPillGroup.svelte`: encabezado con kicker/título/subtítulo, `SearchInput` opcional, bloque de KPIs y snippet de acciones; filtros con etiqueta mono (`ROOT`, `TYPE`, `QUALITY`, `STRING SET`) y opción activa ámbar.
  - `src/ui/components/IntervalLegend.svelte` + `StatusBadge.svelte`: leyendas de intervalos y de strum (down/up/mute/ghost), más píldoras de estado `COMPLETED`, `IN PROGRESS`, `PENDING`, `STAGE`, `Pos`, `LEVEL` y `ACTIVE`.
  - `src/ui/components/FretboardDiagram.svelte` (SVG puro) + `fretboard.ts`: 6 cuerdas, ventana de trastes con offset (`Fret 5`, `Fret 12`), números de traste opcionales, marcadores `O`/`X` y puntos coloreados por intervalo (`root`, `third-fifth`, `seventh-extension`, `neutral`). Todos los textos visibles (cuerdas, trastes, posición, marcadores) son props.
  - `src/ui/components/StrumPatternGrid.svelte`: rejilla de tiempos configurable con acentos `>`, flechas down/up, mute, ghost y glifos de fingerstyle (`P`, `i`, `m`).
  - `src/ui/components/LibraryItemCard.svelte` + `CurriculumCard.svelte`: tarjetas con diagrama/rejilla o `MetricBar`, badges y acciones `Practice` + `Listen` / `Review` / `Start` / `Explore`. Las etiquetas de estado, títulos, descripciones y acciones de `CurriculumCard` llegan siempre por props.
  - `src/ui/components/TransportBar.svelte`: play ámbar con `IconBadge`, slider de tempo, barras de nivel y toggles loop/metrónomo/micrófono.
  - `src/ui/components/types.ts` + `src/ui/styleguide-data.ts`: contratos compartidos y datos mock centralizados; las dos versiones de Concerts (`Concerts` / `Conciertos`) demuestran que el copy es sustituible sin tocar plantillas. `filterConcertStages` es una función pura probada.
  - `src/ui/StyleguideView.svelte`: 7 secciones interactivas con datos mock, toggle EN/ES de Concerts, filtros funcionales, transporte reproducible y primitivas base. Accesible en `/uistyleguide` o con `?ui=preview` en cualquier ruta.
  - `src/ui/routing.ts` + `src/main.ts`: `isStyleguidePath(pathname, search)` acepta la ruta canónica y el flag `?ui=preview`.
  - `src/ui/styles/theme.css` + `src/renderer/palette.ts`: nuevo token `--color-neutral` (`#374151`) y espejo `colorNeutral` en `PALETTE`, verificado por `tests/palette.test.ts` (ahora 11 tokens).
  - Pruebas: `tests/fretboard.test.ts` cubre geometría y clamping; `tests/styleguide-data.test.ts` valida ventanas de trastes, beats, estados, copy EN/ES y filtro de etapas; `tests/ui-components.test.ts` amplía la comprobación de tokens, estados, tonos y textos dirigidos por props.
  - Verificación visual en Chromium headless a 1440 px: 9 secciones, `scrollWidth = clientWidth` (sin overflow horizontal), Concerts en español y filtro `En Progreso` comprobados.
  - `FretboardDiagram` incorpora una vista hover de diagrama completo: sube `4px`, cambia el fondo al token `--bg-elevated`, dibuja un borde dorado de `1.5px` (`--color-primary`) y resalta la barra superior (cejuela/capotraste) con trazo sólido dorado de `5px` y glow. Se desactiva la transición con `prefers-reduced-motion` y solo se activa `:hover` en dispositivos con puntero. La prop `hovered` permite forzar el estado en el styleguide, que ahora lo muestra junto al estado por defecto y dentro de las tarjetas.
  - Verificado: `bunx tsc --noEmit` (0 errores), `bunx svelte-check` (0 errores, 0 advertencias), `bunx biome check .` (59 archivos, 0 errores), `bun test` (67/67 tests en 13 archivos, 752 aserciones) y `bun run build` (163 módulos, 57.01 kB CSS). Hover comprobado por CDP en diagrama suelto y dentro de `LibraryItemCard`; el borde y la barra superior usan `rgb(245, 158, 11)`.

- **Fase 5 — Prototipo de highway 3D y especímenes en el styleguide (detalle completo):**
  - `src/renderer/palette.ts` + `src/ui/styles/theme.css`: 22 tokens semánticos nuevos para el highway 3D (superficie/borde, cuerdas wound/plain, alambre y marcador de traste, relleno/chevron/bisel/texto del bloque de acorde y `top`/`extrusion`/`text` para `R`/`3`/`5`/`7`). `tests/palette.test.ts` verifica el espejo CSS ↔ TS (33 tokens en total). Cero hex crudos fuera de esos dos archivos.
  - `src/renderer/highway-projection.ts`: matemática pura sin Canvas/DOM. Dos ejes independientes: `x` = posición horizontal infinita (wrap en `[-travelSpan/2, travelSpan/2)`, `HIGHWAY_TRAVEL_SPAN = 2.4`) y `z` = profundidad de la cuerda (0 cercana .. 1 lejana). Expone `depthProgress`, `depthScale`, `projectWorldPoint`, `projectFretboardRow`, `projectTravelPoint`, `projectTravelRange` (parte un bloque que cruza la costura), `sortFarToNear`, `stringDepth` y `stringOffset`. Un `scroll` positivo mueve todo hacia la **izquierda** (bucle infinito derecha → izquierda); la profundidad nunca se usa como eje de avance. `HIGHWAY_FRET_COUNT = 9` y `fretWireTravel` fijan los alambres exactamente sobre los límites de celda.
  - `src/renderer/highway-primitives.ts`: `drawFretboardPlane` (plano trapezoidal, alambres de traste, 6 cuerdas con textura wound), `drawChordSlab` (bloque traslúcido con bandas chevron en V downwards, bisel inferior y etiqueta centrada) y `drawNotePill` (cápsula extruida con sombra, labio 3D y etiqueta de intervalo). `drawHighwayScene` ensambla especímenes y el loop mock.
  - `src/renderer/highway-mock.ts`: generador determinista de 4 acordes y 16 notas `R`/`3`/`5`/`7` en 4 cuerdas; `scrollHighwayScene` desplaza el eje `x` con wrap continuo.
  - `src/ui/components/HighwayCanvas.svelte`: canvas con DPR, `ResizeObserver`, `prefers-reduced-motion` y reloj `requestAnimationFrame`; el offset de scroll se reduce módulo `HIGHWAY_TRAVEL_SPAN`.
  - `src/ui/StyleguideView.svelte` sección 09: especímenes aislados (`R`/`3`/`5`, `ChordSlab`, `FretboardPlane`) y sandbox a todo el ancho (~1116×300, ≈3.7:1) con panel temporal de Svelte 5 `$state` (Camera Pitch, Vanishing Point Y, Pill Extrusion, Scroll Speed y Play/Pause Mock Loop). El copy indica explícitamente el scroll infinito derecha → izquierda y que las notas van centradas en su celda de traste.
  - Valores ajustados visualmente por el usuario y fijados como **defaults compartidos** en `HIGHWAY_PROJECTION_DEFAULTS`, `HighwayCanvas`, `highway-primitives` y el panel del styleguide: pitch `0.18`, horizonte `0.17` (17%), extrusión `7px` y velocidad `0.25/s`. Las tres píldoras specimens ya no fuerzan `extrusion={14}`: heredan el default. `tests/highway-projection.test.ts` bloquea pitch/horizonte para evitar deriva entre representaciones.
  - **Correcciones tras inspección visual en Chromium headless:** el avance original era en profundidad (eje `z`) hacia el horizonte y se pivotó al eje `x`; `depthProgress` usaba curva > 1 y apiñaba las cuerdas cercanas (ahora curva < 1); los chevrons apuntaban hacia arriba (ahora V hacia abajo); la etiqueta del acorde estaba descentrada y con trazo grueso (ahora centrada, blanca y sutil); el sandbox se ensanchó para acercarse a la proporción de la referencia. Regla preventiva registrada en `docs/lessons.md`.
  - Refinamientos visuales posteriores (todos los modos del prototipo): las píldoras se centran verticalmente sobre la cuerda que representan (`topY = y - extrusion/2 - height/2`); el plano usa **overscan** (`nearHalfWidth 0.62`, `farHalfWidth 0.56`) para llegar de borde a borde del canvas sin dejar huecos, conservando la convergencia del punto de fuga; las cuerdas usan material nylon (gradiente con núcleo claro, specular y sombra suave) y las wound conservan el patrón de enrollado. Las letras de cuerda (`e B G D A E`) se dibujaban dentro del canvas; a petición del usuario se movieron a un **gutter DOM fuera del contenedor** (`HighwayCanvas.svelte`, `showStringNames` / `stringNames`), con posiciones derivadas de la misma proyección pura para que cada letra quede exactamente a la altura de su cuerda. `drawFretboardPlane` ya no pinta texto.
  - Últimos ajustes solicitados: el avance se invirtió a **derecha → izquierda** y el mock se rehízo «por cuerda» con el patrón `[fret] [space] [note] [small space] [fret]` (nota al 72 % de su celda). El bucle completo quedó como `[secuencia de notas][espacio pequeño][acorde][espacio]`: 4 celdas de notas + 1 de espacio + 3 de acorde + 1 de espacio = 9 celdas. Los alambres de traste reciben el mismo `scroll` que notas y acordes (`drawFretWires(..., scroll)`, pasos de la textura wound incluidos), se redibujan sobre los bloques y enmarcan las píldoras aisladas con sus dos alambres de celda.
  - Ajuste final: `drawChordSlab` interpretaba `travel` como **inicio** mientras el mock lo pasaba como **centro**, así que el bloque empezaba media longitud después del alambre; ahora resta `length/2` y el bloque arranca exactamente en la línea divisoria (alambre) y termina tres celdas después. En el modo `pill` se oculta la rejilla de fondo (`showFretWires: false`) y se usa una celda ancha (`travelSpan/4`), de modo que cada píldora queda enmarcada por **dos** alambres sin líneas que se solapen: `[fret] [space] [note] [small space] [fret]`.
  - Ajuste de acorde: tanto en el espécimen `ChordSlab` como en el mock loop el bloque ocupa **una sola celda** (`[fret line][chord][fret line]`; 4 notas + 1 espacio + 1 acorde + 3 espacios = 9 celdas). El nombre del acorde ya no se dibuja dentro del bloque: `drawCenteredChordLabel` lo ancla al centro del canvas con altura de **3/5 del fretboard** y padding del **10 %** en x e y (`chordLabelBox`, probado), de modo que permanece quieto mientras el bloque viaja de derecha a izquierda.
  - Verificado: `bun test` 90/90 en 15 archivos (1.208 aserciones), `bunx tsc --noEmit` (0 errores), `bunx svelte-check` (0 errores/0 advertencias), `bunx biome check .` (65 archivos, 0 errores), `bun run build` OK. Revisado en capturas headless a 1440 px.

---

## Fase 5 (`src/App.svelte`) — Iteraciones Anteriores de Implementación

- `src/App.svelte`: panel responsive de práctica con cola editable, catálogo de electivas, selector de ejercicios, controles de Canvas/timeline, reproducción y velocidad, click/metrónomo, modo de espera, síntesis de referencia, entrada por micrófono, evaluación, SRS y persistencia local con import/export JSON.
- Borrador de disposición visual: tarjetas y secciones reordenables con arrastrar/soltar o teclado, opción × para ocultar, restauración y explicación al pasar el cursor sobre i. El borrador se guarda localmente y se puede restablecer.
- Se combinó el tablero con el diseño de referencia: controles y cola más compactos, selector rápido antes de la cola, carril de práctica a todo el ancho y controles de reproducción/micrófono agrupados debajo. Se añadió una acción para generar cuatro ejercicios aleatorios.
- Se rehízo el tablero con el nuevo diseño de referencia: barra de estado, selector de ejercicio y cola, carril amplio y controles inferiores; el diseño prioriza móvil en horizontal y se adapta a orientación vertical. Cola ampliada, electivas, acciones extra de reproducción, importación/exportación, tema y organización quedan dentro de Rutina o Ajustes.
- Ajustes abre un diálogo modal centrado. Los controles tienen descripciones emergentes; la cola se muestra como fichas y el dock incluye anterior/siguiente/detener, velocidades rápidas y marcadores A/B conectados al bucle de reproducción.
- Se corrigió la cuadrícula responsive explícita de 12 columnas: el selector y Rutina comparten la fila en escritorio, el carril y el dock usan el ancho disponible y Rutina pasa a panel flotante en tablet/móvil. El ancho máximo y la escala de controles crecen en pantallas 4K.
- Se quitó la barra inferior «Next · End of routine» y se cambiaron los glifos inconsistentes del encabezado, selector y dock por iconos SVG de trazo uniforme.
- Se separó la ficha del ejercicio actual de una franja horizontal “Up next” con los cinco siguientes. La cola ahora inicia vacía; el primer ejercicio añadido pasa a Now y cada nuevo elemento queda en Queue y Up Next.
- La barra del selector, el ejercicio actual y la cola “Up next” ahora ocupan todo el ancho de la ventana.
- Se quitaron los nombres de cuerda duplicados: ahora se dibujan una sola vez, alineados con el canvas. También se quitó el nombre duplicado del encabezado superior. El diálogo Routine usa un único contenedor desplazable. Se quitó el icono junto a Scale/Chord y se redondearon sus botones. Routine aparece a la izquierda de Now y Up Next; abre el gestor de cola en un diálogo modal y Up Next usa la misma cola reactiva que el modal. Cierra con × o Escape. Restart, Skip, Hear it y Wait mode aparecen alineados en una sola fila; × queda al extremo derecho, después de Browse; su hover en rojo no gira y respeta movimiento reducido.
- Se eliminó la función antigua para ordenar u ocultar secciones, incluidos sus controles, eventos de arrastrar/teclado y persistencia local. El selector prepara una escala o acorde y el botón + la agrega como ejercicio nuevo sin cambiar el elemento activo. Now muestra Scale o Chord, y Routine queda solo con texto.
- La cola por defecto inicia vacía y las instalaciones anteriores migran desde la cola de ejercicios de ejemplo. Añadir con +, Random o Browse conserva el ejercicio actual y actualiza la cola; las pruebas cubren el estado vacío y la secuencia Now/Up Next.
- El tablero queda anclada a la altura visible de la ventana; el carril de práctica toma el espacio disponible y el canvas ajusta su alto al contenedor. Se quitó el desbordamiento horizontal del selector y se añadió padding a la barra de selector y Routine. Revisado en navegador a 1280×720: todos los controles visibles y sin scroll de página.
- Se unificaron Routine, Now y Up Next bajo `PracticeSessionState`; picker, electivas, hidratación, selección y borrado actualizan el mismo estado. Se añadió `tests/practice-session.test.ts` sin modificar los tests existentes. Verificado: 39/39 tests, TypeScript, Svelte, Biome y build aprobados; la vista activa se contrastó en navegador.
- Se eliminaron los prefijos `Q:0x` de las fichas en Up Next; los nombres y la selección del ejercicio siguen igual.
- Se corrigió la carga de rutinas antiguas: la migración de una sola vez reconoce también la lista de ocho ejercicios que aparecía en Routine, y una adición hecha mientras carga el estado ya no se sobrescribe. La vista modal, Now y Up Next siguen derivadas de la misma cola.
- Verificación de esta corrección: `bun test` (35/35), `bunx tsc --noEmit`, `bunx svelte-check` (0 errores/advertencias), `bunx biome check` en los archivos modificados y `bun run build` aprobados. La validación interactiva en navegador sigue pendiente.
- Verificado tras esta corrección: `bunx tsc --noEmit`, `bunx svelte-check` (0 errores/advertencias), `bunx biome check src/App.svelte src/storage/db.ts` y `bun run build` aprobados; no se ejecutaron pruebas unitarias.
- Se quitó la sección de bienvenida “Find your flow” del tablero y del catálogo de elementos reordenables.
- Integración con `src/engine/`, `src/audio/`, `src/renderer/` y `src/storage/`; accesibilidad de teclado y preferencias de tema incluidas.
- Verificado tras esta edición: `bunx tsc --noEmit`, `bunx svelte-check` (0 errores/advertencias), `bunx biome check src/App.svelte` y `bun run build` aprobados.
- Verificación de la cola: `bun test` (33/33), `bunx tsc --noEmit`, `bunx svelte-check` (0 errores/advertencias), `bunx biome check` sobre los archivos modificados y `bun run build` aprobados. La prueba interactiva en navegador sigue pendiente.

## Fase 2 — Fundamentos de Mock Loop

- La guía sincroniza los ataques por evento y vuelta, actualiza sus grados y conserva las ayudas al cambiar de vista. Staff añade Fingering para mostrar la cuerda y el traste escritos.
- El pentagrama anticipa el retorno del bucle. En movimiento reducido, el pentagrama y TAB avanzan juntos al ataque. La composición apilada mantiene accesible el transporte.
- En Edge se midieron 120 ataques en dos vueltas y 120 combinaciones de tamaño, canción y vista. [Resultados](../phase-2.md) y [diagnóstico anterior](../mock-loop-audit.md).
- La revisión independiente detectó dos límites de precisión. Las regresiones cubren un ataque único al acabar la cuenta previa y al retornar en una vuelta posterior. Verificación global con un run check, 216 pruebas y un run build.
- Fase abierta. Pendientes el rendimiento sostenido y la aprobación visual en dispositivo físico.

## Fase 3 — Escritura y técnica

- **2026-12-14 · Fase 3 · Escritura y técnica**
  - El usuario autorizó avanzar después de revisar las mejoras de Mock Loop.
  - Normalización de cuerdas, grafías y digitación. Proyección exacta de grupos, silencios, tresillos y ligaduras. Dos muestras SVG monofónicas en la guía. [Evidencia](../phase-3.md).
  - Revisión independiente aplicada a la validación de cuerda, la grafía de ligaduras, los becuadros y la separación de barras. Verificación con `bun run check`, 231 pruebas y `bun run build`.
  - Pendientes la aprobación visual de los glifos, la prueba física en paisaje y la medición sostenida de Mock Loop.
  - El usuario autorizó el avance a Player Lab. Punto de partida en el commit `385680b`.

## Archivo 2026-12-25

- **2026-12-20 · Harness, ejecución, calidad y catálogo**
  - Cambios · [Contrato por intento](../model-routing.md#contrato-de-ejecución-por-intento), calidad declarada por tarea y pruebas Python integradas en Bun. [GM02](gm-bench-02.md) incorpora herramientas de planificación, evaluación y comparación. Piloto detenido. [Catálogo y política](../model-routing.md#identidad-y-política) separados sin cambiar preferencias. [Simulación Astra](../model-routing.md#simulación-de-esfuerzo-astra) sin despacho. [Lanzador Node](../model-routing.md#portabilidad-del-harness) opcional para estado, contexto y verificación.
  - Verificación · `bun test tests/harness.test.ts` — 23 pruebas, 212 aserciones. `bun run verify` pasó 364 pruebas sin editar progreso, estado ni lecciones.

