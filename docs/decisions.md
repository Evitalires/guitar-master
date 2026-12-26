# Decisiones de Arquitectura y Producto (`docs/decisions.md`)

Resumen consolidado del stack tecnológico elegido, las alternativas descartadas y las restricciones técnicas innegociables para **Guitar Master** (`ADR-001` a `ADR-014`).

## Índice de consulta

Usa `bun .agents/context.ts adr` para listar secciones y agrega un identificador para leerlo. Consulta §3 y amplía según dependencias. Para cambios transversales revisa el documento completo.

- §1–2: stack y alternativas. §3: restricciones.
- ADR-009 y ADR-010: tokens y primitivas. ADR-011: glifos.
- ADR-012 y ADR-014: highway. ADR-011, ADR-013 y ADR-014: staff.
- ADR-012 a ADR-014: reproducción compartida.
- ADR-015 (aprobada · P0 cerrado): arquitectura de Unified Session Timeline (`P0`–`P7`).
- ADR-016 (aprobada): seguimiento de iniciativas concurrentes.

---

## 1. Stack Tecnológico Elegido

| Capa | Elección | ADR |
| :--- | :--- | :--- |
| **Runtime, Paquetes & Tests** | **Bun** (`bun install`, `bun test`, scripts) | ADR-001 |
| **Bundler & Dev Server** | **Vite** (ejecutado sobre Bun) con `runes: true` | ADR-001 |
| **Lenguaje & Calidad** | **TypeScript estricto** + **Biome** (lint/formato) + `svelte-check` | ADR-001 |
| **Frontend UI** | **Svelte 5** (Runes: `$state`, `$derived`, `$props`, `$effect`) | ADR-002 |
| **Audio & DSP** | `AudioWorklet` + `SharedArrayBuffer` (Ring Buffer) + **Web Worker** en TS puro (MPM monofónico + FFT Chroma polifónico) | ADR-003 |
| **Renderizado Timeline** | **Híbrido:** **Canvas 2D** (60fps) para el highway en movimiento + **SVG/DOM** estático para diagramas CAGED y controles | ADR-004 |
| **Persistencia** | **Local-first** con `IndexedDB` (`idb` con migraciones versionadas) + export/import `.json` | ADR-005 |
| **Sistema de Diseño** | **Tokens duales:** CSS Custom Properties para el DOM + `PALETTE` TS inmutable para Canvas 2D (sin frameworks CSS externos) | ADR-009 |
| **Composición UI** | **Primitive-first:** primitivas reutilizables en `src/ui/components/`, aprobadas en `StyleguideView.svelte` antes de las vistas de feature | ADR-010 |
| **Estrategia de Pruebas** | **TDD ligero** con `bun test` para lógica pura (`src/engine/`); prueba interactiva en navegador para UI/Canvas/Mic | ADR-007 |
| **CI/CD & Hosting** | **GitHub Actions** + **Cloudflare Pages** (`public/_headers` con COOP/COEP) | ADR-008 |

---

## 2. Alternativas Descartadas y Motivos

- **SolidJS:** Descartado para evitar bugs silenciosos de pérdida de reactividad frecuentes en modelos de IA (ej. desestructurar `props` o leer señales fuera de tracking scope sin error de compilación).
- **Preact / React / Vue:** Descartados por el overhead y modelo mental de Virtual DOM frente a compiladores sin VDOM como Svelte 5.
- **Vanilla TS para toda la UI:** Descartado porque escalar pantallas de Practice Queue, User Electives, calibración y accesibilidad genera boilerplate imperativo difícil de mantener.
- **`Bun.build` como bundler principal del frontend:** Descartado frente a Vite por menor madurez con plugins de Svelte 5 Runes, HMR, `?worker` y emisión aislada de `AudioWorklet`.
- **Polling de `AnalyserNode` en el hilo principal (SDD v1.2 original):** Descartado en favor de `AudioWorklet` + Web Worker para evitar jitter de audio y caídas de FPS en el Canvas.
- **SVG puro para el highway a 60fps:** Descartado porque mutar decenas de nodos SVG en cada frame fuerza recálculo de layout/composición en el DOM.
- **Canvas puro para toda la UI:** Descartado para no reimplementar botones, accesibilidad y hit-testing estático que SVG/DOM resuelven nativamente.
- **Rust / WASM en Fase 1:** Descartado inicialmente para evitar fricción de toolchain y permitir que `bun test` valide directamente el código DSP en TS puro. Queda en roadmap futuro (*Nice to Have*) para NMF o redes neuronales ligeras.
- **GitHub Pages:** Descartado porque no permite configurar headers HTTP COOP/COEP necesarios para `SharedArrayBuffer`.
- **Jest / Babel / mocks pesados:** Descartados frente a `bun test` nativo.

---

## 3. Restricciones Técnicas Innegociables

