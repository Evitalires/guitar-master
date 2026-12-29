# Chromatic Ink — Deep Dark · Informe V0

Iniciativa transversal concurrente de sistema de diseño visual para Guitar Master (`V0`–`V7`). Referencia visual y técnica: `deep-dark-spec-v1.2.html` (propuesta, no parche de producción). No renumera las fases 0–8 ni sustituye `PL-PLAYLIST` o Unified Session Timeline (`UST`); ambas conservan la propiedad de su dominio y comportamiento.

**Estado.** V0–V4 aprobados. V5–V7 integrados y verificados localmente en `integration/chromatic-ink`. Las puertas pendientes descritas en las secciones históricas se resuelven en la entrega final, salvo la adopción funcional del indicador cromático.

## 1. Checkpoint y línea base verificada

| Dato | Valor |
| --- | --- |
| Rama actual | `feature/b2-compact-stage` (sigue `origin/feature/b2-compact-stage`) |
| Checkpoint | `b5f9a1a` — `b5f9a1aaf7bd1df95f14b3ad5557d56bd22b1c52` (`feat: UST P4 unified stage score and persistent lifecycle`) |
| Árbol de trabajo | Limpio (`git status --short --branch` sin cambios) |
| Verificación base | `bun run verify --build` en verde (2026-12-25): `svelte-check` 0 errores / 0 avisos en 238 archivos; `bun test` 551 pass / 0 fail en 60 archivos (126 624 `expect`); `vite build` en 2,58 s |
| Ramas relacionadas | `feature/step-4.1` en `61aebff` (transporte Practice Lab previo); no es la base actual |

**Hitos activos en el checkpoint:**

- **`PL-PLAYLIST`:** `PL-P0`–`PL-P2` completados (2026-12-23); `PL-P3`–`PL-P5` aprobados; `PL-P6` implementado y pendiente de aprobación visual; `PL-P7`–`PL-P8` pendientes.
- **Unified Session Timeline (`UST`):** `P0`–`P4` implementados; `P4` (`b5f9a1a`) pendiente de revisión visual antes de `P5`; `P5`–`P7` pendientes.

Consecuencia para Deep Dark: el checkpoint contiene dos estados visuales aún no aprobados (`PL-P6` y `UST P4`). Deep Dark no debe modificar producción ni integrar apariencia en `src/App.svelte` hasta que las puertas de propiedad y checkpoint funcional lo autoricen.

**Rutas y entrada:** `src/main.ts` monta `StyleguideView.svelte` en `/uistyleguide` (y con `?ui=preview`, ver `src/ui/routing.ts`) o `App.svelte` con `lab=true` en `/practice-lab`; el resto de rutas usa `App.svelte` con `lab=false` (Studio). La Practice Lab y el Studio comparten `App.svelte`; la Styleguide es otra vista de montaje.

**Skills y reglas consultadas:** `ui-design-system` (primitiva primero, aprobación en Styleguide antes de producción), `highway-renderer` (geometría pura en `highway-projection.ts`, colores solo desde `PALETTE`, sin reactividad Svelte por frame), `docs/decisions.md` (ADR-009 tokens duales, ADR-010 primitiva primero, ADR-012–ADR-015), `docs/permissions.md` (`docs/test.md` bloqueado; docs permitidos), AGENTS.md (task-router y selector automático suspendidos; sin delegación ni telemetría automática).

## 2. Auditoría de tokens

Fuentes canónicas actuales (ADR-009):

- DOM: `src/ui/styles/theme.css` (`:root`, más tema claro en `:root[data-theme="light"]`, `.practice-app.light`, `.sg-theme-light`).
- Canvas: `src/renderer/palette.ts` (`PALETTE`, tipos `HexColor`/`CanvasPalette`), sincronizado por `tests/palette.test.ts`.
- No existe un tercer tema ni archivo de tokens. Cualquier alias nuevo debe vivir en `theme.css` + `palette.ts` si lo consume Canvas, sin duplicar paletas.

| Propuesta Deep Dark | Valor propuesto | Token canónico actual | Valor actual | Reconciliación recomendada para V1 |
| --- | --- | --- | --- | --- |
| Canvas | `#0b0f17` | `--bg-canvas` / `PALETTE.bgCanvas` | `#0b0f17` | **Aprobado exacto; ya coincide.** Usarlo como fondo real de la aplicación (hoy Studio pinta un gradiente heredado, ver §4). |
| Stage | `#0e141e` | `--highway-surface` / `--bg-surface` | `#0f1622` / `#131824` | Alias semántico sobre superficie canónica; no sustituir `--highway-surface` sin aprobación visual y de tests. |
| Panel | `#121824` | `--bg-surface` | `#131824` | Alias de panel = `var(--bg-surface)`; evitar nuevo valor paralelo salvo aprobación. |
| Interactive | `#192231` | Sin token directo; referencia `--bg-elevated` | `#1a2130` | Alias de superficie interactiva sobre `--bg-elevated` o nuevo token semántico si hace falta. |
| Elevated | `#202b3a` | `--bg-elevated` | `#1a2130` | Alias/elevación semántica; no reemplazar el token base sin aprobación. |
| Border | `#26303e` | `--border-subtle` | `#232b3e` | Alias de borde sobre `--border-subtle`. |
| Text | `#e6eaf0` | `--text-primary` | `#f3f4f6` | Conservar `--text-primary` como base; alias si se aprueba el valor. |
| Secondary | `#929caa` | `--text-muted` | `#9ca3af` | Conservar `--text-muted`; alias de texto secundario. |
| Muted | `#657080` | Sin token directo | — | Token semántico nuevo solo si cumple contraste decorativo; no usar para texto esencial. |
| Primary | `#ffad19` | `--color-primary` / `PALETTE.colorPrimary` | `#f59e0b` | Mantener el primario canónico; `--color-primary` alimenta además notas activas/playhead. Cambiar el hex requiere aprobación explícita (afecta música y tests). |
| Success | `#36b98a` | `--color-secondary` / `PALETTE.colorSecondary` | `#10b981` | Mantener `--color-secondary` como éxito/“in tune”; alias visual si se aprueba. |
| Danger | `#ef6469` | `--color-danger` / `PALETTE.colorDanger` | `#ef4444` | Mantener `--color-danger` como error/peligro; alias si se aprueba. |
| Info | `#39b6dc` | Sin token dedicado; referencia musical `--fret-tracked` | `#38bdf8` | Token semántico nuevo de información; no reutilizar automáticamente el color musical. |
| Grid strings | `rgba(160,175,194,.25)` | `--highway-string-wound` / `--highway-string-plain` | `#7b8699` / `#e2e8f0` | Expresar como color base hex + `withAlpha()` en Canvas (el test de paleta exige hex de 6 dígitos en CSS/TS); añadir tokens de rejilla si se aprueba. |
| Grid measure/beat/subdivision | opacidades `.30` / `.12` / `.08` | Rejilla actual con `PALETTE.textMuted` (0.36) y `PALETTE.textPrimary` (0.8) | — | V1 define tokens de rejilla; V3 aplica estilos sin tocar geometría ni tiempos. Subdivisión y tinte alterno no existen hoy como datos visuales. |
| Tinte alterno de compás | `rgba(130,151,180,.035)` | — | — | Opcional; evaluar en V3/V4 antes de adoptar. |

**Aclaraciones importantes:**

- `#0b0f17` ya es el canvas canónico en `theme.css` y `palette.ts`; no hay que “crear” ese color, sino eliminar fondos heredados que lo tapen en Studio y unificar consumidores.
- El resto de valores propuestos **no deben interpretarse como reemplazos automáticos** de tokens existentes. La referencia lo indica expresamente: solo el canvas es exacto; los demás se reconcilian con Settings y Playlist. V1 debe proponer alias y, si hace falta un valor nuevo, una decisión explícita con evidencia de contraste y aprobación visual.
- Los tokens musicales (`--fret-degree-*`, `--fret-progression-*`, `--fret-tracked`, `--highway-note-*`, `--highway-chord-*`) y la semántica de color de notas deben permanecer intactos. Deep Dark no redefine la paleta musical ni la geometría 3D.
- El tema claro existente (`theme.css:166-191`) debe seguir siendo válido en V1/V2/V4; la referencia es oscura, pero la app soporta `data-theme="light"`.

## 3. Auditoría de componentes compartidos

Todos los componentes listados en `CORE_COMPONENTS` (`tests/ui-components.test.ts:5-34`) están tokenizados o exentos declarados en `LEGACY_HEX_FILES` (`src/App.svelte`, `src/renderer/highway-canvas.ts`, `src/renderer/timeline-roll.ts`, `src/renderer/palette.ts`). El test prohíbe hex crudos en el resto de `.svelte` y en `src/renderer/*.ts`.

