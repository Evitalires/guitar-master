# Investigación de calidad de grabado musical (2026-12-16)

Estado: **ADR-011 enmendado y aprobado; candidato B2 implementado y probado en aislamiento; producción corregida en escala uniforme, composición responsive y Mock Loop apilado; integración de B2 pendiente de aprobación visual humana**. No se añadieron dependencias a `package.json` y `docs/decisions.md` contiene la enmienda vigente. La evidencia y la lista de aprobación están en la [Etapa 4](#etapa-4--candidato-b2-aislado-y-correcciones-de-producción-2026-12-17).

## Resumen ejecutivo

El renderizador actual (`A`, [RhythmNotationView.svelte](../src/ui/components/RhythmNotationView.svelte)) no alcanza calidad de grabado profesional por una combinación de causas medibles, no por un único detalle estético:

1. **Deformación no uniforme en vistas con reloj/altura fija**: el SVG principal y el del clave usan `preserveAspectRatio="none"`; al limitar la altura con `chartMaxHeight`, la escala vertical cambia mientras la horizontal no. En 553×320 se midió una distorsión de **17,08 % a 37,08 %** a 240 px y de **20,53 % a 39,70 %** a 120 px, con huecos de pentagrama de 6 px que pasan a 9,54 px o 4,77 px y cabezas de nota de proporción 1,33 que pasan a 0,84 o 1,68.
2. **Geometría de glifos y tipografía del sistema**: las cabezas de nota son elipses de 12×9 px (proporción 1,33), la clave es el carácter Unicode `𝄞` de 36 px (46 px de alto, 7,67 huecos) y las alteraciones/triplets/flechas dependen de fuentes de texto; el resto de glifos son paths y líneas hechos a mano. El resultado no comparte proporciones ni métricas con un grabado musical real.
3. **Compromiso fijo entre tiempo y espacio**: el chart se ancla a `beatWidth` constante (80 px con reloj, 144 px sin reloj) y `CHART_START_X = 84`; el modo reloj traslada el track con `translate3d(-beat · 80px, 0, 0)`. Las anotaciones añaden filas dinámicas que cambian el `viewBox`, pero la altura representada se recorta con `chartMaxHeight` sin conservar la proporción. Un grabado con espaciado proporcional y columnas de colisión entra en conflicto directo con ese anclaje si no se separan explícitamente las anclas temporales del layout de tinta.
4. **Respuesta compacta**: sin reloj, `A` conserva 1:1 pero mantiene un pentagrama de 6 px y depende de scroll horizontal (507 px visibles frente a 706–1858 px de contenido). Con reloj en `stageOnly`, `Astage` evita el scroll estirando verticalmente el dibujo, lo que rompe la forma de todos los glifos.

Dos prototipos aislados eliminan la deformación y usan contornos reales de Bravura/SMuFL:

- **B** — grabador SVG propio con contornos Bravura/SMuFL, `viewBox` uniforme, pentagrama de 10 px, anclas lineales por pulso y filas de anotación derivadas de la tinta. **Recomendado como dirección de producción**.
- **C** — referencia con VexFlow 4.2.3 + Bravura y overlay de anotaciones. Buena referencia visual y oráculo de comparación, pero pesa 570 KB de JS vendorizado y obliga a mantener un puente entre el formateador de VexFlow y nuestras anotaciones/anchas de pulso.

La enmienda a ADR-011 fue **aprobada** y aplicada en `docs/decisions.md` §6. El candidato **B2** vive aislado en `src/engraving/` con pruebas y evidencia propias; la producción conserva su renderizador con correcciones de escala uniforme y composición responsive, pero **no se sustituye por B2 hasta la aprobación visual explícita** de la puerta de integración. Se conservan los contratos existentes (`RhythmChart`, `PlaybackClock`, TAB, colores armónicos, technique pills, design system). C se mantiene solo como referencia/oráculo de evaluación.

---

## Metodología

- **Dispositivo de captura**: Chrome headless controlado por CDP contra el servidor Vite local (`http://localhost:4173/`), DPR 1, viewports **1440×900** (escritorio) y **553×320** (paisaje compacto).
- **Página de evaluación aislada**: [tests/visual/engraving-eval.html](../tests/visual/engraving-eval.html), [engraving-eval.ts](../tests/visual/engraving-eval.ts) y [engraving-eval.css](../tests/visual/engraving-eval.css). Parámetros: `proto=A|B|C|Astage`, `fixture=figures|phrase|voices|em`, `variant=240|120` (solo `Astage`).
- **Fixtures idénticos** para los tres prototipos, derivados de los contratos canónicos:
  - `figures`: `FIGURES` de `styleguide-writing.ts` (notas, silencios, chuck, fantasma entre paréntesis, puntillo, acento, strums, acorde, compás, counts).
  - `phrase`: `PHRASE` (3/4, tresillo, semicorcheas, silencio, ligadura, bemol/becuadro, letras, strums, acordes).
  - `voices`: `songRhythmChart(VOICE_STUDY)` (acordes, segundas, voces independientes, blancas/negras abiertas, líneas adicionales, silencios, alteraciones).
  - `em`: `songRhythmChart(loopSection(EM_STUDY, 0, 8))` (corcheas ligadas por beams, técnicas H/P, alteración, silencio, strums, counts; con reloj añade cortes de bucle).
- **Prototipos**:
  - **A**: `RhythmNotationView` real, con `staffPitch:"guitar"`, `playing:false`; en `Astage` se monta `compact`, `stageOnly`, `clock` de `PlaybackClock` y `chartMaxHeight` 240 o 120.
  - **B**: [tests/visual/engraving-b.ts](../tests/visual/engraving-b.ts), grabador propio sobre contornos `BravuraFont.glyphs` (442 glifos) y `bravura-metrics` vendorizados en [tests/visual/engraving-assets/](../tests/visual/engraving-assets/). Escala de path `gap / 360`; `G = 10`, `BEAT_W = 92`; `viewBox` con `preserveAspectRatio="xMinYMin meet"`; escala uniforme hasta un mínimo de hueco de 6 px (`minScale = 6 / G = 0,6`) y scroll horizontal por debajo; filas de anotación desde límites de tinta. Solo tokens CSS.
  - **C**: [tests/visual/engraving-c.ts](../tests/visual/engraving-c.ts), VexFlow 4.2.3 UMD `vexflow-bravura.js` (570 163 bytes) cargado como script clásico, con `Stave`/`StaveNote`/`Voice`/`Beam`/`Tuplet`/`Accidental`/`Dot`/`Parenthesis`/`StaveTie`/`GhostNote` por compás y overlay de anotaciones alineado al formateador. Mismo contrato responsive (`viewBox`, `xMinYMin meet`, ancho 100 %, escala mínima 0,6, scroll si no cabe).
- **Datos**: 36 combinaciones capturadas (4 fixtures × 9 variantes: A/B/C escritorio y compacto, Astage 240 escritorio/compacto, Astage 120 compacto). Mediciones DOM completas en [docs/engraving-evidence/measurements.json](engraving-evidence/measurements.json) y capturas PNG en [docs/engraving-evidence/](engraving-evidence/).
- **Licencias**: Bravura OFL 1.1 en [docs/engraving-evidence/licenses/bravura-OFL.txt](engraving-evidence/licenses/bravura-OFL.txt); VexFlow MIT en [docs/engraving-evidence/licenses/vexflow-MIT.txt](engraving-evidence/licenses/vexflow-MIT.txt). Los assets viven solo en `tests/visual/engraving-assets/` y se ignoran en Biome; no son dependencias de la app.

---

## Etapa 1 — Evidencia de causas raíz

### 1.1 `preserveAspectRatio="none"` y altura recortada

En `Astage` (553×320 y también 1440×900, el resultado depende de `chartMaxHeight`, no del viewport), el SVG principal conserva el ancho del `viewBox` pero fuerza la altura:

| Fixture | `chartMaxHeight` | Rect renderizado | `viewBox` | Escala X / Y | No uniforme | Hueco pentagrama | Proporción cabeza |
| --- | ---: | --- | --- | --- | ---: | ---: | ---: |
| figures | 240 | 434×240 | 0 65 434 151 | 1 / 1,59 | **37,08 %** | 9,54 px | 0,84 (vertical) |
| figures | 120 | 434×120 | 0 65 434 151 | 1 / 0,79 | **20,53 %** | 4,77 px | 1,68 (horizontal) |
| phrase | 240 | 594×240 | 0 47 594 184 | 1 / 1,30 | **23,33 %** | 7,83 px | 1,02 |
| phrase | 120 | 594×120 | 0 47 594 184 | 1 / 0,65 | **34,78 %** | 3,91 px | 2,04 |
| voices | 240 | 1074×240 | 0 59 1074 199 | 1 / 1,21 | **17,08 %** | 7,24 px | 1,11 |
| voices | 120 | 1074×120 | 0 59 1074 199 | 1 / 0,60 | **39,70 %** | 3,62 px | 2,21 |
| em | 240 | 754×240 | 0 63 754 175 | 1 / 1,37 | **27,08 %** | 8,23 px | 0,97 |
| em | 120 | 754×120 | 0 63 754 175 | 1 / 0,69 | **31,43 %** | 4,11 px | 1,94 |

Consecuencias observadas en el DOM:

- La altura exterior del pentagrama pasa de 24 px a 38,15 px (figures, 240) o 19,07 px (120).
- El playhead fijo también se deforma: 49,27 px en figures 240 y 24,63 px en 120, con `top`/`height` escalados desde `renderedHeight / chartHeight`.
- Las flechas de strum (texto 12 px) miden 25,14 px de alto en 240 (2,64 huecos) frente a 2,17 huecos en `A` sin escalar; el texto y las líneas se estiran junto con el pentagrama.
- El SVG de la clave (`svg.rv-clef`, línea 1306 de `RhythmNotationView.svelte`) declara también `preserveAspectRatio="none"`.

Código responsable: `preserveAspectRatio="none"` en la línea 1141 y 1306; `renderedHeight` en las líneas 267–269; `chartHeight` dinámico derivado de anotaciones; estilos `.rhythm-svg` / `.rhythm-svg.chart` con tamaño inline en px.

### 1.2 Comportamiento responsive sin reloj (A) y con reloj (Astage)

- `A` a 553×320 conserva escala 1:1 y proporción de cabeza 1,33, pero el viewport útil de `.rv-scroll` es 507 px y el SVG mide 706 px (figures), 994 px (phrase), 1858 px (voices) y 1282 px (em): hay **scroll horizontal** y el pentagrama queda a 6 px de hueco (24 px de alto), con textos de 10–12 px.
- `Astage` con reloj cambia ese scroll por `overflow-x: hidden` y `translate3d(-beat · 80px, 0, 0)`; para que el alto quepa en 240/120 px recurre a la escala no uniforme anterior. Además, en `phrase` (scrollWidth 594, clientWidth 537) y `voices` (1074 frente a 537) el contenido excede el viewport y se recorta/desplaza con el track.
- `B` y `C` usan escala uniforme: a 553×320 mantienen `scaleX === scaleY` (figures 1,0; phrase 0,80; em 0,63; voices 0,60) con hueco de pentagrama 10 / 7,97 / 6,26 / 6,0 px. Solo `voices` necesita scroll horizontal (736 px de ancho mínimo frente a 537 px visibles) y nunca deforma.

### 1.3 Proporciones intrínsecas y fuentes de glifos

| Aspecto | A (producción) | B (Bravura/SMuFL propio) | C (VexFlow 4.2.3) |
| --- | --- | --- | --- |
| Cabeza de nota | Elipse `rx=6`, `ry=4.5`: 12×9 px, proporción **1,33** | Path Bravura: 11,81×10 px, proporción **1,18** | Path Bravura: ~11,93×10,11 px, proporción **1,18** |
| Hueco de pentagrama | 6 px fijo | 10 px diseño, mínimo 6 px | 10 px diseño, mínimo 6 px |
| Clave | Texto de fuente `𝄞` 36 px: 20,09×46 px (7,67 huecos) | Path `gClef` | Path Bravura vía VexFlow |
| Alteraciones / tresillos | Texto de fuente (`♭`, `♮`, `♯`, número) | Paths Bravura | Paths Bravura |
| Silencios / plicas / beams | Líneas y paths propios; plica 2 px | Paths/líneas propias con métricas Bravura | Motor VexFlow |
| Fuente de texto musical | Fuente del sistema (dependencia oculta) | 0 elementos de texto de glifo; 442 paths disponibles | Paths VexFlow + Bravura embebida |
| Nodos SVG (figures/phrase/voices/em, escritorio) | 62 / 82 / 103 / 126 | 48 / 70 / 86 / 112 | 64 / 111 / 133 / 161 |

La diferencia de proporción de cabeza (1,33 frente a 1,18) explica por qué `A` se ve más “ovalada y estrecha” incluso sin deformación; en `Astage` 240 se vuelve 0,84 (más alta que ancha). Las claves de `B` y `C` coinciden con el estándar Bravura/SMuFL.

### 1.4 Espacio reservado para anotaciones

| Fixture (escritorio) | A: alto total / pentagrama | B: alto total / pentagrama | C: alto total / pentagrama |
| --- | --- | --- | --- |
| figures | 136 / 24 px (5,67×) | 157,9 / 40 px (3,95×) | 218 / 40 px (5,45×) |
| phrase | 169 / 24 px (7,04×) | 203,2 / 40 px (5,08×) | 220 / 40 px (5,50×) |
| voices | 184 / 24 px (7,67×) | 241 / 40 px (6,03×) | 230 / 40 px (5,75×) |
| em | 160 / 24 px (6,67×) | 197,9 / 40 px (4,95×) | 230 / 40 px (5,75×) |

- `A` y `B` ajustan el alto a la tinta y a filas dinámicas de anotación; `B` queda más compacto proporcionalmente y `C` reserva un panel mínimo de 218–230 px incluso para `figures` (más aire inferior).
- En todas las capturas finales, **0 anotaciones intersectan la banda del pentagrama** (`annotationSummary.intersectCount = 0` en A, B y C).
- El detector de solapes entre cajas de anotación no encontró solapes en A ni en B tras corregir el espaciado de counts/acentos. En `C`/`figures` reportó un solape de caja 9×15 px entre `.v-ghost-box` y su propia flecha de strum: visualmente la flecha queda debajo, pero indica que el bounding box de VexFlow incluye altura de nota que el overlay no descuenta.

### 1.5 Conflicto entre proyección temporal y layout de grabado

- `RhythmNotationView` define `beatWidth = clock ? 80 : 144` y `chartX(beat) = CHART_START_X + (clock ? 0 : 16) + beat · beatWidth`. El reloj compartido (ADR-013/014) mueve `.rv-track` con `translate3d(-beat · CHART_BEAT_WIDTH, 0, 0)` y fija el playhead en `CHART_START_X = 84`. Por tanto **la posición x es una función lineal del pulso** y no puede depender del espaciado de tinta sin romper la sincronía con TAB/autopista.
- `chartHeight` depende de filas de anotación, accidentales, técnicas, letras, etc. Al mismo tiempo `renderedHeight` se limita con `chartMaxHeight` sin conservar la relación de aspecto, lo que introduce la deformación de 1.1. Es un choque directo entre “ajustar filas al contenido” y “forzar altura máxima”.
- `B` y `C` conservan intencionadamente un ancla lineal por pulso (`BEAT_W = 92`, `x(beat) = inicio + beat · 92`) para que el reloj compartido siga siendo viable. Un layout totalmente proporcional (tipo grabado clásico) exigiría un mapeo explícito pulso→x o mantener el grid temporal como contrato de anclas y resolver colisiones dentro de la celda de cada pulso.

---

## Etapa 2 — Prototipos y capturas

Capturas representativas (todas las 36 están enlazadas en la tabla inferior):

**B — figures (escritorio 1440×900)**

![B figures escritorio](engraving-evidence/figures-B-desktop.png)

**B — phrase (escritorio 1440×900)**

![B phrase escritorio](engraving-evidence/phrase-B-desktop.png)

**C — voices (escritorio 1440×900)**

![C voices escritorio](engraving-evidence/voices-C-desktop.png)

**Astage — figures (compacto 553×320, deformación 37,08 %)**

![Astage figures compacto](engraving-evidence/figures-Astage240-compact.png)

### Qué demuestra cada prototipo

- **A**: conserva la identidad canónica, counts en `1 & 2 &...`, colores armónicos, pastillas de técnica, playhead compartido y loop boundaries. Visualmente falla por el pentagrama de 6 px, cabezas elípticas, clave/alteraciones de fuente y, sobre todo, la deformación no uniforme en `Astage`.
- **B**: dibuja claves, cabezas, silencios, alteraciones, puntillos, plicas, corchetes, beams, ligaduras, tresillos, voces, líneas adicionales y paréntesis fantasma con paths Bravura. Respeta el grid temporal, calcula filas de anotación desde la tinta y mantiene proporción uniforme en ambos viewports. En `voices` resuelve segundas desplazando cabezas, acordes y voces independientes; en `em` muestra beams, alteración y etiquetas H/P; en `phrase` tresillo, ligadura, bemol/becuadro, letras y strums.
- **C**: misma fidelidad de glifos Bravura y corrección de grabado (segundas, voces, plicas, beams, tuplets, ligaduras) delegando en VexFlow; el overlay de anotaciones reproduce counts, letras, acordes, strums, acentos y técnicas. Su panel es más alto y su bundle mucho mayor; además el prototipo usa un puente propio de voces/beams/tuplets y overlay, así que tampoco elimina del todo el trabajo de integración.

### Inventario de evidencia

| Fixture | Escritorio (1440×900) | Compacto (553×320) |
| --- | --- | --- |
| figures | [A](engraving-evidence/figures-A-desktop.png) · [B](engraving-evidence/figures-B-desktop.png) · [C](engraving-evidence/figures-C-desktop.png) · [Astage 240](engraving-evidence/figures-Astage240-desktop.png) | [A](engraving-evidence/figures-A-compact.png) · [B](engraving-evidence/figures-B-compact.png) · [C](engraving-evidence/figures-C-compact.png) · [Astage 240](engraving-evidence/figures-Astage240-compact.png) · [Astage 120](engraving-evidence/figures-Astage120-compact.png) |
| phrase | [A](engraving-evidence/phrase-A-desktop.png) · [B](engraving-evidence/phrase-B-desktop.png) · [C](engraving-evidence/phrase-C-desktop.png) · [Astage 240](engraving-evidence/phrase-Astage240-desktop.png) | [A](engraving-evidence/phrase-A-compact.png) · [B](engraving-evidence/phrase-B-compact.png) · [C](engraving-evidence/phrase-C-compact.png) · [Astage 240](engraving-evidence/phrase-Astage240-compact.png) · [Astage 120](engraving-evidence/phrase-Astage120-compact.png) |
| voices | [A](engraving-evidence/voices-A-desktop.png) · [B](engraving-evidence/voices-B-desktop.png) · [C](engraving-evidence/voices-C-desktop.png) · [Astage 240](engraving-evidence/voices-Astage240-desktop.png) | [A](engraving-evidence/voices-A-compact.png) · [B](engraving-evidence/voices-B-compact.png) · [C](engraving-evidence/voices-C-compact.png) · [Astage 240](engraving-evidence/voices-Astage240-compact.png) · [Astage 120](engraving-evidence/voices-Astage120-compact.png) |
| em | [A](engraving-evidence/em-A-desktop.png) · [B](engraving-evidence/em-B-desktop.png) · [C](engraving-evidence/em-C-desktop.png) · [Astage 240](engraving-evidence/em-Astage240-desktop.png) | [A](engraving-evidence/em-A-compact.png) · [B](engraving-evidence/em-B-compact.png) · [C](engraving-evidence/em-C-compact.png) · [Astage 240](engraving-evidence/em-Astage240-compact.png) · [Astage 120](engraving-evidence/em-Astage120-compact.png) |

Métricas completas por combinación: [measurements.json](engraving-evidence/measurements.json).

---

## Etapa 3 — Comparativa técnica

| Criterio | A — SVG actual | B — grabador Bravura/SMuFL | C — VexFlow 4.2.3 |
| --- | --- | --- | --- |
| Calidad visual profesional | Baja-media: elipses 1,33, clave/alteraciones de fuente, 6 px de pentagrama; deformado en reloj con altura fija | **Alta**: glifos Bravura, proporciones 1,18, 10 px de diseño, sin deformación | **Alta**: glifos Bravura y layout VexFlow; panel más alto con aire extra |
| Corrección musical | Contratos canónicos, `engrave()`, técnicas, letras, accidentales, voces, ligaduras; implementación propia extensa | Consume `RhythmChart` y `writtenStep("guitar")`; cubre figuras, beams, tuplets, ligaduras, alteraciones, voces, segundas, silencios, líneas adicionales, técnicas y letras. Sin pruebas musicales formales todavía | Consume `RhythmChart`; VexFlow resuelve gran parte del grabado; puente propio para voces/beams/tuplets/overlay. Sin pruebas musicales formales todavía |
| Proporciones y consistencia de glifos | Inconsistente: cabeza 1,33, clave 7,67 huecos, glifos de fuente del sistema | **Consistente**: paths Bravura, métricas locales, 0 texto de glifo | **Consistente**: paths Bravura (~1,18 cabeza), 0 texto de glifo |
| Manejo de colisiones | `engrave()` y filas propias; 0 intersecciones con pentagrama; deformación altera distancias | Columnas de alteración, segundas desplazadas, límites de tinta y filas dinámicas; 0 intersecciones con pentagrama, 0 solapes de anotaciones | Layout VexFlow para notas/voces/alteraciones; overlay propio para anotaciones; 0 intersecciones con pentagrama; 1 caja solapada en figures (ghost box/flecha) |
| Espaciado de anotaciones | Filas dinámicas; alto 136–184 px | Filas dinámicas más ajustadas; alto 158–241 px | Panel mínimo 218–230 px; más aire y consistencia |
| Legibilidad responsive | 1:1 con scroll y 6 px; `Astage` deforma 17–40 % | Uniforme; escala a hueco mínimo ~6 px y scroll solo si no cabe | Uniforme; mismo contrato de escala y scroll |
| Anclas temporales compartidas | Integración nativa con `PlaybackClock` (`translate3d`, playhead fijo 84) | Grid lineal `BEAT_W=92` compatible en diseño; **aún sin cablear al reloj** | Grid lineal por compás alineado al beat; **aún sin cablear al reloj** |
| Transiciones de representación | Reloj/scroll ya existentes, pero el resize con `chartMaxHeight` rompe proporción | Estática en la evaluación; requiere conservar `.rv-track`/`.rv-playhead`/`translate3d` y probar cambio de vista/vuelta | Estática en la evaluación; misma integración pendiente |
| Rendimiento de render | Montaje Svelte 12,0–14,9 ms (escritorio), 15,2–18,3 ms Astage; 62–126 nodos (189–355 Astage) | 1,1–1,7 ms construir SVG; 48–112 nodos | 6,0–9,6 ms construir SVG; 64–161 nodos |
| Complejidad de mantenimiento | Alta: ~2000 líneas Svelte con geometría a mano; añadir glifo = programar forma | Media-alta: 1006 líneas de grabador propio + 230 KB de outlines Bravura (442 glifos) + 8 KB métricas; requiere mantener cases, pero control total del layout/anclas | Media: 588 líneas de puente + 570 KB de VexFlow; el layout lo mantiene upstream, pero hay que mantener el puente de voces/beams/tuplets y el overlay, y actualizar la UMD vendorizada |
| Dependencias y licencias | Sin dependencias npm; **sí** dependencia implícita de fuente del sistema para `𝄞`/alteraciones | Bravura OFL 1.1 (Steinberg); sin fuente en runtime; sin dependencia npm si se vendoriza un subconjunto con aviso OFL | VexFlow MIT + Bravura OFL 1.1; 570 KB vendorizados; añadir como dependencia o vendorizar tiene coste de licencia/mantenimiento |

Notas de medición de rendimiento: el tiempo de `A` incluye el montaje Svelte; B/C miden la construcción del SVG y su `appendChild` inmediato. La comparación es orientativa, pero todos quedan muy por debajo de un frame de 16,67 ms en render estático; el reloj compartido sigue moviendo el track con una transformación CSS sin reactividad por frame, independientemente del grabador elegido.

---

## Recomendación y compromisos

**Recomendación: aprobar la dirección B (grabador SVG propio con contornos Bravura/SMuFL) y usar C como referencia/oráculo de evaluación, no como dependencia de producción.**

Por qué B:

- Corrige las tres causas raíz medidas (proporción no uniforme, glifos inconsistentes/de fuente, layout de anotaciones) con el menor coste de runtime y sin añadir VexFlow al bundle.
- Mantiene el control del ancla temporal lineal por pulso, que es lo que necesita `PlaybackClock`, y permite conservar `.rv-track`, `.rv-playhead` y `translate3d` sin cambiar ADR-013/014.
- Usa solo tokens y SVG inline, encaja con ADR-009/010 y la puerta del Styleguide, y no necesita cargar fuentes musicales en tiempo de ejecución.
- C es excelente como segunda opinión automática (comparación de cajas/proporciones/anchas en `tests/visual/`), pero incorporarlo a producción traería 570 KB de JS vendorizado, un panel más alto, y un puente propio que de todos modos habría que mantener y probar.

Compromisos y límites que deben quedar explícitos antes de integrar:

1. **B es un prototipo de evaluación**: faltan pruebas automatizadas de paridad musical y visual contra los contratos canónicos, pulido de colisiones finas (spacing proporcional dentro del grid, paréntesis fantasma como glifo frente a texto, más casos de voces/ligaduras), y cableado real al reloj compartido.
2. **Escalado uniforme en todo el sistema**: al integrar hay que eliminar `preserveAspectRatio="none"` del SVG principal y de la clave, y decidir la política de `stageOnly`/`chartMaxHeight` (escala uniforme con scroll o reducción de filas, nunca estiramiento). En 553×320 el mínimo de hueco de pentagrama ~6 px debe ser una regla medida, no una consecuencia del recorte de altura.
3. **Anclas temporales**: conservar `x(beat)` lineal para el reloj y documentar que el espaciado proporcional de grabado solo puede aplicarse dentro de celdas o mediante un mapeo explícito que no rompa la correspondencia con TAB/autopista/playhead.
4. **Licencia y tamaño**: si se adopta Bravura/SMuFL en producción, hay que decidir si se vendoriza un subconjunto de glifos con el aviso OFL en el repo o si se incorpora una fuente de datos vetted; no se añade dependencia ni se migra producción antes de la aprobación.
5. **Aprobación visual**: la integración debe pasar por el Styleguide y la aprobación visual del usuario, con capturas de escritorio y 553×320 y con Mock Loop verificado en identidad musical y continuidad temporal.

---

## Enmienda a ADR-011 (APROBADA · 2026-12-16)

> Aprobada por el usuario y aplicada en `docs/decisions.md` §6, manteniendo el número de ADR-011 y el resto de ADRs intactos. Se conserva el texto propuesto como registro histórico; la versión vigente en `docs/decisions.md` añade las anclas separadas, la proyección temporal compartida con `PlaybackClock`, las políticas responsive explícitas y la puerta de aprobación visual para integrar B2 en producción. El candidato B2 evaluado vive aislado en `src/engraving/`.

### 6. ADR-011 (enmienda propuesta · 2026-12-16): Glifos de notación como contornos SMuFL en SVG con tokens

- **Contexto:** La revisión de calidad de grabado del 16 de diciembre midió que el dibujo actual con elipses y glifos de fuente del sistema no alcanza proporciones de grabado profesional y que `preserveAspectRatio="none"` con `chartMaxHeight` deforma el pentagrama entre 17 % y 40 % en paisaje compacto. Dos prototipos aislados con contornos Bravura/SMuFL eliminaron la deformación y mejoraron la consistencia de glifos; la evidencia está en `docs/engraving-investigation.md`.
- **Decisión propuesta:**
  - Los glifos de notación (`RhythmNotationView` y visores de staff) se dibujan como SVG inline usando **contornos de glifos Bravura/SMuFL** vendorizados como datos de evaluación/implementación con su aviso OFL, sin cargar fuentes musicales en runtime y sin introducir un motor de notación Canvas. Solo consumen `var(--token)`.
  - Todos los SVG de pentagrama usan `viewBox` con `preserveAspectRatio="xMinYMin meet"` y escalado uniforme; queda prohibido `preserveAspectRatio="none"` en el pentagrama y en la clave. El alto del `viewBox` se deriva de la tinta y de las filas de anotación; la vista compacta reduce uniformemente hasta un hueco mínimo de pentagrama de ~6 px o hace scroll horizontal, nunca estira.
  - El layout conserva un **ancla temporal lineal por pulso** compatible con `PlaybackClock` (track `.rv-track`, playhead fijo `.rv-playhead` y `translate3d` sin reactividad por frame) y resuelve colisiones de cabezas, segundas, alteraciones, puntillos, plicas, beams, silencios, ligaduras, tresillos, voces y líneas adicionales sin mover esas anclas. Las anotaciones (compases, acordes, counts, subdivisiones, strums, acentos, letras, técnicas) ocupan filas separadas que no intersectan la banda del pentagrama.
  - Se conservan los contratos canónicos existentes (`RhythmChart`, MIDI sonoro, `writtenStep("guitar")`, digitación, tiempo, audio, evaluación), los colores armónicos, las pastillas de técnica y el sistema de diseño. VexFlow puede usarse como referencia/oráculo en `tests/visual/`, no como dependencia de producción sin una nueva enmienda.
  - La integración en producción requiere aprobación visual en Styleguide con capturas de escritorio y 553×320, y verificación de identidad musical y continuidad temporal con Mock Loop.
- **Salvaguarda propuesta:** pruebas que exijan `scaleX === scaleY`, ausencia de `preserveAspectRatio="none"`, proporción de cabeza acorde al glifo Bravura, hueco mínimo de pentagrama en compacto, cero intersecciones entre anotaciones y pentagrama, y conservación de las anclas de pulso/beat y del `<desc>`; `tests/ui-components.test.ts` sigue prohibiendo hex crudos.
- **Consecuencias:** grabado consistente entre navegadores, sin dependencia de fuentes del sistema, con un grabador propio que hay que mantener y ampliar cuando aparezca una figura nueva. El coste de licencia se limita al aviso OFL de Bravura y desaparece la dependencia implícita de la fuente Unicode para la clave y las alteraciones.
- **Alternativas descartadas:** (1) mantener el renderizador actual con elipses y fuente del sistema, descartado por deformación y proporciones inconsistentes; (2) adoptar VexFlow como dependencia de producción, descartado de momento por 570 KB vendorizados, panel más alto y puente de overlay propio, reservándolo como oráculo de evaluación; (3) layout proporcional clásico sin grid temporal, descartado porque rompe la sincronización compartida con TAB/autopista/playhead.

---

## Etapa 4 — Candidato B2 aislado y correcciones de producción (2026-12-17)

### 4.1 Estado y alcance

- **ADR-011:** enmienda aprobada por el usuario y vigente en `docs/decisions.md` §6. Conserva el número de ADR y el resto de decisiones.
- **B2:** implementado solo en `src/engraving/`; únicamente lo consumen la página aislada [engraving-eval.html](../tests/visual/engraving-eval.html) y [tests/engraving-b2.test.ts](../tests/engraving-b2.test.ts). Producción no importa B2 todavía.
- **Producción:** se corrigieron la deformación no uniforme y el apilado vertical de Mock Loop sin sustituir el grabador ni tocar el reparto `120px 240px` de Staff/TAB ni la proporción `814/360` del escenario ancho.
- **Sin dependencias nuevas:** `package.json` no cambia; Bravura/SMuFL se vendoriza en `src/engraving/bravura/` con aviso OFL y se excluye de Biome.

### 4.2 Implementación aislada de B2

| Módulo | Responsabilidad |
| --- | --- |
| [temporal.ts](../src/engraving/temporal.ts) | Proyección temporal compartida (`createTemporalProjection`, `trackTransform`, `playheadX`). `MOCK_LOOP_PROJECTION` reutiliza `SONG_START_X = 84` y `SONG_BEAT_WIDTH = 80`; `EVALUATION_PROJECTION` usa inicio 96 y pulso 92. Sin constantes independientes de px por pulso en el grabador. |
| [bravura.ts](../src/engraving/bravura.ts) + `bravura/` | Contornos y métricas Bravura/SMuFL vendorizados; sin fuentes musicales en runtime ni `<text>` para glifos. |
| [engraver.ts](../src/engraving/engraver.ts) | `validateChart()` falla ruidosamente ante datos no soportados; `buildEngraving()` separa anclas temporales, glifos, tinta y zonas interactivas; `composeEngraving()` prueba políticas `full → compact → minimal` y escala uniforme hasta el suelo de hueco de pentagrama de 6 px o informa `fits: false` con `overflowPx` en vez de deformar. |
| [svg.ts](../src/engraving/svg.ts) | SVG con `preserveAspectRatio="xMinYMin meet"`, `<title>`/`<desc>`, capas, copias de bucle, zonas interactivas opcionales y solo tokens `var(--token)`. |
| [playback.ts](../src/engraving/playback.ts) | `playbackFrame()` y `bindEngravingPlayback()` mueven `.b2-track` con transformación y `.b2-playhead` fijo a partir de `PlaybackClock`, sin reactividad Svelte por cuadro ni reconstrucción del SVG. Deduplica eventos en vueltas repetidas y respeta movimiento reducido. |

### 4.3 Evidencia medida de B2

Datos completos en [measurements.json](engraving-evidence/measurements.json); capturas en [docs/engraving-evidence/](engraving-evidence/).

- **Hojas de evaluación (1440×900 y 553×320):** `figures`, `phrase`, `voices` y `em` no tienen solapes de anotaciones, intersecciones con la banda del pentagrama ni anotaciones fuera del `viewBox`; `scaleX === scaleY` en todas; hueco de pentagrama 10 px en escritorio y 7,97 / 6 / 6,26 px en compacto según el ancho disponible; proporción de cabeza Bravura 1,16–1,18.
- **Escenario con reloj (240 y 120 px):**
  - `figures` cabe con política `full` a 240 y 120.
  - `phrase`, `voices` y `em` usan `full` a 240 y `compact` a 120.
  - Todos los casos medidos: `fits: true`, `overflowPx: 0`, hueco 6 px, `playheadX: 84`, escala uniforme ≈ 1, 0 solapes/intersecciones/fuera de vista.
- **Estrés de colisiones (`collision`):** 37 anotaciones en 2 carriles máximos, 0 solapes, 0 intersecciones con el pentagrama, escala uniforme.
- **Dato no soportado (`unsupported`):** un `id` duplicado (`open`) produce `RangeError: Duplicate chart event id: open` y se muestra en el panel de error; no se sustituye en silencio. Capturas: [desktop](engraving-evidence/unsupported-B2-desktop.png) y [compact](engraving-evidence/unsupported-B2-compact.png).

Capturas representativas de B2:

- [figures escritorio](engraving-evidence/figures-B2-desktop.png) · [figures compacto](engraving-evidence/figures-B2-compact.png) · [figures stage 240](engraving-evidence/figures-B2stage240-compact.png) · [figures stage 120](engraving-evidence/figures-B2stage120-compact.png)
- [phrase escritorio](engraving-evidence/phrase-B2-desktop.png) · [phrase stage 120](engraving-evidence/phrase-B2stage120-compact.png)
- [voices escritorio](engraving-evidence/voices-B2-desktop.png) · [em escritorio](engraving-evidence/em-B2-desktop.png)
- [collision escritorio](engraving-evidence/collision-B2-desktop.png) · [collision compacto](engraving-evidence/collision-B2-compact.png)

### 4.4 Correcciones de producción (interinas, sin integrar B2)

- **[RhythmNotationView.svelte](../src/ui/components/RhythmNotationView.svelte):** escala uniforme (`xMinYMin meet` para chart y clave) con `chartScale = min(1, heightAllocation / chartHeight)` y track/playhead/cue escalados; composición vertical responsive `full`/`compact`/`minimal` (`tightChartLayout`, `data-composition`) cuando hay reloj y `chartMaxHeight < 200`; sin altura fija se conserva el layout natural.
- **[StyleguideView.svelte](../src/ui/StyleguideView.svelte):** `stageStacked = stageWidth < 814`; a partir de ahí el escenario deja de usar la proporción fija 814/360 y apila Staff y TAB a ancho completo (filas `auto 240px`), sin transformación de escala. El escenario ancho conserva `814×360` y `120px 240px`.
- **Mock Loop de producción tras la corrección:** capturas a 1440, 1152, 844, 667, 390 y 553 px para Ode to Joy y Ember Steps en `standard-tab`; sin desbordamiento horizontal de página, escala uniforme ≈ 1, hueco 6 px, 0 anotaciones recortadas. A 1440 el escenario mide 814×360; por debajo de 814 se apila correctamente. Composición observada: `full` en Ode y en todas las vistas apiladas; `minimal` en Ember a 1440. Ejemplos: [Ode 1440](engraving-evidence/mock-loop-after-ode-to-joy-1440-standard-tab.png), [Ember 390](engraving-evidence/mock-loop-after-ember-390-standard-tab.png), [Ode 844](engraving-evidence/mock-loop-after-ode-to-joy-844-standard-tab.png).
- **Especímenes de notación a 390:** los seis charts de `#sg-rhythm` usan `preserveAspectRatio="xMinYMin meet"`, escala 1 y conservan su ancho natural (562–1858 px) dentro de un viewport con scroll horizontal de 290 px. [Captura](engraving-evidence/notation-specimens-390.png). En vertical el pentagrama de Mock Loop recorta horizontalmente a 1:1 por diseño; durante la cuenta previa la traslación del track puede dejar el pentagrama aparentemente vacío.
- **Técnicas:** [tests/visual/techniques.html](../tests/visual/techniques.html) pasó con `RESULT pass` y 31 comparaciones raster en 1152×720, 844×390 y 390×844, además de acierto/fallo y cuerdas vecinas. [Captura](engraving-evidence/techniques-pass.png).

### 4.5 Matriz de capacidad musical de B2

| Capacidad | Estado en B2 | Límite o prueba |
| --- | --- | --- |
| Figuras 1/2/4/8/16 y puntillos | Soportado | Valores canónicos de `RhythmChart`; `32` lanza error de validación. |
| Silencios, apagado y fantasma con paréntesis | Soportado | Se dibujan con glifos/paths y paréntesis de tinta. |
| Ligaduras entre compases y continuación sin reataque | Soportado | Resuelve el ataque sonoro y conserva el ancla temporal. |
| Corchetes, beams y tresillos | Soportado | Solo grupos de tres validados; otros grupos irregulares lanzan error. |
| Acordes, segundas contiguas y voces independientes | Soportado | Desplaza cabezas sin mover el ancla; `collision` cubre voces densas. |
| Alteraciones −2…+2, becuadros y líneas adicionales | Soportado | Glifos Bravura; alteración fuera de rango lanza error. |
| Altura de guitarra por defecto y concierto | Soportado | Usa `writtenStep("guitar")`; 7 pasos de diferencia sin cambiar tiempo. |
| Técnicas H/P, ligadura de técnica, mute/PM y gesto interno | Soportado como rangos y marcas | Derivadas de `techniqueRanges`; no evalúa técnica física ni trayectoria completa de bend. |
| Compases, acordes, counts, strums, acentos, letras y técnicas como anotaciones | Soportado | Filas de colisión y políticas `full`/`compact`/`minimal`. |
| Tonalidad/armadura, dinámicas, tempo, repeticiones/voltas y sistemas multipentagrama | No soportado | `RhythmChart` no los modela; no se finge soporte. |
| Espaciado óptico proporcional fuera del grid temporal | No soportado | Se conserva el ancla lineal por pulso para `PlaybackClock`. |
| Integración en producción y reproducción B2 real | Pendiente de aprobación | `playback.ts` está probado con reloj real y raíz simulada, pero B2 no está cableado a la app. |

### 4.6 Pruebas y verificación

- [tests/engraving-b2.test.ts](../tests/engraving-b2.test.ts): **26 pruebas, 0 fallos, 7506 aserciones**; cubre validación ruidosa (incluido quintillo no soportado), límites de hueco (6-10 px), corrección musical (ligaduras, tresillos, acordes/segundas, técnicas, altura guitarra/concierto), anclas y colisiones, composición responsive 240/120/minimal/no cabe con optimización de staff-space y ayudas requeridas, encabezado fijo, métricas de texto de navegador, contrato SVG (escala uniforme, tokens, `<desc>`, escape, copias de bucle), proyección compartida, reproducción con reloj (incluido evento único) y benchmark estático determinista.
- Pruebas de producción/estilo: `tests/ui-components.test.ts` y `tests/player-stage.test.ts` siguen cubriendo tokens, contratos y stage; `bun run check`, `bun test` y `bun run build` se ejecutan al cierre de esta documentación.
- **Sin afirmación de paridad profesional, 60 fps sostenidos ni exactitud acústica:** las mediciones de render son estáticas y no sustituyen dispositivo físico, escucha ni revisión humana independiente.

### 4.7 Trazabilidad de tickets

- **F2-01:** corregido el apilado vertical de Mock Loop y medido en 1440/1152/844/667/390/553; siguen pendientes teclado/foco, teléfono físico en paisaje y aprobación humana por vista.
- **F3-03:** ADR-011 aprobado; B2 aporta glifos Bravura, anclas separadas, colisiones y contrato uniforme con evidencia y pruebas. Sigue pendiente la aprobación visual de la geometría y de la integración de B2.
- **F3-04:** acordes, segundas y voces cubiertos en B2 y en la composición actual; `collision` y `voices` miden 0 solapes. Pendiente aprobación de lectura en las vistas a integrar.
- **F3-05:** rangos de técnica preservados y regresión de pastillas en verde (31 comparaciones); pendientes aprobación conjunta y representación de bend/vibrato/armónicos.
- **Fase 6:** no se cierra; la práctica, latencia, acordes y ligado físico siguen pendientes de equipo real y escucha.

### 4.8 Lista de aprobación visual humana (puerta previa a integrar B2)

1. Revisar las capturas B2 de `figures`, `phrase`, `voices` y `em` en escritorio y compacto: proporciones Bravura, claves/alteraciones, beams, tresillos, ligaduras, voces, técnicas, strums, acentos y letras.
2. Revisar B2 en escenario con reloj a 240 y 120 px: `full`/`compact`, ausencia de deformación, hueco mínimo 6 px, `playheadX = 84` y continuidad de copias de bucle.
3. Revisar `collision` (37 anotaciones, 2 carriles) y `unsupported` (error visible y ruidoso, sin sustitución silenciosa).
4. Confirmar que las correcciones interim de producción son aceptables: escala uniforme, composición tight `full`/`compact`/`minimal`, Mock Loop apilado por debajo de 814 px y scroll horizontal de especímenes a 390.
5. Aprobar o rechazar explícitamente la **integración de B2** y su alcance (Styleguide y/o `RhythmNotationView`, cableado de `playback.ts`, conservación de pastillas/tokens/interacciones) antes de modificar producción. Hasta entonces B2 permanece aislado en `src/engraving/`.

### 4.9 Correcciones de revisión externa aplicadas (2026-12-17)

Se aplicó el parche de revisión externa sobre B2 aislado (`src/engraving/engraver.ts`, `playback.ts`, `svg.ts`, nuevos `stage-layout.ts` y `text-metrics.ts`; `tests/engraving-b2.test.ts`, `tests/visual/engraving-eval.ts` y `.css`). Incluye encabezado fijo separado del track de bucle, despeje de encabezado y alteraciones, indicador de octava de guitarra, metadatos de vuelta/recorrido para evento único, acordes al inicio del compás, límites de rangos de técnica y tresillos, medición de texto opcional por Canvas, búsqueda adaptativa de staff-space con ayudas requeridas y plan experimental de altura (`planReviewStage`, sin usar aún en Styleguide). Detalles y verificación local en [review-corrections.md](engraving-b2-review/review-corrections.md); capturas en `docs/engraving-b2-review/07-revised-b2/`. La integración en el Mock Loop real y la aprobación visual humana siguen pendientes.