1. **TypeScript estricto obligatorio:** `"strict": true` y `"noUncheckedIndexedAccess": true` en `tsconfig.json`. Prohibido usar `any` injustificado o silenciar errores de índice sin validar.
2. **Svelte 5 Runes estricto:** `compilerOptions: { runes: true }` en `svelte.config.js`. Prohibida cualquier sintaxis legacy de Svelte 4 (`export let`, `$:`).
3. **Aislamiento del loop de 60fps y del hilo de audio:** El loop `requestAnimationFrame` del Canvas y el procesamiento DSP del `AudioWorklet`/Worker **nunca** deben depender de ni disparar reactividad de Svelte en cada frame.
4. **Captura de micrófono sin procesamiento de voz:** `getUserMedia` debe solicitar explícitamente `echoCancellation: false`, `noiseSuppression: false` y `autoGainControl: false` para preservar armónicos de guitarra y minimizar latencia.
5. **Seguridad para `SharedArrayBuffer`:** Tanto Vite en desarrollo como `public/_headers` en producción deben servir `Cross-Origin-Opener-Policy: same-origin` y `Cross-Origin-Embedder-Policy: require-corp` (con fallback a `MessagePort` si `crossOriginIsolated` es `false`).
6. **Validación continua (Check):** Todo cambio debe pasar `bunx tsc --noEmit && bunx svelte-check && bunx biome check .` y `bun test`.
7. **Gobernanza y alcance MVP:** Respetar la jerarquía de `AGENTS.md`, el bloqueo de `docs/test.md` en `docs/permissions.md`, y mantener fuera de Fase 1 los SoundFonts, drum grooves, grabación de audio de autoevaluación y exportadores `.gp`/MIDI/PDF.

---

## 4. ADR-009: Sistema de Diseño Dual (CSS Custom Properties + Canvas Palette)

- **Contexto:** La UI Svelte/DOM necesita tokens globales de color y tipografía, mientras que el loop de 60fps del Canvas 2D no puede consultar `getComputedStyle()` en cada frame sin forzar recálculos de estilo y jitter.
- **Decisión:** Fijar `src/ui/styles/theme.css` (DOM) y `src/renderer/palette.ts` (Canvas 2D) como la **única fuente de tokens visuales**, con dos artefactos sincronizados:
  - `src/ui/styles/theme.css` declara las custom properties en `:root` (`--bg-*`, `--border-subtle`, `--color-*`, `--text-*`, `--font-*`) y carga **Space Grotesk** (headlines), **Geist** (body) y **JetBrains Mono** (labels, BPM, fret/note badges y telemetría). Se importa una sola vez desde `src/main.ts`, sin frameworks CSS externos. `--color-neutral` (`#374151`) cubre grados neutros, ghost notes y marcas apagadas.
  - `src/renderer/palette.ts` exporta `PALETTE` como objeto inmutable estrictamente tipado (`as const satisfies CanvasPalette`, valores `HexColor = \`#${string}\``) con los mismos códigos hex. `highway-canvas.ts` y `timeline-roll.ts` lo importan como constantes de módulo y nunca leen estilos del DOM por frame.
- **Salvaguarda:** `tests/palette.test.ts` compara cada entrada de `PALETTE` con su custom property en `theme.css`; cualquier deriva entre CSS y TS rompe `bun test`.
- **Consecuencias:** Los 11 valores hex se duplican intencionalmente entre CSS y TS. La duplicación es mínima, está verificada automáticamente y evita un puente DOM→Canvas en el camino caliente del render. Biome puede normalizar los hex de CSS a minúsculas; el valor cromático es idéntico y el test compara de forma case-insensitive.
- **Alternativas descartadas:** (1) `getComputedStyle()` dentro de `requestAnimationFrame`, descartado por coste por frame; (2) definir los colores solo en TS y aplicarlos al DOM por JS, descartado por perder CSS estático y el primer pintado; (3) generar un JSON intermedio en build, descartado por complejidad innecesaria para 10 tokens.

---

## 5. ADR-010: Composición Primitive-First y Styleguide como Puerta de Aprobación

- **Contexto:** Las vistas de feature (`src/App.svelte` y las futuras pantallas de lecciones, conciertos, etc.) tienden a duplicar botones, tarjetas y diagramas. Sin un catálogo canónico, los estilos divergen y las props cambian sin cobertura visual.
- **Decisión:**
  - `src/ui/styles/theme.css` (DOM) y `src/renderer/palette.ts` (Canvas 2D) son la **única fuente de tokens visuales**. Ningún archivo `.svelte` ni de `src/renderer/` declara literales hex fuera de esos dos archivos; se consumen `var(--token)` o `PALETTE.*`.
  - Toda primitiva reutilizable vive en `src/ui/components/` y se **compone** en las vistas; no se reimplementa markup ni estilo local.
  - `src/ui/StyleguideView.svelte` es la **puerta de aprobación**: cada primitiva, variante y estado debe estar representado y revisado en `/uistyleguide` o `?ui=preview` antes de conectarse a una vista de feature.
- **Salvaguarda:** `tests/ui-components.test.ts` prohíbe hex crudos y exige las variantes/tonos documentados; `tests/palette.test.ts` mantiene sincronizados `theme.css` y `PALETTE`.
- **Consecuencias:** Añadir una primitiva cuesta un paso extra (styleguide), pero elimina drift visual y permite revisar estados sin navegar toda la app. Cualquier cambio de props, variantes o tonos obliga a actualizar `StyleguideView.svelte` en la misma tarea.
- **Alternativas descartadas:** (1) estilos ad hoc por vista, descartado por drift y duplicación; (2) Storybook u otra dependencia externa, descartado para no añadir toolchain al MVP; (3) permitir hex locales «temporales», descartado porque se consolidan como deuda.

---

## 6. ADR-011 (enmienda aprobada · 2026-12-16): Glifos de notación como contornos SMuFL en SVG con tokens