| Primitiva / área | Estado actual | Brecha frente al contrato Deep Dark | Fase prevista |
| --- | --- | --- | --- |
| `Button.svelte` | Variantes `primary`, `secondary`, `inverted`, `outlined`, `danger`; foco visible; estados disabled. | Falta variante `ghost` y botón-icono compartido; el contrato pide primario relleno, secundario contorno sutil, ghost transparente, destructivo coral y hover/pressed diferenciados. El test fija los nombres actuales. | V2 (variantes en Styleguide; sin cambiar comportamiento) |
| `IconBadge.svelte` | Tonos `primary`, `secondary`, `tertiary`, `danger`; `aria-pressed`; 44×44; activo relleno del tono; `FloatingDock` activo en primario. | El contrato pide acciones icono con nombre accesible, tooltip, estados neutral/primario/verde activo/coral destructivo, sin fondos individuales permanentes para utilidades. | V2 (matriz de estados y tonos) |
| `Tabs.svelte` | Pestañas con activo relleno `--color-primary` y texto `--bg-canvas`. | La referencia pide pestaña seleccionada con subrayado y texto dorado, inactiva neutra; `PlaylistModal` ya usa pestañas con subrayado local (`.pm-tabs`). | V2 (variante compartida) |
| `StatusBadge.svelte` | Píldora con borde y tinte de fondo; 9 clases de estado. | La referencia pide texto + punto/icono, sin borde de botón ni cursor; no debe parecer interactivo. | V2 (variante de estado de solo lectura) |
| `Select.svelte`, `TextField.svelte`, `Slider.svelte` | Superficie de reposo rellena (`--bg-surface`), borde sutil, foco primario; `Slider` usa `accent-color` primario. | La referencia pide superficie transparente en reposo, afordancia visible, hover/focus y popup elevado; conservar etiquetas, validación y teclado nativo. | V2 |
| `Switch`, `Checkbox`, `SearchInput`, `FilterPillGroup`, `Tooltip`, `Dropdown`, `Dialog`, `Toast`, `EmptyState`, `Spinner` | Existentes y tokenizados; usados en Styleguide/Settings/Playlist. | Revisar estados hover/pressed/focus/disabled y tamaños táctiles; `Dialog.svelte` no es el `<dialog>` nativo de Settings/Playlist. | V2/V4 |
| `SettingsGroup`, `SettingsRow`, `SettingsNav` | Usan tokens; el modal de Settings de `App.svelte` tiene estilos canónicos al final del archivo, pero antes conserva CSS heredado con hex. | Unificar apariencia Settings/Studio con el mismo lenguaje de superficies/bordes; preservar foco, navegación y ayuda contextual. | V5/V6 (sin lógica) |
| `PlaylistBar`, `PlaylistModal`, `PlaylistIcon`, `playlist-meta.ts` | Tokenizados; `PlaylistBar` con `NOW` verde, chips, papelera coral; `PlaylistModal` con `<dialog>`, pestañas subrayadas, cola/biblioteca; tests de UI y playback. | Propiedad de `PL-PLAYLIST`. Deep Dark solo debe consumir tokens/variantes aprobadas; no reescribir cola, drag-and-drop, confirmación ni persistencia. | V6 (tras estabilizar UI de Playlist) |
| `TransportBar.svelte` | Primitiva de Styleguide (`Playback modes`): `IconBadge` + rango de tempo `25–150` + barras de niveles + toggles de icono. No es el transporte de producción. | El transporte real de Practice Lab/Studio está embebido en `App.svelte` (`Transport` con `Transport.PlayPause`, `Transport.Previous`, `Transport.Next`, `Transport.Restart`, `Transport.Speed`, `Transport.Presets`, `Transport.Loop`, `Timeline.Start/End`, `Transport.Metronome`, `Audio.guitar`, micrófono). No hay una implementación compartida Styleguide↔producción. | V2 (diseño de contrato) / V5 (adopción) |
| `FloatingDock.svelte`, `TopNav.svelte` | Navegación tokenizada; activo primario; icon-only con `aria-label`/`title`/`aria-current`. | El contrato de iconos pide conservar etiquetas en navegación, Playlist y Tuner; validar nombre accesible, tooltip y foco; no convertir utilidades en iconos sin nombre. | V2/V4 |
| `ChromaticWheel.svelte` | Rueda armónica de 12 clases de altura (`chromaticSteps`), `aria-pressed`; documentada en Styleguide sección 07. | **No es** el “indicador cromático” del transporte protegido; no reutilizarla ni reinterpretarla como indicador de velocidad. | No cambia |
| `PracticeStage.svelte`, `EngravedStage.svelte`, `HighwayCanvas.svelte`, `SongFretboard.svelte`, `HighwayCues.svelte`, `HighwayTechnique*` | Stage unificado de `UST P4`; alto nivel de tokens; `HighwayCanvas` usa `PALETTE` y renderer puro. | Propiedad de `UST` en integración/geometría; Deep Dark solo aplica tokens/estilos de rejilla y contenedores en V3/V5 tras coordinar. | V3/V5 |
| Iconografía inline (`uiIcon` en `App.svelte`; SVG en componentes) | SVG 24×24, `currentColor`, trazo ~1.8, iconos de transporte 20–25 px; muchos tienen `aria-label`/`title`; `FloatingDock` ya usa `aria-current`. | El contrato pide una única librería o primitivas SVG compartidas, 18 px estándar / 20–24 transporte, trazo 1.7–2, `aria-pressed`/`aria-expanded` en toggles/popovers, 44 px táctil donde sea viable y conservar etiquetas en navegación/Playlist/Tuner. Revisar iconos sin nombre accesible y semántica de import/export. | V2/V4 |

**Nota de arquitectura:** no existe librería de iconos instalada; la referencia admite explícitamente “shared SVG primitives if none exists”. V2 debería extraer/centralizar iconos solo si se aprueba, sin romper `uiIcon` ni los `data-part`/manejadores existentes. Cualquier primitiva, prop o variante nueva debe demostrarse en `StyleguideView.svelte` antes de usarse en producción (ADR-010).

## 4. Deuda visual y archivos heredados

- `src/App.svelte:4151` define `.practice-app` con gradiente `linear-gradient(140deg,#1c1d26,#15161d)` y numerosos hex heredados para header, paneles, picker, lane, player y modal; el bloque `.lab` posterior (`src/App.svelte:4234+`) ya consume bastantes tokens, pero mantiene overrides locales. El fondo de la app no es aún `#0b0f17` en Studio.
- `src/App.svelte` está en `LEGACY_HEX_FILES`: hoy se permite hex crudo por herencia. Deep Dark no debe añadir hex nuevos; en V5/V6 se reemplazarán estilos heredados por tokens, reduciendo deuda sin tocar lógica.
- `src/renderer/highway-canvas.ts` y `src/renderer/timeline-roll.ts` también están exentos de la prohibición de hex; son candidatos de limpieza visual coordinada, no de cambio de semántica.
- `src/ui/StyleguideView.svelte` mezcla demos por secciones; las secciones 09 (`TransportBar`), 11 (`Settings`) y 12 (`Playlist bar`, añadida en `PL-P6`) son los puntos de convivencia con iniciativas activas. Deep Dark debe añadir/actualizar su propia sección o subsecciones sin pisar las demos de Playlist/UST.
- Los tests de contrato de UI (`tests/ui-components.test.ts`) incluyen aserciones de orden/posición en `App.svelte` y `StyleguideView.svelte` (p. ej. controles junto al estado del Stage, LoopCount junto a Loop, ancho de A/B y metrónomo). Cualquier cambio de marcado/estilos de V5/V6 debe preservar o actualizar esas expectativas de forma coordinada y justificada.

## 5. Transporte protegido — contrato y hallazgos reales

**Contrato protegido (v1.2):** conservar como un único cluster horizontal, cuando el espacio lo permita, el grupo de velocidad (pista horizontal fina + los cinco presets), el indicador cromático ascendente, el separador vertical y el control Loop con icono de repetición + etiqueta visible `Loop`; en pantallas estrechas, envolver el grupo de velocidad como una unidad sin ocultar presets. Colores: texto neutro inactivo, verde seleccionado/activo; no convertir Loop en icono solo; conservar datos, estado, comportamiento y accesibilidad.

**Lo que existe hoy en `b5f9a1a`:**

- `src/App.svelte:3383-3387` — `Transport.Speed`: `<input type="range" min="25" max="200" step="5" value={speed}>` con `aria-label="Speed"`, `oninput={(e)=>changeSpeed(e.currentTarget.valueAsNumber)}`; `output` opcional con valor porcentual.
- `src/App.svelte:3388-3395` — `Transport.Presets`: cinco botones en orden `0.5×` (50), `0.75×` (75), `1×` (100), `1.5×` (150), `2×` (200); `data-part="Transport.Speed.50"` etc.; `class:speed-active` cuando `speed === preset.value`; `onclick={() => changeSpeed(preset.value)}`; `inert` si `speedLocked` o `!enabled("presets")`.
- `src/App.svelte:4071-4134` — panel `data-part="Transport"` en Practice Lab (`lab=true`): Play/Pause, Previous, Next, Restart, `speed-control` (slider + presets), timeline (`Timeline.Seek`), Loop, Guitar, Metronome, A/B (`Timeline.Start`/`Timeline.End`), micrófono. En Studio (`lab=false`) usa otro orden: `speedPresets()` y `speedSlider(true)`, audio bars, Loop, Metronome, A/B.
- `src/App.svelte:4109-4113` — `Transport.Loop`: botón con `uiIcon("loop")`, `<span>Loop</span>`, contador `Transport.LoopCount`, `class:option-active={loopEnabled}`, `onclick={toggleLoop}`, estado `loopChoice`/`loopEnabled` (`src/App.svelte:506-507`, `2917-2925`), sin cambios de comportamiento.
- `src/ui/components/TransportBar.svelte` (sección 09 del Styleguide, `StyleguideView.svelte:2799+`) es una demo distinta: rango de tempo 25–150, barras de niveles y toggles `IconBadge` de icono (incluido Loop sin etiqueta `Loop`). No consume `Transport.Presets` ni la máquina de estados del reproductor.

