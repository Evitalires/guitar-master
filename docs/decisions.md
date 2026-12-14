# Decisiones de Arquitectura y Producto (`docs/decisions.md`)

Resumen consolidado del stack tecnológico elegido, las alternativas descartadas y las restricciones técnicas innegociables para **Guitar Master** (`ADR-001` a `ADR-014`).

## Índice de consulta

Usa `bun .agents/context.ts adr` para listar secciones y agrega un identificador para leerlo. Consulta §3 y amplía según dependencias. Para cambios transversales revisa el documento completo.

- §1–2: stack y alternativas. §3: restricciones.
- ADR-009 y ADR-010: tokens y primitivas. ADR-011: glifos.
- ADR-012 y ADR-014: highway. ADR-011, ADR-013 y ADR-014: staff.
- ADR-012 a ADR-014: reproducción compartida.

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

## 6. ADR-011: Glifos de notación como SVG con tokens (sin fuentes musicales ni motor Canvas)

- **Contexto:** Los visores de ritmo y TAB del styleguide necesitan valores de nota, silencios, plicas, corchetes, beams y articulaciones. La referencia `docs/examples/NotationViewAid` demuestra dos caminos: un motor Canvas propio con reproducción, o glifos dibujados como paths.
- **Decisión:** Los glifos de notación se dibujan como SVG inline en `src/ui/components/` (cabezas `rx=6`/`ry=4.5`, tallos de 2 px, corchetes y silencios como paths canónicos), consumiendo solo `var(--token)`. Los beams se generan por elegibilidad (grupo de al menos 2 eventos con el mismo `beam`), la ligadura entra y sale con margen para no tocar las cabezas y cada visor declara su contenido en `<desc>`. El estado de capas es local al visor (`$state`), sin playhead ni reproducción compartida.
- **Salvaguarda:** `tests/ui-components.test.ts` exige cero hex en `RhythmNotationView` y `MusicSymbolsLexicon`, la presencia de las capas y el `<desc>`; `tests/staff.test.ts` valida la geometría base.
- **Consecuencias:** Sin dependencia de fuentes musicales ni del sistema operativo, glifos idénticos entre navegadores y un SVG accesible y estático. El coste es mantener geometría a mano cuando se añada una figura nueva.
- **Alternativas descartadas:** (1) motor Canvas con parser y reproducción, descartado por peso y porque el styleguide no reproduce audio; (2) fuentes musicales tipo SMuFL, descartadas por dependencia externa y métricas impredecibles; (3) cabezas rotadas y dirección automática de tallos, descartadas por ruido visual en un espécimen de una sola línea.

---

## 7. ADR-012: Escena de autopista guiada por canción (tiempo proporcional y altura verificable)

- **Contexto:** El sandbox `Mock loop` usaba una escena fija de 13 celdas y una velocidad manual: servía para revisar el render, pero no demostraba que la autopista respetara el tiempo y la altura de una canción real.
- **Decisión:**
  - `src/renderer/highway-songs.ts` concentra el material de las canciones de referencia (tokens `pitch/duración/letra`, acordes y compás), la asignación cuerda/traste (traste ≤ 8, cuerda aguda primero y la cuerda al aire gana), la conversión de duración a figura y la construcción de la escena. Es un módulo puro, sin DOM, Canvas ni Svelte.
  - La posición de cada nota es `beat / loopBeats · HIGHWAY_TRAVEL_SPAN` y la velocidad es `span · bpm / (60 · loopBeats)`: un pulso recorre su distancia en `60/bpm` segundos y el bucle dura exactamente `loopBeats`. Al cambiar de canción la velocidad se reajusta sola.
  - La altura sale de la misma fuente que el traste: `OPEN_MIDI[cuerda] + traste === midi`; el pentagrama usa esa altura real (concierto), igual que el resto de `NotationEvent`. Una escena de canción no dibuja slabs de acorde, solo pastillas.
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