- **Contexto:** Los visores de ritmo, staff y TAB del styleguide necesitan valores de nota, silencios, plicas, corchetes, beams y articulaciones. La revisión de calidad de grabado del 16 de diciembre midió que el dibujo con elipses y glifos de fuente del sistema no alcanza proporciones de grabado consistente y que `preserveAspectRatio="none"` con `chartMaxHeight` deforma el pentagrama entre 17 % y 40 % en paisaje compacto. Dos prototipos aislados con contornos Bravura/SMuFL eliminaron la deformación y mejoraron la consistencia de glifos; la evidencia está en `docs/engraving-investigation.md` y `docs/engraving-evidence/`. La enmienda fue aprobada por el usuario; el candidato B2 se mantiene aislado en `src/engraving/` hasta la aprobación visual de su integración.
- **Decisión:**
  - Los glifos de notación se dibujan como SVG inline usando contornos de glifos Bravura/SMuFL vendorizados como datos con su aviso OFL, sin cargar fuentes musicales en runtime y sin introducir un motor de notación Canvas. Solo consumen `var(--token)` (ADR-009) y siguen el flujo primitive-first del Styleguide (ADR-010).
  - **Anclas separadas:** el grabador distingue explícitamente anclas temporales (`x(beat)`), anclas de glifo (origen/`glyphAnchor` SMuFL), límites de tinta (`bounds`, `inkBounds`) y límites interactivos (`hitBounds`). Las colisiones y el espaciado interno de glifos pueden ajustar tinta y anotaciones, pero nunca mueven el ancla temporal de un evento.
  - **Proyección temporal compartida:** el ancla temporal por pulso se deriva de `src/renderer/highway-projection.ts` (`SONG_START_X`, `SONG_BEAT_WIDTH`) mediante un contrato de proyección explícito (`TemporalProjection`); no se introducen constantes independientes de píxeles por pulso. `PlaybackClock` sigue siendo la única autoridad de tiempo musical: el track se traslada con `translate3d(-beat · beatWidth, 0, 0)` y el playhead permanece fijo en `startX`, sin crear un segundo reloj ni disparar reactividad Svelte ni reconstruir SVG por frame.
  - **Escalado uniforme:** todos los SVG de pentagrama usan `viewBox` con `preserveAspectRatio="xMinYMin meet"`; queda prohibido `preserveAspectRatio="none"` en el pentagrama y en la clave. El alto del `viewBox` se deriva de la tinta y de las filas de anotación. Las restricciones verticales se resuelven con políticas de composición responsive explícitas (filas de anotación con detección de colisiones, reducción de anotaciones opcionales `full → compact → minimal`, y reducción uniforme hasta un suelo de legibilidad de ~6 px de hueco de pentagrama) y, si aun así no cabe, scroll horizontal; nunca estiramiento.
  - **Corrección musical y colisiones:** el grabador consume los contratos canónicos (`RhythmChart`, MIDI sonoro, `writtenStep("guitar")`/modo concierto de ADR-012, digitación, tiempo, audio y evaluación) y resuelve cabezas, segundas, alteraciones, puntillos, plicas, beams, silencios, ligaduras (incluidas ligaduras entre compases sin ataque duplicado), tresillos, voces, líneas adicionales, técnicas y letras. Las anotaciones (compases, acordes, counts, subdivisiones, strums, acentos, letras, técnicas) ocupan filas con detección de colisiones que no intersectan la banda del pentagrama.
  - Se conservan los colores armónicos, las pastillas de técnica, la preferencia de altura de guitarra por defecto / concierto (ADR-012), el `<desc>` accesible y el resto de ADRs. VexFlow puede usarse como referencia/oráculo aislado en `tests/visual/`, no como dependencia de producción sin una nueva enmienda.
  - **Puerta de integración:** sustituir el renderizador de producción requiere aprobación visual explícita del candidato B2 en el Styleguide, con capturas de escritorio y 553×320, y verificación de identidad musical y continuidad temporal con Mock Loop. Hasta entonces B2 vive aislado en `src/engraving/` y solo lo consumen la página de evaluación y las pruebas.
- **Salvaguarda:** pruebas que exijan `scaleX === scaleY`, ausencia de `preserveAspectRatio="none"`, proporción de cabeza acorde al glifo Bravura, hueco mínimo de pentagrama en compacto, cero intersecciones entre anotaciones y pentagrama, conservación de las anclas de pulso/beat frente a colisiones, `<desc>`, y alineación staff/TAB/playhead con la proyección compartida. `tests/engraving-b2.test.ts` cubre validación de datos no soportados, corrección musical, geometría, colisiones, políticas responsive, reproducción y benchmark estático. `tests/ui-components.test.ts` sigue prohibiendo hex crudos.
- **Consecuencias:** grabado consistente entre navegadores sin dependencia de fuentes del sistema, con un grabador propio que hay que mantener y ampliar cuando aparezca una figura nueva. El coste de licencia se limita al aviso OFL de Bravura y desaparece la dependencia implícita de la fuente Unicode para la clave y las alteraciones. Las políticas responsive añaden estados de composición que deben probarse en cada tamaño de stage.
- **Alternativas descartadas:** (1) mantener el renderizador de elipses y fuente del sistema, descartado por deformación y proporciones inconsistentes; (2) adoptar VexFlow como dependencia de producción, descartado de momento por 570 KB vendorizados, panel más alto y puente de overlay propio, reservándolo como oráculo de evaluación; (3) layout proporcional clásico sin grid temporal, descartado porque rompe la sincronización compartida con TAB/autopista/playhead; (4) escalar todo el diseño con un transform global en pantallas estrechas, descartado porque reduce la notación por debajo del suelo de legibilidad.

---