**Discrepancias que requieren decisión antes de V1/V5:**

1. **No existe indicador cromático ascendente ni separador vertical en el repositorio.** El único indicador cromático es la rueda armónica (`ChromaticWheel.svelte`, clases de altura) y las barras de nivel de `TransportBar`/`Audio.Bars` (visualizador genérico), no el indicador de 12 barras de la referencia. La referencia HTML lo contiene como SVG estático (`viewBox="0 0 94 34"`, 12 rects de 5,5 px de ancho, x desde 0 hasta 85,8 con paso 7,8, alturas de 3 a 30,5 px, colores `#df7451`, `#e69b47`, `#e9c94b`, `#b7d45a`, `#72bc70`, `#42b9a4`, `#35b9d7`, `#4599cf`, `#668acb`, `#9389c9`, `#ae8ac7`, `#c099d0`). **V0 no lo inventa ni interpreta:** debe confirmarse si V2/V5 lo añade como nueva primitiva visual protegida (y qué dato/estado lo alimenta) o si el contrato se refiere a otro elemento.
2. **Loop con icono + etiqueta:** el marcado de producción sí tiene icono + `<span>Loop</span>`, pero en Practice Lab el CSS `.lab [data-part="Transport.Loop"]>.ui-icon{display:none}` (`src/App.svelte:4315`, bajo `@media (min-width:1101px)`) oculta el icono; el Styleguide `TransportBar` muestra solo icono. La condiciones “icono + etiqueta visible” y “conservar etiqueta” exigen corregir esa divergencia en V5, sin cambiar `toggleLoop`.
3. **Presets en pantallas estrechas:** `src/App.svelte:4301-4307` oculta `.speed-presets` en `@media (max-height:540px) and (orientation:landscape)` y `@media (max-width:820px) and (orientation:landscape)` dentro de `.lab`. El contrato protegido pide no ocultar presets y envolver el grupo de velocidad en pantallas estrechas; V5 requiere decisión visual y ajuste de layout sin tocar `changeSpeed`.
4. **Cluster único:** hoy el orden/estructura difiere entre Lab y Studio, y no hay separador vertical. V2/V5 deben definir un componente de transporte compartido (o una composición compartida reutilizada por Styleguide y producción) que reciba estado/handlers existentes por props y preserve todos los `data-part`, títulos, `aria-*`, atajos y tests.
5. **Pruebas de protección:** `tests/ui-components.test.ts` ya fija `Transport.Loop`/`LoopCount`, el orden Loop→Guitar→Metronome, los anchos A/B/metrónomo y la etiqueta `Loop`; V2 debe añadir la matriz de estados de los cinco presets, slider por teclado, Loop on/off e indicador (si se aprueba) en Styleguide y V5 repetirla en Practice Lab.

**Investigación de historial (2026-12-25, cierre V0):** se buscó en `git log --branches --remotes` (incluidos checkpoints T3) por `df7451`, `c099d0`, `speed-indicator`, `chromatic`, `0.5×`, `speed-presets`, y se revisaron instantáneas iniciales y de Step 4.1 (`399c1e0`, `4cf6415`, `61aebff`, `d487daf`, `574d61f`). Resultado: no hay antecedente de un indicador cromático ascendente de 12 barras, de un separador vertical ni de un `data-part` de indicador asociado a la velocidad. Solo existen `ChromaticWheel.svelte` (rueda armónica de clases de altura), las barras de nivel `Audio.Bars`/`TransportBar` y el grupo de cinco presets/pista de velocidad. **Decisión aprobada:** al no tener significado funcional establecido, no se inventan datos ni se adopta en producción; en `V2` se implementará únicamente como referencia visual en Styleguide, y su adopción en producción queda pendiente de aprobación funcional explícita.

## 6. Highway y rejilla

**Implementación real (`b5f9a1a`):**

- `src/renderer/highway-projection.ts:139-176` — `songGrid(chart)` deriva de `RhythmChart` únicamente `bars` (líneas de compás), `pulses` (pulsos no-downbeat de `measurePulses`), `inlays` (punto medio de compás) y `seamX`/`section`; no hay subdivisión binaria ni tinte alterno.
- `src/renderer/highway-projection.ts:135-176` usa `SONG_START_X`/`SONG_BEAT_WIDTH` y `chartBarlineX` (geometría pura, con pruebas de proyección). No tocar la geometría ni el timing.
- `src/renderer/highway-primitives.ts:505-561` — `drawSongGrid()` dibuja pulsos con `PALETTE.textMuted` y `globalAlpha 0.36` (`lineWidth 1`), compases con `PALETTE.textPrimary` y `globalAlpha 0.8` (`lineWidth 2`), inlays con `PALETTE.highwayFretMarker` alpha `.55` y costura punteada con `PALETTE.colorPrimary` + etiqueta `A`/`B│A`/`Loop`.
- `src/renderer/highway-primitives.ts:471-502` — `drawFretWires()` usa `PALETTE.highwayFretWire`, `globalAlpha 1`, `lineWidth 1.1`.
- `src/renderer/highway-primitives.ts:564-599` — `drawFretboardPlane()` rellena con `PALETTE.highwaySurface` y traza borde con `PALETTE.highwayEdge` (`lineWidth 2`).
- `src/App.svelte`/`PracticeStage.svelte` consumen `HighwayCanvas` + `PALETTE`; `PALETTE` ya tiene tokens `highwaySurface #0F1622`, `highwayEdge #2A3548`, `highwayFretWire #39465E`, `highwayFretMarker #56637A`, etc.

**Contrato propuesto y límites de V3:**

- Sustituir los colores/opacidades de rejilla por tokens semánticos en `theme.css` + `palette.ts` (con `withAlpha` para opacidades, manteniendo el formato hex de 6 dígitos que exige `tests/palette.test.ts`): strings `rgba(160,175,194,.25)`, measure `.30`, beat `.12`, subdivision `.08`, tinte alterno opcional `rgba(130,151,180,.035)`.
- No cambiar `HIT_X`, `HIGHWAY_HIT_LATERAL`, `SONG_START_X`, `SONG_BEAT_WIDTH`, `fretWireTravel`, `songGrid` matemático, `highway-projection.ts`, duración de notas, orden de cuerdas, scroll ni recorte.
- Subdivisiones y tinte alterno son **nuevos elementos visuales**: si se aprueban, deben derivarse de datos musicales existentes sin alterar geometría ni timing y añadirse con pruebas de que las posiciones de compás/pulso actuales no cambian. Mantener la rejilla por detrás de notas/playhead.
- Verificación V3: `bun run verify --build` y suites `tests/highway-projection.test.ts`, `tests/highway-primitives.test.ts`, `tests/highway-mock.test.ts`, `tests/palette.test.ts`, `tests/unified-stage.test.ts`; comparación visual en 360/768/1024/1440 px y configuraciones compactas/completas del Stage.

## 7. Propiedad concurrente, solapamientos y puertas de integración

| Archivo / área | Propietario funcional | Deep Dark | Riesgo de solapamiento y puerta |
| --- | --- | --- | --- |
| `src/App.svelte` | `UST` (reproducción/lifecycle, `sessionScore`) + `PL-PLAYLIST` (cola, handlers, modal) | Estilos/clases visuales y adopción de variantes en V5/V6 | **Alto.** No tocar scripts, estado ni handlers de Playlist/UST. Editar solo tras checkpoint funcional y coordinación explícita (puertas F/G). |
| `src/App.svelte` CSS heredado (`4151+`, `.lab` `4234+`) | Compartido | Reemplazo visual por tokens en V5/V6 | Coordinar con `UST P4`/`PL-P6`; conservar overrides responsive y tests de posición/ancho. |
| `src/ui/styles/theme.css` | Deep Dark (tokens) | Dueño de tokens y alias | **Medio.** `PL`/`UST` consumen tokens; no romper tema claro ni tokens musicales. Cambios con `tests/palette.test.ts` y `tests/ui-components.test.ts`. |
| `src/renderer/palette.ts` | Deep Dark (tokens Canvas) | Dueño de tokens y sincronía con CSS | **Medio.** Mantener espejo exacto con `theme.css`; no alterar tokens musicales/nota/slab. |
| `src/renderer/highway-primitives.ts` | Deep Dark (estilo de rejilla) / UST (geometría/consumo) | Solo estilos de rejilla y primitivas visuales | **Medio.** No cambiar firmas de proyección ni geometría; V3 tras V1/V2 y con pruebas de geometría/timing. |
| `src/renderer/highway-projection.ts`, `session-timeline.ts`, `highway-canvas.ts`, `playback-clock.ts`, `session-transport.ts` | `UST` | Solo lectura; sin cambios salvo acuerdo | **Alto.** No tocar en Deep Dark. |
| `src/audio/*`, `src/storage/*`, `src/engine/*` | `PL`/`UST`/dominio | Sin cambios | **Bloqueado** para Deep Dark. |
| `PlaylistBar.svelte`, `PlaylistModal.svelte`, `PlaylistIcon.svelte`, `src/ui/playlist-meta.ts` | `PL-PLAYLIST` | Consumo de tokens/variantes, sin lógica | **Alto.** V6 solo tras estabilizar la UI de Playlist (`PL-P6` aprobado; `PL-P7`/`PL-P8` o congelación explícita); no cambiar drag-and-drop, confirmación, modal ni persistencia. |
| `src/ui/PracticeStage.svelte`, `EngravedStage.svelte`, `HighwayCanvas.svelte`, `SongFretboard.svelte`, `HighwayCues.svelte` | `UST` (Stage) / `PL-PLAYLIST` (sesión) | Tokens/estilos de Stage y rejilla en V5 | **Medio.** Coordinar con `UST P4` visual y con `PL-PLAYLIST` antes de tocar el Stage. |
| `src/ui/components/Button.svelte`, `Tabs.svelte`, `IconBadge.svelte`, `StatusBadge.svelte`, `Select.svelte`, `TextField.svelte`, `Slider.svelte`, `TransportBar.svelte` | Deep Dark (apariencia/variantes) | Dueño de variantes visuales; no comportamiento | **Medio.** Cualquier prop/variante nueva se demuestra en Styleguide antes de producción; conservar firmas/eventos existentes y no romper consumidores de Playlist/Settings/UST. |
| `src/ui/StyleguideView.svelte` | Deep Dark (sistema) + `PL` (sección 12) + `UST` (demos de Stage/transporte) | Secciones de tokens, controles y rejilla; aprobación visual | **Medio.** Añadir/editar de forma aditiva; no reordenar secciones con aserciones de test; coordinar con `PL-P6`/`UST P4`. |
| `tests/ui-components.test.ts`, `tests/palette.test.ts`, `tests/playlist-ui.test.ts`, `tests/unified-stage.test.ts` | Deep Dark / PL / UST según suite | Añadir cobertura visual/contrato; no debilitar | **Medio.** Los tests fijan tokens, variantes, orden y comportamiento; cambios de marcado/clases requieren revisión conjunta. |
| `docs/phase-0/roadmap.md`, `docs/current.md`, `docs/progress.md`, `docs/phase-0/README.md` | Compartido | Añadir secciones/entradas propias | **Bajo.** Preservar entradas de PL/UST; `docs/test.md` prohibido de editar. |

**Estrategia de concurrencia (resumen):**

1. **Aislamiento:** todo el trabajo de Deep Dark vive en `feature/chromatic-ink-deep-dark` en un worktree separado; `feature/b2-compact-stage` no se toca. Sin push/merge sin autorización.
2. **Secuencia segura:** V1 (tokens/alias) y V2/V3 (Styleguide/controles/rejilla) no requieren cambios de lógica en `App.svelte`; V4 es revisión visual en Styleguide; V5 adopta Practice Lab tras checkpoint funcional; V6 adopta Playlist cuando la UI esté estabilizada; V7 verifica en conjunto.
3. **Sin duplicados:** reutilizar primitivas existentes y tokens canónicos; no crear una segunda paleta, un segundo renderer ni un segundo componente Playlist. Si una primitiva necesita variante, crearla en `src/ui/components/` y documentarla en `StyleguideView.svelte` (ADR-010).
4. **Prioridad en conflicto:** comportamiento/estado/contratos de `PL-PLAYLIST` y `UST` prevalecen; Deep Dark solo cambia apariencia/clases/variantes visuales y estilos de rejilla. Ante solapamiento de un archivo compartido, handoff explícito o espera a que el dueño cierre su checkpoint.
5. **Rebase/actualización:** antes de V5/V6, verificar si `feature/b2-compact-stage` avanzó respecto de `b5f9a1a`; actualizar base solo con autorización y repetir baseline (`bun run verify --build`) antes de integrar.

## 8. Estrategia de rama y worktree aprobada

- **Base verificada:** `b5f9a1a` (`feature/b2-compact-stage`) más el checkpoint local de esta documentación V0.
- **Rama aprobada:** `feature/chromatic-ink-deep-dark`.
- **Worktree aprobado:** worktree hermano separado `C:\Users\Jair\IdeaProjects\Guitar Master - chromatic-ink` mediante `git worktree add -b feature/chromatic-ink-deep-dark <ruta> <checkpoint V0>`; el worktree activo de `feature/b2-compact-stage` no se modifica.
- **Si `feature/b2-compact-stage` avanza antes de V5/V6:** reconsiderar la base en la puerta correspondiente; no rebasar sin autorización.
- **Higiene:** sin `push`, `merge`, `reset --hard`, `rebase` ni cambios en `main` sin aprobación explícita; sin activar task-router, selector automático, delegación ni telemetría automática.

## 9. Matriz de fases V0–V7: aceptación y verificación

| Fase | Entregable / alcance | Criterios de aceptación | Verificación | Estado |
| --- | --- | --- | --- | --- |
| **V0** | Auditoría real de rutas, tokens, componentes, hot spots, solapamientos y línea base; registro en roadmap/docs; recomendación de rama/worktree | Documento e informe registrados; checkpoint y `verify --build` base registrados; sin código de producción modificado; decisiones aprobadas explícitamente | `bun run verify --build` base (551 pass, 0 fail; build OK); `git status` limpio; revisión humana de este informe | **Completado y aprobado (2026-12-25)** |
| **V1** | Tokens canónicos y alias en `theme.css` + `palette.ts`; jerarquía de superficies aprobada; reconciliación con Settings/Playlist | Una sola fuente dual sincronizada; canvas `#0B0F17`; Stage/Panel/Interactive/Elevated/Border aprobados; sin paleta paralela; tema claro/dark sigue válido; tokens musicales intactos; consumidores existentes compilan | `bun run verify --build`; `bun test tests/palette.test.ts tests/ui-components.test.ts`; contraste calculado/verificado; evidencia antes/después en `docs/chromatic-ink-evidence/` | Aprobado e integrado |
| **V2** | Variantes y matriz de estados de controles compartidos en `src/ui/components/` y `StyleguideView.svelte`; indicador cromático ascendente y separador vertical solo como referencia visual en Styleguide | Primitivas reutilizadas (sin duplicados); misma implementación en Styleguide y consumidores futuros; sin cambios de comportamiento/estado; nombres accesibles, foco, pressed/selected/disabled/error documentados y en Styleguide; contrato de iconos revisado; sin romper aserciones existentes sin justificar | `bun run verify`; `bun test tests/ui-components.test.ts tests/palette.test.ts`; inspección de matriz de estados en Styleguide | Aprobado e integrado |
| **V3** | Estilos de rejilla en el renderer existente (`highway-primitives.ts`, tokens de rejilla, datos visuales derivados si se aprueban) | Colores/opacidades de rejilla desde tokens; compás/pulso/subdivisión/tinte con contraste legible; geometría, timing, hit line, notas, scroll y recorte sin cambios; rejilla detrás del contenido; 60 fps sin reactividad por frame | `bun run verify --build`; `bun test tests/highway-projection.test.ts tests/highway-primitives.test.ts tests/highway-mock.test.ts tests/palette.test.ts tests/unified-stage.test.ts`; comparación visual 360/768/1024/1440 y Stage compacto/completo | Aprobado e integrado |
| **V4** | Revisión visual de Styleguide: tokens, controles y rejilla en todos los estados y layouts soportados; aprobación antes de adopción en producción | Aprobación humana explícita de tokens/variantes/rejilla en Styleguide; capturas de estados (default/hover/focus/active/selected/disabled/error), dark/light, 360/768/1024/1440 px; contraste ≥4.5:1 texto normal, ≥3:1 texto grande/indicadores esenciales; foco visible, reduced-motion y objetivos táctiles; sin overflow/clipping | Capturas y checklist de accesibilidad adjuntas; `bun run verify --build`; revisión humana (sin delegación no autorizada) | Aprobado e integrado |
| **V5** | Adopción en Practice Lab tras revisión de propiedad y checkpoint funcional: shell/tokens, controles compartidos, transporte protegido y Stage | Practice Lab y Styleguide consumen las mismas primitivas; `#0b0f17` como fondo real; transporte protegido validado en ambos (cinco presets, pista, Loop icono+etiqueta, indicador/divisor según decisión aprobada, A/B, metrónomo, mic, guitarra); sin cambios de comportamiento, estado ni rendimiento; Playlist/UST intactos | `bun run verify --build`; suites `ui-components`, `palette`, `playlist-*`, `unified-stage`, `practice-lab`, `settings-modal`, `highway-*`; prueba manual/automatizada de teclado y responsive; comparación Styleguide vs Practice Lab | Implementado y verificado en navegador |
| **V6** | Adopción en Playlist (componentes y modal compartidos) tras estabilizar la UI funcional | PlaylistBar/PlaylistModal consumen tokens/variantes aprobadas; se preservan cola, duplicados, drag-and-drop, confirmación, añadir/limpiar, búsqueda, filtros, persistencia y `data-part`; sin lógica nueva ni estilos duplicados; Settings/Studio coherentes | `bun run verify --build`; `bun test tests/playlist-ui.test.ts tests/playlist-playback.test.ts tests/playlist.test.ts tests/ui-components.test.ts`; capturas de cola vacía/populada, modal Queue/Library, etiquetas largas, 360/768/1024/1440 | Implementado y verificado en navegador |
| **V7** | Verificación conjunta, accesibilidad, regresión visual, evidencia y riesgos residuales; actualización documental final y revisión arquitectónica | Suite completa y build en verde o bloqueos documentados; checklist de accesibilidad, teclado, contraste, reduced-motion, objetivos táctiles y responsive; sin cambios no relacionados ni regresiones de Playlist/UST; evidencia visual y riesgos residuales registrados; revisión independiente si el usuario la autoriza (hoy no hay delegación automática) | `bun run verify --build`; checklist de `docs/test.md` aplicable; matriz de capturas; `git diff --stat` revisado; revisión independiente solo si se autoriza | Verificación local y entrega registradas |