## 7. ADR-012: Escena de autopista guiada por canción (tiempo proporcional y altura verificable)

- **Contexto:** El sandbox `Mock loop` usaba una escena fija de 13 celdas y una velocidad manual: servía para revisar el render, pero no demostraba que la autopista respetara el tiempo y la altura de una canción real.
- **Decisión:**
  - `src/renderer/highway-songs.ts` concentra el material de las canciones de referencia (tokens `pitch/duración/letra`, acordes y compás), la asignación cuerda/traste (traste ≤ 8, cuerda aguda primero y la cuerda al aire gana), la conversión de duración a figura y la construcción de la escena. Es un módulo puro, sin DOM, Canvas ni Svelte.
  - La posición de cada nota es `beat / loopBeats · HIGHWAY_TRAVEL_SPAN` y la velocidad es `span · bpm / (60 · loopBeats)`: un pulso recorre su distancia en `60/bpm` segundos y el bucle dura exactamente `loopBeats`. Al cambiar de canción la velocidad se reajusta sola.
  - La altura sonora sale de la misma fuente que el traste: `OPEN_MIDI[cuerda] + traste === midi`. Ese MIDI es la referencia canónica para las proyecciones. Una escena de canción no dibuja slabs de acorde, solo pastillas.
  - **Enmienda aprobada · proyección de altura del pentagrama.** La notación de guitarra muestra las notas una octava por encima de su altura sonora y es el valor inicial en la práctica de guitarra. El modo concierto muestra la octava sonora. El selector Staff pitch conserva la elección entre sesiones. La proyección conserva la grafía y aplica siete pasos diatónicos al modo guitarra. Recalcula cabezas, plicas, barras, líneas adicionales y colisiones. Los dos modos comparten los eventos canónicos, MIDI sonoro, digitación, tiempo, audio y evaluación. Cambiar de modo durante la reproducción conserva la posición, la vuelta y los anclajes horizontales.
  - Las escenas se inyectan con `HighwaySceneOptions.scene` y `HighwayCanvas` en lugar de duplicar el renderer; no se añade reproducción de audio ni playhead compartido.
- **Salvaguarda:** `tests/highway-songs.test.ts` verifica altura, espaciado por pulso, velocidad, etiquetas, ventanas de mástil y mapeo al staff; `tests/ui-components.test.ts` exige el selector de modo/canción y la escena inyectada; `tests/staff.test.ts` cubre anacrusa y compases de 6/8.
- **Consecuencias:** El styleguide prueba tiempo y altura con material real y deja un contrato reutilizable para la futura autopista de lecciones. El coste es mantener la tabla de canciones y el redondeo de figuras.
- **Alternativas descartadas:** (1) reproducción o playhead en el styleguide, descartados por estado compartido y audio; (2) escena fija con etiquetas de canción, descartada porque no valida tiempo ni altura; (3) voicings de acorde automáticos en las escenas, descartados porque las melodías son monofónicas y los slabs ensuciaban la lectura.

---

## 8. ADR-013: Staff rítmico por canción con playhead fijo y scroll compartido

- **Contexto:** Los modos `standard`, `standard-tab` y `standard-fret` debían mostrar el valor escrito de cada nota (negra, corchea, puntillo, silencio), los beams y la dirección de strum de la canción, no solo una altura en un pentagrama estrecho. El visor `RhythmNotationView` ya contenía el contrato visual de figuras y strums, pero estaba fijado a un espécimen de cinco compases y su auto-follow independiente se desincronizaba de la autopista y del mástil.
- **Decisión:**
  - `src/renderer/rhythm-chart.ts` es una proyección pura `songRhythmChart(song) → RhythmChart` (eventos, acordes y counts) sobre el mismo material de `highway-songs.ts`. No conoce DOM, audio ni Svelte.
  - Los valores salen de `notationValueForBeats`; solo se agrupan con beam corcheas/semicorcheas adyacentes dentro del mismo compás. La anacrusa conserva su posición y sus counts finales (`3` en 3/4, `6` en 6/8), y los strums siguen el pulso métrico del compás.
  - `RhythmNotationView` acepta `chart`, `playing`, `tempo` y `clock`; sin `chart` sigue renderizando el espécimen fijo. El chart se dibuja a `CHART_BEAT_WIDTH = 80` por pulso, con ancho `pickup + bars · beatsPerBar`.
  - **Modo con reloj:** el SVG vive en `.rv-track` dentro de `.rv-scroll.clocked` y se traslada con `translate3d(-beat · 80px, 0, 0)` desde un `requestAnimationFrame`; el playhead es un elemento fijo en `CHART_START_X = 84`, de modo que el pulso actual siempre cae bajo la misma línea y las notas avanzan hacia la izquierda. No se escribe `scrollLeft`.
  - **Modo independiente:** sin `clock` se conserva el scroll horizontal con auto-follow por BPM (el visor de ritmo suelto no comparte reloj ni audio), siempre sin estado Svelte por frame.
  - Los tres modos de staff comparten el chart y el reloj; `standard-fret` combina el staff con el mástil estático de ADR-014 y `StaffNotationView` queda como espécimen general de notación.