## 10. Decisiones aprobadas en la puerta V0 (2026-12-25)

1. **Aprobación de V0 y aislamiento:** V0 aprobado. Crear la rama `feature/chromatic-ink-deep-dark` en un worktree hermano separado desde el checkpoint que incluye esta documentación V0; sin push, merge, rebase ni cambios en el worktree activo de Playlist.
2. **Jerarquía visual aprobada:** Canvas `#0B0F17` (obligatorio), Stage `#0E141E`, Panel `#121824`, Interactive `#192231`, Elevado `#202B3A`, borde sutil `#26303E`. Preservar la arquitectura base de tokens (`theme.css` + `palette.ts`), reutilizar tokens equivalentes donde sea posible, usar alias semánticos solo si están justificados, sin sistemas de tokens competidores, paletas duplicadas ni colores hardcodeados en componentes. CSS y TS deben permanecer consistentes.
3. **Reconciliación de tokens:** los valores aprobados de superficie se incorporan en la capa de tokens compartida; no se sustituyen automáticamente los tokens semánticos de acento/música (`--color-primary`, `--color-secondary`, `--color-tertiary`, `--color-danger`, `--color-neutral`, `--fret-*`, `--highway-note-*`, `--highway-chord-*`) ni la semántica de reconocimiento/feedback. Cualquier alias nuevo debe estar justificado y documentado.
4. **Tema claro:** se conserva la compatibilidad con el tema claro existente como parte de la validación V1–V4; no se rediseña ni se le aplican valores específicos del tema oscuro.
5. **Indicador cromático y separador vertical:** la investigación de historial no encontró significado funcional previo. Se implementarán **solo como referencia visual en Styleguide durante V2**; no habrá enlaces a datos, estado de reproducción ni adopción en producción sin aprobación funcional explícita.
6. **Loop y presets en pantallas estrechas:** se aprueba la eliminación V5 del CSS que oculta el icono de Loop (conservando la etiqueta visible `Loop`) y de los estilos que ocultan los cinco presets en paisaje compacto, preservando el comportamiento responsive y el contrato protegido (pista horizontal, cinco presets, verde seleccionado, Loop icono+texto). No se implementa en V1.
7. **Secuencia concurrente:** V1–V4 se aprueban en paralelo con el trabajo activo de Playlist/Unified Stage; V5 requiere las aprobaciones visuales de `PL-P6` y `UST P4`; V6 requiere la arquitectura de UI de Playlist estabilizada.
8. **Evidencia visual:** ruta aprobada `docs/chromatic-ink-evidence/`, con evidencia antes/después de los componentes afectados en escritorio, paisaje compacto y regresión de tema claro, usando viewports y estados consistentes.
9. **Límites de V1:** no se modifica lógica de cola, tiempos de reproducción, reconocimiento, representación musical ni geometría del renderer. V1 no implementa el rediseño del transporte ni las eliminaciones de CSS de V5.

## 11. Registro de ejecución V1 (2026-12-25)

**Estado:** implementado en `feature/chromatic-ink-deep-dark` (worktree `C:\Users\Jair\IdeaProjects\Guitar Master - chromatic-ink`, base `3870f78`, commit V1 `672d2d3`). Aprobado en la puerta de revisión V1 el 2026-12-25 (`Approve V1, start V2`); `V2` iniciado en la misma rama. Sin push, merge, rebase, task-router, delegación ni telemetría.

### 11.1 Mapeo de tokens aplicado

| Rol aprobado | Token CSS (`theme.css`) | Espejo Canvas (`palette.ts`) | Antes | Después |
| --- | --- | --- | --- | --- |
| Canvas | `--bg-canvas` | `PALETTE.bgCanvas` | `#0B0F17` | `#0B0F17` (sin cambio) |
| Stage | `--bg-stage` (nuevo) | `PALETTE.bgStage` (nuevo) | — | `#0E141E` |
| Panel | `--bg-surface` | `PALETTE.bgSurface` | `#131824` | `#121824` |
| Interactive | `--bg-interactive` (nuevo) | `PALETTE.bgInteractive` (nuevo) | — | `#192231` |
| Elevated | `--bg-elevated` | `PALETTE.bgElevated` | `#1A2130` | `#202B3A` |
| Borde sutil | `--border-subtle` | `PALETTE.borderSubtle` | `#232B3E` | `#26303E` |

- `--highway-surface #0F1622` / `PALETTE.highwaySurface` permanece intacto como plano 3D del mástil; el nuevo Stage es una superficie de UI, no reemplaza el token del Highway.
- Tema claro sin cambios efectivos: `--bg-canvas: #f2f3f7`, `--bg-stage: var(--bg-canvas)` (resuelve `#f2f3f7`), `--bg-surface: #ffffff`, `--bg-interactive: var(--bg-elevated)` (resuelve `#e9edf4`), `--bg-elevated: #e9edf4`, `--border-subtle: #cbd3e0`. Ningún hex oscuro se filtra al bloque claro.
- No se remapearon consumidores existentes de `--bg-elevated` ni se tocaron acentos, feedback, tokens musicales, notas, chord slabs, geometría, timing, lógica de cola ni `docs/test.md`.

### 11.2 Archivos modificados

- `src/ui/styles/theme.css`: bloque de superficies oscuras y comentario del plano Highway; alias de superficies en el bloque claro.
- `src/renderer/palette.ts`: `CanvasPalette` añade `bgStage`/`bgInteractive`; valores de `PALETTE` sincronizados.
- `src/ui/StyleguideView.svelte`: referencia visual «Deep Dark surface hierarchy» en la sección 01 (seis muestras con `var(--token)`, sin hex crudos), antes de «1–7 degree palette».
- `tests/palette.test.ts`: espejo CSS/TS de los nuevos tokens y prueba de jerarquía oscura + preservación del tema claro sin fugas de valores oscuros.
- `tests/ui-components.test.ts`: cobertura de la referencia de superficies en Styleguide (etiquetas, tokens, orden y uso de `var()`).
- `docs/chromatic-ink-evidence/`: evidencia `before/`, `after/`, `contrast.json`, `comparison.json`.

### 11.3 Evidencia visual y mediciones

- Convención: Chrome headless 159 vía CDP contra Vite `localhost:4173`, DPR 1; escritorio `1440×900`; paisaje compacto `553×320`; temas oscuro/claro.
- Escenarios (8): `styleguide-desktop-dark`, `styleguide-compact-dark`, `styleguide-desktop-light`, `styleguide-controls-desktop-dark`, `practice-lab-desktop-dark`, `practice-lab-compact-dark`, `practice-lab-desktop-light`, `studio-desktop-dark`; capturas en `docs/chromatic-ink-evidence/before/` y `after/` con `measurements.json` y `comparison.json`.
- `overflowX = 0` en los 8 escenarios antes y después; sin scroll horizontal introducido. El scroll vertical de `styleguide-controls-desktop-dark` pasa de 2220 a 2431 px por la nueva sección de referencia (esperado).
- Tokens oscuros medidos tras V1: `#0b0f17`, `#0e141e`, `#121824`, `#192231`, `#202b3a`, `#26303e`; `--highway-surface` sigue `#0f1622`. En tema claro los nuevos roles resuelven `#f2f3f7`/`#e9edf4` y las superficies existentes conservan `#f2f3f7`/`#ffffff`/`#e9edf4`/`#cbd3e0`.
- La captura clara de Practice Lab mantiene la misma deuda visual heredada que en `before/` (superficies heredadas sin tokenizar en `App.svelte`); V1 no la modifica ni la empeora.

### 11.4 Contraste WCAG 2.x (`docs/chromatic-ink-evidence/contrast.json`)

| Tema | Superficie | Texto primario | Texto atenuado | Acento | Éxito | Peligro | Borde sutil |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Oscuro | Canvas `#0B0F17` | 17.43 | 7.55 | 8.93 | 7.56 | 5.10 | 1.44 |
| Oscuro | Stage `#0E141E` | 16.78 | 7.27 | 8.60 | 7.28 | 4.91 | 1.38 |
| Oscuro | Panel `#121824` | 16.15 | 7.00 | 8.27 | 7.00 | 4.72 | 1.33 |
| Oscuro | Interactive `#192231` | 14.52 | 6.29 | 7.44 | 6.30 | 4.25 | 1.20 |
| Oscuro | Elevated `#202B3A` | 13.00 | 5.63 | 6.66 | 5.64 | 3.80 | 1.07 |
| Claro | Canvas/Stage `#F2F3F7` | 16.00 | 6.82 | 4.53 | 4.95 | 5.83 | 1.36 |
| Claro | Panel `#FFFFFF` | 17.74 | 7.56 | 5.02 | 5.48 | 6.47 | 1.51 |
| Claro | Interactive/Elevated `#E9EDF4` | 15.11 | 6.44 | 4.28 | 4.67 | 5.51 | 1.28 |

- Texto primario y atenuado superan AA 4.5:1 en todas las superficies oscuras y claras. `--color-danger` como texto normal sobre Interactive/Elevated oscuro (4.25/3.80) queda por debajo de 4.5:1 (como icono/indicador no textual sí supera 3:1 salvo en Elevated); es una observación para V4 sin cambiar la semántica de acentos en V1. El borde sutil es decorativo (<3:1) y no debe ser el único indicador de foco o estado.

### 11.5 Verificación y pendientes

- `bun run verify --build`: `svelte-check` 0 errores y 0 avisos; `bun test` 553 pass, 0 fallos y 126 671 aserciones en 60 archivos; `vite build` OK.
- Revisión humana V1: **aprobada el 2026-12-25** (`Approve V1, start V2`) tras revisar el mapeo de tokens y la referencia visual de Styleguide. No se tocó el transporte protegido y no se hicieron push/merge/rebase.

## 12. Registro de ejecución V2 (2026-12-25)

**Estado:** implementado en `feature/chromatic-ink-deep-dark` (worktree `C:\Users\Jair\IdeaProjects\Guitar Master - chromatic-ink`, base V1 `672d2d3`). Detenido en la puerta de revisión V2; `V3`+ no iniciados. Sin push, merge, rebase, task-router, delegación ni telemetría; `docs/test.md` intacto.

### 12.1 Alcance aplicado

| Componente / área | Cambio V2 | Contrato preservado / demostrado |
| --- | --- | --- |
| `Button.svelte` | Variante `ghost` (fondo transparente, texto atenuado, hover `--bg-interactive`, pressed `--bg-elevated`) y estados `:active` diferenciados para `primary`, `secondary`, `ghost`, `inverted`, `outlined` y `danger` (destructivo). | Variantes existentes y valores por defecto sin cambios; `aria-label` opcional, `:focus-visible` con anillo compartido, `:disabled` nativo con atenuación y `cursor: not-allowed`. |
| `IconBadge.svelte` | Tono `neutral` y apariencia `surface` (default) \| `ghost`. | Objetivo táctil 44×44 px, `aria-label`, `title`, `aria-pressed`, foco visible y `disabled` nativo; contrato icon-only demostrado en Styleguide con tonos, pressed/active, ghost y disabled. |
| `Tabs.svelte` | Variante `filled` (default) \| `underline`; soporte `disabled?: boolean` por ítem. | `role="tablist"`, `aria-selected`, `disabled` nativo y bloqueo de selección en ítems deshabilitados; underline seleccionado con texto ámbar y subrayado de 2 px sobre `--border-subtle`. |
| `StatusBadge.svelte` | Variante `pill` (default) \| `dot` de solo lectura; estado `error` visible en la matriz. | El punto usa `--status-tone`, sin borde, fondo ni cursor de interacción; la píldora conserva el tratamiento existente. |
| `Select.svelte` | Variante `surface` (default) \| `quiet` (transparente en reposo, afordancia en hover/focus); prop `error?: string`. | `aria-invalid="true"` y `aria-describedby` enlazan el mensaje de error; popup nativo de opciones sobre `--bg-elevated`; `disabled` nativo. |
| `TextField.svelte` | Variante `surface` (default) \| `quiet`; prop `error?: string`. | `aria-invalid="true"`; `aria-describedby` combina error e hint con ids estables; hover/focus/disabled nativos. |
| `Slider.svelte` | Variante `surface` (default) \| `quiet` (acento atenuado en reposo, primario en hover/focus). | Rango nativo, etiqueta asociada, valor y `disabled` sin cambios de comportamiento. |
| `StyleguideView.svelte` | Matrices de estados para Button, IconBadge, Tabs y Form & selection controls; status dot; bloque «Chromatic transport reference · visual only». | Sin reordenar secciones ni TOC; hereda runas Svelte 5 y tokens `var(--token)` sin hex crudos. |
| `theme.css` | 12 tokens `--chromatic-ref-1`…`--chromatic-ref-12` con los colores de la referencia cromática. | Solo se consumen en el SVG estático de Styleguide; `App.svelte` no los referencia. |
| `tests/ui-components.test.ts` | Pruebas V2 de variantes/estados, contratos ARIA, quiet/error, tokens cromáticos y referencia estática. | Las aserciones existentes permanecen; la referencia se comprueba sin `<button>`, `onclick` ni `bind:` y ausente de `App.svelte`. |

**Referencia cromática y separador (solo Styleguide):** el bloque estático muestra pista de velocidad y los cinco presets (`0.5×`, `0.75×`, `1×` seleccionado, `1.5×`, `2×`), indicador SVG de 12 barras ascendentes alimentado por `var(--chromatic-ref-1)`…`var(--chromatic-ref-12)`, separador vertical de 1 px (`--border-subtle`) y `Loop` con icono de repetición + etiqueta visible. No está conectado a reproducción, datos, estado ni producción; su adopción funcional sigue pendiente de aprobación explícita. No se extrajo una librería de iconos nueva: se revisó y documentó el contrato icon-only existente en `IconBadge`; la centralización de SVG inline queda para V4 si se aprueba.

### 12.2 Verificación

- `bun test tests/ui-components.test.ts tests/palette.test.ts`: 33 pass, 0 fail, 753 `expect()` en 2 archivos.
- `bun run check`: `tsc --noEmit` 0 errores; `svelte-check` 0 errores y 0 avisos en 242 archivos; Biome limpio.
- Inspección en navegador (Chrome headless vía CDP contra Vite `http://127.0.0.1:4173/uistyleguide`, HTTP 200): 5 matrices `.sg-matrix`, 12 rellenos cromáticos renderizados coincidentes con los tokens (`rgb(223,116,81)`…`rgb(192,153,208)`), separador `rgb(38,48,62)`, loop sobre `--bg-interactive`, preset seleccionado en `--color-secondary`, ghost transparente, underline activo `rgb(245,158,11)` con `::after` de 2 px, status dot sin borde/fondo, quiet transparente, error `rgb(239,68,68)` con `aria-invalid="true"` y `aria-describedby="sg-primitive-text-error-error sg-primitive-text-error-hint"`, `aria-pressed="true"` en IconBadge activo. `overflowX = 0` en 1440×900, 1024×768, 768×1024 y 360×800; sin errores de runtime.
- Regresión de tema claro (`data-theme="light"`): superficies `#f2f3f7`, `#ffffff`, `#e9edf4`, borde `#cbd3e0`, texto `#111827`, atenuado `#4b5563`, peligro `#b91c1c`; quiet transparente y referencia sin overflow.
- `bun run verify --build`: `svelte-check` 0 errores/avisos; `bun test` 556 pass, 0 fail y 126 764 `expect()` en 60 archivos; `vite build` OK.

### 12.3 Puerta de revisión V2

Pendiente de aprobación humana la matriz de controles y la referencia cromática estática en Styleguide antes de iniciar V3. V2 no modifica `App.svelte`, transporte, geometría, timing, tokens musicales ni Playlist/UST; no hay push, merge ni rebase.

## 13. V3 · Refinamiento de la rejilla musical

La aprobación visual humana de V2 autoriza V3. Punto de partida: `c084d45`, rama `feature/chromatic-ink-deep-dark`, árbol limpio en el worktree aislado.

### 13.1 Contrato visual

`highway-primitives.ts` incorpora un estilo de rejilla opcional en el pintor compartido. `HighwayCanvas.svelte` lo expone como entrada visual y el Mock Loop de `StyleguideView.svelte` lo activa, con un control para comparar con la rejilla V2. La muestra de los cuatro roles usa los tokens de `theme.css` sobre la superficie Highway. El fondo Canvas se mantiene oscuro también dentro del tema claro, como en V2. Practice Lab conserva el estilo por defecto hasta la adopción de V5.