- **Salvaguarda:** `tests/highway-songs.test.ts` verifica la proyección (duración, pickup, counts, beams y strums); `tests/ui-components.test.ts` exige los tres `chart={highwayRhythmChart}`, el prop `clock`, `.rv-track`, `.rv-playhead` y `translate3d`, y prohíbe hex crudos.
- **Consecuencias:** El styleguide demuestra figuras, strums y sincronía real con un playhead fijo, sin reactividad por frame. El coste es mantener dos proyecciones (highway y ritmo) sobre la misma tabla de canciones y una capa de traducción entre beat y píxeles.
- **Alternativas descartadas:** (1) estirar `StaffNotationView` a todo el ancho, descartado porque deformaba el pentagrama; (2) un carrusel de compases, descartado porque oculta la continuidad temporal; (3) auto-follow por `scrollLeft` como única vía, descartado por el redondeo del scroll y la imposibilidad de alinear el playhead con el hit-line; (4) scroll por estado Svelte en cada frame, descartado por el invariante de no reactividad a 60 fps.

---

## 9. ADR-014: Reloj de reproducción compartido y mástil estático revelado por pulso

- **Contexto:** El staff, la autopista TAB y el mástil de `standard-fret` avanzaban por separado: el staff y la autopista acumulaban su propio tiempo y el mástil solo cambiaba con `Prev bar`/`Next bar`. El usuario pidió un único playhead que moviera las tres vistas y un mástil tipo `docs/examples/Fretboard.html` que revelara cada nota al llegar su pulso.
- **Decisión:**
  - `src/renderer/playback-clock.ts` es un reloj puro (sin DOM) con `loopBeats`, `bpm`, ancla de beat/tiempo, `setPlaying`, `seek`, `restart` y `configure`. `beatAt(now)` devuelve el pulso envuelto en `[0, loopBeats)` y `progressAt(now)` su fracción.
  - `StyleguideView` crea **una** instancia (`mockClock`) y la pasa a `RhythmNotationView`, `HighwayCanvas` y `SongFretboard`. Pausa/Play llama a `setPlaying`, el tempo y el compás llaman a `configure` conservando el pulso y el cambio de canción reinicia en el pulso 0 antes de repintar el chart.
  - **Autopista:** con reloj, `scroll = progressAt(now) · HIGHWAY_TRAVEL_SPAN − HIGHWAY_HIT_LATERAL`, así que la nota de cada pulso cruza el hit-line exactamente en su beat. Sin reloj se mantiene el acumulador `scroll += velocidad · delta` de los especímenes.
  - **Mástil estático:** `SongFretboard.svelte` dibuja el mástil horizontal completo (cejuela a traste 12, `fx(n) = 70 + 1800 · (1 − 2^(−n/12))`, cuerdas e arriba → E abajo, inlays 3/5/7/9/12 y trastes numerados) con una nota por par cuerda/traste deduplicado. Los marcadores nacen en `opacity: 0` y un RAF alterna `revealed`/`active` comparando `data-beat` con `beatAt(now)`; el wrap del bucle los vuelve a ocultar automáticamente.
  - Se eliminan `Prev bar`/`Next bar` y el `FretboardDiagram` por compás del modo `standard-fret`; el control de transporte es el único que mueve las tres vistas.
- **Salvaguarda:** `tests/playback-clock.test.ts` cubre beat/progreso, wrap, pausa/reanudación, cambio de tempo/compás, `seek`/`restart` y arranque pausado; `tests/ui-components.test.ts` exige el reloj compartido, `clock.progressAt`, `data-beat`, `classList.toggle` y la geometría `1000×270` del mástil. Capturas headless confirman playhead fijo, staff en movimiento, pausa congelada y revelado creciente (4→5 notas) sin errores de consola.
- **Consecuencias:** Las tres vistas comparten tiempo sin estado Svelte por frame y el mástil enseña la canción completa de un vistazo. El coste es que el mástil deduplica posiciones (una nota repetida no vuelve a aparecer) y que el chart se traslada en píxeles con `translate3d`, por lo que el ancho visible depende del contenedor de 840 px.
- **Alternativas descartadas:** (1) sincronizar por `scrollLeft` y offsets, descartado por el redondeo y el clamp del scroll; (2) un reloj por vista, descartado porque vuelve a permitir deriva; (3) audio real o `AudioContext.currentTime`, descartado porque el styleguide no reproduce audio; (4) revelar notas con estado Svelte por frame, descartado por el invariante de 60 fps.

---

## 10. ADR-015 (aprobada · 2026-12-25): Unified Session Timeline

- **Contexto:** La Playlist (`src/engine/playlist.ts`, `src/engine/playlist-playback.ts`) ya modela entradas heterogéneas (`scale`, `chord`, `song`, `drill`) con IDs estables, pero `src/App.svelte` todavía acopla navegación/builder, carga de ejercicio y ciclo de vida de reproducción (`loadPlaylistEntry`, `rebuildPass`, `advanceQueue`, `openTab`, `skipItem`/`previousItem`) y desmonta/remonta `<PracticeStage>` frente a `<canvas bind:this={highwayCanvas}>` al cruzar tipos heterogéneos. Esta ADR fija los contratos aprobados de la iniciativa **Practice Lab — Unified Session Timeline**.
- **Decisiones de producto aprobadas (2026-12-25):**
  1. **Selección manual en Playlist:** busca/salta a la entrada seleccionada **preservando** el estado actual de reproducción (si está reproduciendo continúa reproduciendo; si está en pausa permanece en pausa).
  2. **Cambio de pestañas (`Scale`/`Chord`/`Song`):** solo cambia el contexto de navegación/browsing. Se elimina el auto-append implícito de `openTab()`; añadir material requiere una acción explícita del usuario.
  3. **Bucle por defecto:** la sesión completa es el alcance de bucle por defecto de la Playlist. Se conserva el soporte para bucle de entrada individual y bucle A/B mediante controles explícitos (implementado en el hito de transporte `P3`).
     - **Acción del botón Loop (aprobada en revisión P3):** al activar la repetición durante una Playlist, el rango empieza en el artefacto activo y termina al final de la cola. El inicio queda fijado al activar el botón. Los alcances explícitos de Playlist completa, entrada individual y A/B siguen disponibles.
  4. **Tempo global de sesión:** se aprueba un único tempo global de sesión para la implementación inicial (`P1`–`P3`), preservando los metadatos `sourceTempo` y `meter` de cada fuente para extensiones futuras.
  5. **Etiquetas y separadores de segmento en Highway:** diferidos a la revisión visual de `P4`.