| Rol | Token CSS | Canvas (`HIGHWAY_GRID`) | Alfa | Contraste sobre la superficie |
| --- | --- | --- | ---: | ---: |
| Cuerda | `--highway-grid-string` | `string` | .25 | 1.63:1 |
| Compás | `--highway-grid-measure` | `measure` | .30 | 1.84:1 |
| Pulso | `--highway-grid-beat` | `beat` | .12 | 1.22:1 |
| Subdivisión | `--highway-grid-subdivision` | `subdivision` | .08 | 1.14:1 |

Los cuatro roles comparten `--highway-grid-ink` / `PALETTE.highwayGridInk` = `#A0AFC2`. Se conserva el grosor de 2 px en compases y 1 px en pulsos, y se dibujan subdivisiones de 1 px a partir de las cuentas del chart que no coinciden con compás o pulso. Conservan la proyección del lap y no generan eventos. Se conservan los tokens musicales, el tratamiento 3D de notas y acordes, las marcas de reconocimiento y los indicadores de tiempo.

### 13.2 Evidencia y geometría

Capturas de Mock Loop en Edge local con movimiento reducido y los mismos controles por par. La captura oculta la barra de desplazamiento y desactiva la posición fija de la barra global para encuadrar el Stage. La «rejilla V2» corresponde a la ruta existente del mismo pintor con el estilo opcional desactivado. Se hizo seek al tercer ataque en el pasaje denso. Los demás pares usan la posición inicial.

| Caso | Escritorio oscuro, 1440×900 | Paisaje compacto oscuro, 768×430 |
| --- | --- | --- |
| Notas individuales · Ode to Joy | [Antes](../chromatic-ink-evidence/v3/1440-dark-single-before.png) · [Después](../chromatic-ink-evidence/v3/1440-dark-single-after.png) | [Antes](../chromatic-ink-evidence/v3/768-dark-single-before.png) · [Después](../chromatic-ink-evidence/v3/768-dark-single-after.png) |
| Acordes y rasgueos · Touch & Tone | [Antes](../chromatic-ink-evidence/v3/1440-dark-chord-before.png) · [Después](../chromatic-ink-evidence/v3/1440-dark-chord-after.png) | [Antes](../chromatic-ink-evidence/v3/768-dark-chord-before.png) · [Después](../chromatic-ink-evidence/v3/768-dark-chord-after.png) |
| Contexto armónico · Amazing Grace, Staff + TAB | [Antes](../chromatic-ink-evidence/v3/1440-dark-harmony-before.png) · [Después](../chromatic-ink-evidence/v3/1440-dark-harmony-after.png) | [Antes](../chromatic-ink-evidence/v3/768-dark-harmony-before.png) · [Después](../chromatic-ink-evidence/v3/768-dark-harmony-after.png) |
| Pasaje denso · Triplet, síncopas | [Antes](../chromatic-ink-evidence/v3/1440-dark-dense-before.png) · [Después](../chromatic-ink-evidence/v3/1440-dark-dense-after.png) | [Antes](../chromatic-ink-evidence/v3/768-dark-dense-before.png) · [Después](../chromatic-ink-evidence/v3/768-dark-dense-after.png) |

- Tema claro, Amazing Grace: [1440 antes](../chromatic-ink-evidence/v3/1440-light-harmony-before.png) · [1440 después](../chromatic-ink-evidence/v3/1440-light-harmony-after.png) · [768 antes](../chromatic-ink-evidence/v3/768-light-harmony-before.png) · [768 después](../chromatic-ink-evidence/v3/768-light-harmony-after.png).
- Anchos adicionales, Amazing Grace: [1024 antes](../chromatic-ink-evidence/v3/1024-dark-harmony-before.png) · [1024 después](../chromatic-ink-evidence/v3/1024-dark-harmony-after.png) · [360 antes](../chromatic-ink-evidence/v3/360-dark-harmony-before.png) · [360 después](../chromatic-ink-evidence/v3/360-dark-harmony-after.png).
- Los 12 pares conservan dimensiones de Stage y Canvas, posiciones de compases, pulsos y seis cuerdas, y comandos de primer plano para notas, acordes e indicadores, incluida la línea de ataque. Se midieron 0 px de desbordamiento horizontal de documento y Stage. El recorte normal de notas entrantes permanece visible en el límite del viewport. [Mediciones](../chromatic-ink-evidence/v3/measurements.json).
- Las notas y slabs resaltan frente a la rejilla. El grosor y la orientación permiten distinguir los roles; el pulso y, en especial, la subdivisión quedan tenues. Su legibilidad en pantallas físicas compactas sigue pendiente de valoración humana. Los ratios corresponden a guías decorativas, con colores calculados sobre el fondo de la superficie.
- Se probó el [tinte alterno .035](../chromatic-ink-evidence/v3/1440-dark-dense-tint-candidate.png) como superposición experimental debajo de líneas y notas. Las bandas añaden peso a zonas enteras en el pasaje denso, donde las líneas de compás y la costura de loop ya separan el tiempo. Se omitió el tinte del contrato implementado.

### 13.3 Verificación y puerta

Las seis suites focalizadas (proyección, primitivas, mock, paleta, Unified Stage y componentes UI) dieron 77 pruebas correctas, 0 fallos. `bun run check` dio 0 errores y 0 avisos de Svelte; Biome pasó. El resultado de `bun run verify --build` se registra en el checkpoint local de V3.

Se actualizan únicamente el estado de Deep Dark en el roadmap y el índice de estado, y se añade este detalle. Se preservan los hitos, dependencias y bloqueos de Playlist y UST, la historia de V0–V2 y los archivos de progreso y archivo. La arquitectura Concurrent Initiative Tracking sigue pausada.

Pendiente de revisión humana V3. La comparación es una simulación de navegador sin guitarra física ni medición sostenida de FPS. V4 y la adopción V5 esperan sus propias puertas.

## 14. V4 · Consolidación de Styleguide

V3 fue aprobado por revisión visual humana. El worktree aislado de `feature/chromatic-ink-deep-dark` partió de `a343075` con árbol limpio. La referencia de Deep Dark está en `/uistyleguide#sg-deep-dark`. Sus enlaces llevan a las matrices y el Mock Loop existente reúne la tipografía, el panel, el Stage, el estado de simulación, los controles, la rejilla y el transporte visual.

### 14.1 Contratos

- **Superficies.** Los seis roles conservan sus valores oscuros: Canvas `#0B0F17`, Stage `#0E141E`, Panel `#121824`, Interactive `#192231`, Elevated `#202B3A` y borde sutil `#26303E`. Las muestras renderizadas coinciden con los tokens CSS y la prueba de paleta conserva la equivalencia con TypeScript. En claro se mantienen los alias Canvas/Stage e Interactive/Elevated. El Stage de la referencia usa el token Stage, el recinto usa Panel y la referencia de transporte mantiene Canvas.
- **Controles.** Button conserva primario relleno, secundario con superficie y borde, ghost sin relleno en reposo y disabled nativo. Los estados hover, pressed y focus-visible usan la misma primitiva. Tabs mantiene filled y underline, con `aria-selected`, y conserva el contraste de la opción seleccionada durante hover. Los iconos neutrales son utilidades; los estados informativos usan `StatusBadge` dot, un span sin foco, fondo ni borde. Select, TextField y Slider mantienen sus variantes quiet. TextField quiet muestra una línea inferior que permite identificar la entrada. Los errores de los campos mantienen su etiqueta, `aria-invalid` y `aria-describedby`; el color por sí solo no transmite el error.
- **Contraste.** `--text-danger` usa `#FF9A96` en oscuro y `#991B1B` en claro. `--color-control-primary` usa el primario existente en oscuro y `#92400E` en claro para sostener el contraste al pulsar. `--border-control` mezcla 74% de texto atenuado con Panel para los bordes funcionales. La referencia aplica estos tokens mediante los aliases heredados de control; los consumidores existentes de las primitivas conservan sus fallbacks. Son roles de DOM. La paleta musical, los colores de reconocimiento y los bordes de error conservan sus valores.
- **Iconos.** IconBadge mantiene caja visual de 20×20 px, objetivo de 44×44 px, `aria-label`, título coincidente, `aria-pressed`, foco y disabled nativo. Los trazos de la matriz usan `currentColor` y 1.8 sobre viewBox 24; las siluetas rellenas conservan su forma. Un snippet local reutiliza las cinco instancias idénticas de Loop del Styleguide. El SVG de producción tiene otro trazado y queda fuera del cambio. Las acciones ambiguas mantienen etiqueta visible, incluido Loop. No se añade dependencia de iconos.
- **Rejilla.** Se preserva el RGB 160, 175, 194 y las alfas de cuerda .25, compás .30, pulso .12 y subdivisión .08, sin tinte alterno. El selector del Mock Loop compara la versión heredada con la aprobada. Se preservan el pintor, la proyección, el primer plano y el preset de Practice Lab.
- **Transporte.** Un único bloque descriptivo conserva la pista horizontal, cinco presets, 1× verde, 12 barras ascendentes, separador vertical, icono y texto Loop. La composición conserva el bloque estático separado de los controles operativos de la simulación. La referencia cromática sigue pendiente de aprobación funcional.