- **Decisión (contratos arquitectónicos):**
  1. **Política de tempo y métrica:** La unidad temporal canónica del timeline son **negras (`quarter-note beats`)**. El transporte usa una **política de tempo global de sesión** (`bpm` y `speed` de sesión). Cuando una fuente aporta tempo/métrica propios (`HighwaySong.bpm`, `beatsPerBar`, `pickup`, `config.bpm`), se conservan en los metadatos del segmento (`sourceTempo`, `meter`, `pickup`), pero el reloj no salta de tempo silenciosamente entre segmentos. El multiplicador `speed` (50–200 %) escala el reloj de sesión sin alterar el tempo escrito. Un mapa de tempo por segmento explícito (`TempoMap`) queda fuera de `P1`–`P3` y solo podrá introducirse como extensión dentro de `PlaybackClock`, nunca como segundo reloj.
  2. **Relación entre tres artefactos separados:**
     - **Playlist editable (`PlaylistState`):** fuente de verdad del usuario (orden, IDs estables, duplicados, `config`, persistencia). Solo la modifican comandos explícitos (`add`, `insert`, `duplicate`, `reorder`, `move`, `remove`, `clear`, `import`).
     - **Timeline de sesión compilado (`SessionTimeline`):** proyección pura e inmutable derivada de `PlaylistState` + adaptadores de fuente (`exerciseSong()`, `HIGHWAY_SONGS`, `buildPassFromQueue()`). Contiene `version`, `totalBeats`, segmentos ordenados (`segmentId`, `entryId`, `kind`, `startBeat`, `durationBeats`, `endBeat`, `meter`, `sourceTempo`, `layers[]`, `status`) y nunca muta `PlaylistState`.
     - **Snapshot activo desacoplado (`ActivePlaybackRef` + `SegmentSnapshot`):** referencia inmutable al segmento actualmente en ejecución. Protege audio, reconocimiento y puntuación frente a ediciones concurrentes de la cola.
     - **Estado de navegación/builder:** totalmente independiente de los tres anteriores (`builderTab`, `selectedRoot`, `selectedScale`, `selectedQuality`, `lastSong`). Cambiar de pestaña o editar controles no muta `PlaylistState` ni interrumpe la reproducción.
  3. **Propiedad de eventos en límites exactos:** Los segmentos usan la convención semiabierta **`[startBeat, endBeat)`**. Todo evento cuyo ataque cae exactamente en un límite `t === segB.startBeat === segA.endBeat` pertenece exclusivamente a `segB` (nunca se duplica ni queda huérfano).
  4. **Semántica de mutaciones sobre segmentos activos y futuros:**
     - *Agregar / insertar / duplicar:* actualiza `PlaylistState` y recompila los segmentos **futuros** (`startBeat >= activeSegment.endBeat`) sin tocar el segmento activo ni reiniciar el reloj.
     - *Reordenar / mover segmentos futuros:* recompila solo el sufijo futuro; el orden efectivo en el próximo límite respeta la Playlist viva.
     - *Eliminar un segmento futuro:* recompila el sufijo futuro y compacta offsets posteriores; el segmento activo mantiene su `startBeat` y su progreso.
     - *Eliminar el segmento activo o limpiar la cola durante reproducción:* el segmento activo pasa a modo `detached` con su snapshot congelado; si existía sucesor, se captura en `fallbackNextEntryId`. Si estaba en pausa, la transición/estado vacío se aplica de inmediato.
     - *Modificar `config` del segmento activo:* aplica solo en la siguiente vuelta o mediante comando explícito; nunca provoca reconstrucción destructiva a mitad de compás.
  5. **Cancelación e invalidación del scheduler (`LabQueue`):**
     - Cada mutación de transporte o cola aplicable al futuro incrementa una generación (`scheduleEpoch`). Los callbacks o fuentes de una generación obsoleta se ignoran.
     - **Notas sostenidas entre límites:** la invalidación del scheduler debe **preservar** las notas sostenidas legítimas que cruzan un límite de segmento, salvo que un comando explícito de transporte (`stop`, `pause`, `seek`) exija cancelarlas.
     - **Stop:** cancela todas las fuentes encoladas (`stop()`), pausa `PlaybackClock`, reinicia posición a `0` y sube `scheduleEpoch`.
     - **Pause:** cancela todas las fuentes encoladas en vuelo y congela `PlaybackClock` en el beat actual; al reanudar, re-encola desde `currentBeat` con nueva generación (permitiendo sustain de entrada cuando aplique).
     - **Seek:** cancela fuentes encoladas, ejecuta `clock.seek(targetBeat, nowMs)` (que incrementa `traversal`), limpia ventanas de reconocimiento pendientes y re-encola desde el nuevo beat.
     - **Cambio de tempo / speed:** re-ancla `PlaybackClock` en el beat actual (`configure` / `setSpeed`), cancela fuentes cuya hora programada ya no coincide con el nuevo ritmo y re-encola con el mismo `traversal` (sin perder identidad de vuelta ni puntuación).
     - **Cambio de loop (on/off o A/B):** cancela fuentes futuras fuera del nuevo rango, ajusta la frontera de wrap sin saltar el playhead si sigue dentro del rango y re-encola.
     - **Mutación de cola futura:** cancela únicamente fuentes programadas **a partir de** `firstChangedBeat` (manteniendo intactas las notas ya en vuelo o sostenidas del segmento activo) y re-encola la cola recompilada desde ese beat.
  6. **Verificación de `PlaybackClock` como única autoridad:**
     - `src/renderer/playback-clock.ts` **sí soporta** la arquitectura de sesión continua sin un segundo reloj: opera sin DOM, acepta `nowMs` inyectado, mantiene `traversal` (distingue seek/restart/resize de wrap natural), ofrece `occurrencesThrough()` (evita duplicar ataques en límites fraccionales), `setPlaying()`, `setSpeed()` y `configure()` preservando el beat actual.
     - **Limitaciones verificadas (no requieren segundo reloj):** (a) `bpm` y `tempoUnitQuarters` son escalares únicos por instancia (alineado con la política de tempo de sesión global; un futuro `TempoMap` iría *dentro* de `PlaybackClock`); (b) `loopStart` es `readonly` (para A/B dinámico sobre un reloj persistente de sesión, `P3` añadirá un método explícito `setLoopRange(start, end)` o gestionará A/B en la capa de transporte sobre la misma instancia).
  7. **Política de segmentos no disponibles, inválidos o de duración cero:**
     - *No disponible* (`missing`, p. ej. canción eliminada de biblioteca local o drill sin `items`): el segmento conserva su `entryId` en `SessionTimeline` con `status: "unavailable"`, `durationBeats: 0` (no ocupa tiempo en la reproducción continua), se salta automáticamente en transporte con aviso no bloqueante y no se puntúa ni dispara errores.
     - *Inválido* (NaN, infinito, frets fuera de rango o evento corrupto): rechazado en validación de dominio/adaptador; degradado a `status: "invalid"`, `durationBeats: 0`, excluido del scheduler y de SRS, con diagnóstico visible.
     - *Duración cero* (`durationBeats <= 0` en una fuente válida): nunca se agrega al reloj ni produce loops infinitos o división por cero; se omite del avance automático y queda marcado en el timeline con motivo explícito.
     - *Timeline ejecutable vacío:* el transporte queda en pausa en beat `0` y muestra estado vacío sin intentar reproducir ni auto-sembrar ejercicios.
  8. **Invariantes de geometría del Stage e independencia frente al resize:**
     - Preservar el montaje del componente no basta: **la geometría proyectada debe permanecer continua** al cruzar `Scale ↔ Chord ↔ Song`:
       - El `songStartX` / hit line (línea verde), el ancho de gutter de nombres de cuerda, la posición vertical de las 6 cuerdas (`e, B, G, D, A, E`) y la escala horizontal `beatWidth` permanecen idénticos a ambos lados del límite.
       - Los cambios de vista (`tab`, `notes`, `both`, `staff-tab`, `staff-fret`, `staff`) solo ocurren por acción explícita del usuario o política de lección, **nunca** por cambiar de `Scale` a `Song` o viceversa.
       - La cámara/scroll avanza de forma monótona (`translate3d` / scroll de canvas) sin saltos, recortes ni colisiones entre pills cromáticos, slabs de acorde y la `X` desnuda de cuerdas muteadas.
       - **El redimensionado del navegador no debe alterar la identidad de `traversal`, la posición de reproducción ni la atribución de puntuación.** El ciclo de vida de renderizado permanece independiente de la identidad de ocurrencia musical.
       - `0` lecturas de `getComputedStyle()` y `0` escrituras de estado Svelte por frame en el loop `requestAnimationFrame` (ADR-009).
  9. **Identidad estable de eventos y atribución de puntuación:**
     - Cada ocurrencia ejecutable se identifica de forma única por la tupla `(entryId, segmentId, eventId, traversal, lap)`.
     - Repetir el mismo artefacto en la Playlist genera dos `entryId` distintos (y por tanto dos `segmentId` distintos), evitando colisiones de resultados o SRS.
     - Las iteraciones de bucle comparten `entryId`/`segmentId`, pero cambian `lap`; un `seek`/`restart` incrementa `traversal`, evitando mezclar aciertos de vueltas o pasadas previas.
     - **Compatibilidad de puntuación de canciones:** se preserva el comportamiento actual (canciones excluidas del score por compatibilidad hacia atrás en `getScorablePlaylistEntryId()`), pero el timeline normalizado y la arquitectura de reconocimiento **no codifican las canciones como permanentemente no puntuables** (se controla por política/metadato explícito `scorable` en la capa/segmento).
  10. **Extensibilidad para capas musicales futuras (sin implementarlas aún):**
      - Cada segmento del timeline normalizado contempla un arreglo `layers: readonly TimelineLayer[]` con `role` (`"lead" | "chords" | "backing" | "click"`), `events[]` y `scorable: boolean`.
      - En `P1`–`P5`, cada segmento secuencial emite una única capa principal (más click/batería desde el acompañante existente). En `P6`+, acordes de acompañamiento y melodía/escala lead podrán coexistir sobre el mismo `startBeat..endBeat` y el mismo `PlaybackClock` sin reescribir el contrato del timeline.
  11. **Parámetro de lookahead del scheduler (`120 ms` validado como inicial, no inmutable):**
      - En `src/audio/lab-backing.ts`, `LabQueue` usa `pump = 25 ms`, `lookahead = 120 ms` y `lateGrace = 15 ms` sobre `AudioContext.currentTime` (`latencyHint: "interactive"`).
      - `120 ms` equivale a `4.8×` el intervalo de bombeo nominal: margen adecuado para absorber jitter normal de timers sin hacer lenta la cancelación al buscar o cambiar tempo.
      - Se adopta como **parámetro inicial configurable** (`DEFAULT_LOOKAHEAD_MS = 120`, cota mínima recomendada `>= 3 * pumpInterval`), **no como constante inmutable**. `P3` y `P7` podrán ajustarlo con evidencia medida en dispositivos reales.
  12. **Criterios medibles de continuidad (audio, render y reconocimiento):**
      - **Audio:** error de límite en reloj falso `≤ 1 ms`; `0` reinicios de `AudioContext`; `0` eventos duplicados ni omitidos al cruzar límites; los huecos de audio no intencionales se miden **respecto al tiempo esperado del evento** (`≤ 25 ms`, un tick de `pump`) — los silencios escritos y pausas musicales intencionales **no** cuentan como fallos de continuidad; sin count-in implícito entre segmentos.
      - **Renderizado:** `0` remontajes del contenedor Stage en las 9 transiciones; `0` saltos de `hitLine` / posiciones de cuerda / `beatWidth`; `0` reactividad Svelte por frame; sin frames perdidos sostenidos ni recortes en escritorio y móvil horizontal/vertical.
      - **Reconocimiento:** `0` desconexiones o reaperturas de `getUserMedia` / `AudioWorklet` en transiciones; cambio de modo mono/poli guiado por evento o capa activa; `100 %` de los aciertos atribuidos al `(entryId, lap, traversal)` correcto en pruebas deterministas; la validación física con guitarra se informa aparte y nunca se da por hecha sin ejecutarse.