### 14.2 Contraste y evidencia

Contraste calculado a partir de estilos efectivos de Edge, con fondos compuestos y estados forzados por CDP. WCAG AA exige 4.5:1 para texto normal y 3:1 para la información visual imprescindible de controles y estados. [WCAG 2.2 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

| Muestra | Oscuro | Claro |
| --- | ---: | ---: |
| Destructivo en Interactive, reposo / hover / pressed | 7.85 / 7.04 / 6.39 | 7.08 / 5.77 / 5.10 |
| Destructivo en Elevated, reposo / hover / pressed | 7.03 / 6.34 / 5.80 | 7.08 / 5.77 / 5.10 |
| Primario pulsado | 7.83 | 4.69 |
| Foco de Button sobre Panel | 8.27 | 7.09 |
| Foco de IconBadge neutral sobre Panel | 7.00 | 7.56 |
| Línea de TextField quiet | 4.76 | 3.54 |
| Mensajes de error de los campos | 9.42 | 7.49 |

El borde sutil de superficies es decorativo. Los botones tienen texto o icono identificable; Select quiet conserva el indicador nativo. Las subdivisiones son pautas de fondo de bajo contraste (1.14:1 sobre Highway), especialmente tenues bajo reducción de tamaño. Su validación en pantallas físicas sigue pendiente.

- Composición oscura: [1440×900](../chromatic-ink-evidence/v4/integrated-1440-dark.png), [1024×768](../chromatic-ink-evidence/v4/integrated-1024-dark.png), [768×430](../chromatic-ink-evidence/v4/integrated-768-dark.png), [360×800](../chromatic-ink-evidence/v4/integrated-360-dark.png).
- Composición clara: [1440×900](../chromatic-ink-evidence/v4/integrated-1440-light.png), [768×430](../chromatic-ink-evidence/v4/integrated-768-light.png), [360×800](../chromatic-ink-evidence/v4/integrated-360-light.png).
- Matrices: superficies [oscuro](../chromatic-ink-evidence/v4/surfaces-dark.png) / [claro](../chromatic-ink-evidence/v4/surfaces-light.png), iconos [oscuro](../chromatic-ink-evidence/v4/icons-dark.png) / [claro](../chromatic-ink-evidence/v4/icons-light.png), tabs [oscuro](../chromatic-ink-evidence/v4/tabs-dark.png) / [claro](../chromatic-ink-evidence/v4/tabs-light.png), campos [oscuro](../chromatic-ink-evidence/v4/fields-dark.png) / [claro](../chromatic-ink-evidence/v4/fields-light.png).
- Botones: foco destructivo [oscuro](../chromatic-ink-evidence/v4/controls-dark-destructive-focus.png) / [claro](../chromatic-ink-evidence/v4/controls-light-destructive-focus.png), primario pulsado [oscuro](../chromatic-ink-evidence/v4/controls-dark-primary-pressed.png) / [claro](../chromatic-ink-evidence/v4/controls-light-primary-pressed.png).
- Las siete capturas de la composición usan Staff + TAB y el mismo ataque del estudio de síncopas. Documento, Mock Loop y Stage registraron 0 px de desbordamiento horizontal. Las cinco velocidades y las doce barras están en cada variante. [Mediciones de contraste, teclado y rendimiento](../chromatic-ink-evidence/v4/measurements.json).

- En oscuridad a 1440×900, con Edge headless, GPU desactivada y el mismo estudio Triplet en TAB, se midieron cuatro ventanas de ~3.5 segundos de dibujo durante reproducción (orden V2/V3/V3/V2). El preset heredado registró 47.6–49.2 redibujos/s y p95 de intervalo 23.50–23.95 ms; el aprobado, 44.9–46.8 redibujos/s y p95 23.91–26.91 ms. Ninguno confirmó 60 FPS en ese entorno. La muestra corta mide llamadas de dibujo, sin medir frames presentados, impacto aislado de la rejilla ni rendimiento de dispositivos físicos.
- El slider quiet recibió foco visible por teclado (8.93:1) y Flecha derecha subió el valor de 84 a 85.

### 14.3 Verificación y puerta

Las seis suites focalizadas de UI, paleta, proyección, primitivas, Mock Loop y Unified Stage dieron 77 pruebas correctas, 0 fallos. El resultado de `bun run verify --build` queda en el checkpoint local.

Cambios de documentación limitados a las entradas Deep Dark de estado y roadmap, este informe y las evidencias V4. Se conservan los hitos, bloqueos, dependencias e históricos de Playlist y UST, `docs/test.md`, el archivo histórico y los registros V0–V3. Concurrent Initiative Tracking sigue pausada.

V4 queda en revisión visual humana. V5 requiere la aprobación de V4, las aprobaciones visuales de PL-P6 y UST P4 y el checkpoint de sus propietarios. La aprobación funcional del indicador cromático sigue pendiente. No se realizó validación física.

## 15. Integración y entrega

El usuario aprobó V4 y la interfaz actual de PL-P6 antes de conectar los cambios. UST P4 tenía aprobación visual. Se aplicó la referencia `e2fb07d` sobre `067dc6f` en una rama local. Se conservan el ejemplo de etiquetas de reconocimiento y el alcance de Loop en Styleguide. Sin cambios de motor, temporización, captura o persistencia.

- V5. Practice Lab comparte las superficies, el selector de velocidad Slider y las subdivisiones de partitura con la biblioteca visual. La función musicalGridFor excluye compases y pulsos ya dibujados. Se calcula al cambiar la partitura y no por cuadro. Se conservan los cinco presets como grupo y el icono, texto y contador de Loop. El indicador de doce barras y separador permanecen en la referencia estática según V0.
- V6. Barra y diálogo usan estados de superficie interactiva, elevada, selección y foco. El selector de ejercicio conserva espacio al llenar la cola en paisaje compacto. Los títulos largos se acortan antes del contador de pulsos. Se corrigió el contraste de las estadísticas, controles activos y avisos en tema claro.
- V7. [Mediciones](../chromatic-ink-evidence/v7/metrics.json) de Chrome con perfil temporal en 1440×900, 1024×768, 768×430 y 360×800. Se capturaron siete estados por ancho. Ningún desbordamiento horizontal de transporte o diálogo. En pantalla estrecha el selector de ejercicio y las fichas de la cola permiten desplazamiento horizontal. El control de velocidad puede saltar de fila como grupo.
- Pruebas de integración con entrada sintética en escritorio, paisaje y retrato. Nueve transiciones, sin remontajes, alineación de seis cuerdas y línea de toque, 269 objetivos, navegación por teclado de Queue y Library, bucles, búsqueda temporal, práctica independiente y Mock Loop. Son mediciones del navegador. No se realizaron pruebas táctiles físicas, auditoría con lector de pantalla ni revisión independiente. LS.8 y las puertas de validación física de UST continúan abiertas. Sin publicación ni integración en main.

| Anchura | Práctica | Tema claro | Vacía | Cola | Biblioteca | Título largo | Cola larga |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1440 | [Ver](../chromatic-ink-evidence/v7/dark-1440.png) | [Ver](../chromatic-ink-evidence/v7/light-1440.png) | [Ver](../chromatic-ink-evidence/v7/empty-1440.png) | [Ver](../chromatic-ink-evidence/v7/queue-1440.png) | [Ver](../chromatic-ink-evidence/v7/library-1440.png) | [Ver](../chromatic-ink-evidence/v7/long-1440.png) | [Ver](../chromatic-ink-evidence/v7/long-queue-1440.png) |
| 1024 | [Ver](../chromatic-ink-evidence/v7/dark-1024.png) | [Ver](../chromatic-ink-evidence/v7/light-1024.png) | [Ver](../chromatic-ink-evidence/v7/empty-1024.png) | [Ver](../chromatic-ink-evidence/v7/queue-1024.png) | [Ver](../chromatic-ink-evidence/v7/library-1024.png) | [Ver](../chromatic-ink-evidence/v7/long-1024.png) | [Ver](../chromatic-ink-evidence/v7/long-queue-1024.png) |
| 768 | [Ver](../chromatic-ink-evidence/v7/dark-768.png) | [Ver](../chromatic-ink-evidence/v7/light-768.png) | [Ver](../chromatic-ink-evidence/v7/empty-768.png) | [Ver](../chromatic-ink-evidence/v7/queue-768.png) | [Ver](../chromatic-ink-evidence/v7/library-768.png) | [Ver](../chromatic-ink-evidence/v7/long-768.png) | [Ver](../chromatic-ink-evidence/v7/long-queue-768.png) |
| 360 | [Ver](../chromatic-ink-evidence/v7/dark-360.png) | [Ver](../chromatic-ink-evidence/v7/light-360.png) | [Ver](../chromatic-ink-evidence/v7/empty-360.png) | [Ver](../chromatic-ink-evidence/v7/queue-360.png) | [Ver](../chromatic-ink-evidence/v7/library-360.png) | [Ver](../chromatic-ink-evidence/v7/long-360.png) | [Ver](../chromatic-ink-evidence/v7/long-queue-360.png) |