- **Estado:** **Aprobada** (`P0` cerrado el 2026-12-25). `P1` autorizado.
- **Alternativas descartadas:** (1) segundo reloj de sesión en paralelo a `PlaybackClock`; (2) precargar el siguiente `PracticePlayer` manteniendo transiciones como desmontaje/montaje; (3) reescritura total de motor de audio, renderer y dominio de playlist.

## 11. ADR-016 (aprobada): Seguimiento de iniciativas concurrentes

- Cada iniciativa tiene un registro Markdown versionado en `docs/initiatives/<id>.md`, mantenido en su rama de autoridad declarada. Implementación, verificación, aprobación e integración son estados independientes. Conserva fase, siguiente acción, bloqueos, dependencias, puertas y obligaciones hasta que exista evidencia de resolución, traslado o cancelación.
- El responsable de integración elige la referencia de integración explícitamente y promueve los hitos a `progress.md`. `current.md` sigue siendo un índice editorial compacto. Antes de rotar uno de los cinco hitos globales, verifica que se conservaron obligaciones y evidencia. Cualquier registro derivado persistente requiere justificación y queda a cargo del responsable de integración.
- `bun run status -- --integration-ref refs/heads/<rama>` agrega registros en memoria y de solo lectura. Distingue avance pendiente de integrar, desfase, borradores, conflictos e inspección incompleta. Los snapshots detached y las ramas `benchmark/` quedan fuera de la autoridad implícita. Usa `--verbose` para ampliar la procedencia. `bun run status -- --validate` compara el árbol local con HEAD y no requiere un índice compartido.
- En v1, los estados con evidencia obligatoria usan un alcance `<fase>/<dimensión>` en Evidence. La comprobación mecánica valida estructura, existencia local y procedencia Git. La revisión humana confirma el alcance, la autorización y el resultado.
- Para una asignación comprobable sin red, la evidencia `git:<oid>:<ruta>` debe estar en la ascendencia de la referencia de integración y contener una línea `initiative-authority: <id> | <owner> | <owner-ref>`. Para un relevo añade ` | handoff | <prior-owner> | <prior-ref> | <integrated-checkpoint-oid> | <incoming-checkpoint-oid>` y conserva el evento con ambos checkpoints y la aprobación en History. Las referencias HTTPS quedan para revisión humana.
- Antes de eliminar un registro completo, conserva una disposición atribuible en `docs/initiative-evidence/<id>/retirement.md` con una línea `initiative-retirement: <id> | <owner> | <owner-ref> | <cancelled o transferred> | <razón o destino#item> | <evidencia Git>`. La validación local exige que la disposición exista en HEAD. Para reconciliar el retiro se requiere su presencia en la referencia de integración y que la evidencia sea accesible desde su historial. El traslado conserva el ID de destino, recibe confirmación humana y mantiene el enlace de evidencia.
- Se preservan las rutas de evidencia existentes. Para evidencia nueva sin directorio previo, usa `docs/initiative-evidence/<id>/<fase>/`. Se difieren el registro persistente, la skill dedicada y cualquier nueva exigencia del harness hasta que el piloto los justifique. El enrutamiento y la telemetría automáticos siguen suspendidos.
- B2 conserva el bloqueo de alcance de aprobación e integración. Chromatic V1 sigue en su puerta visual y V2 requiere autorización específica. Estos límites no impiden el seguimiento documental independiente.
