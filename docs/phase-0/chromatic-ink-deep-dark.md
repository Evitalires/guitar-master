# Chromatic Ink — Deep Dark · Informe V0

Iniciativa transversal concurrente de sistema de diseño visual para Guitar Master (`V0`–`V7`). Referencia visual y técnica: `deep-dark-spec-v1.2.html` (propuesta, no parche de producción). No renumera las fases 0–8 ni sustituye `PL-PLAYLIST` o Unified Session Timeline (`UST`); ambas conservan la propiedad de su dominio y comportamiento.

**Estado:** `V0` completado y aprobado el 2026-12-25. Documentación V0 preservada en checkpoint local. `V1` aprobado para ejecutarse en la rama `feature/chromatic-ink-deep-dark` dentro de un worktree hermano aislado; sin cambios de producción, push ni merge en la puerta V0.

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
| **V1** | Tokens canónicos y alias en `theme.css` + `palette.ts`; jerarquía de superficies aprobada; reconciliación con Settings/Playlist | Una sola fuente dual sincronizada; canvas `#0B0F17`; Stage/Panel/Interactive/Elevated/Border aprobados; sin paleta paralela; tema claro/dark sigue válido; tokens musicales intactos; consumidores existentes compilan | `bun run verify --build`; `bun test tests/palette.test.ts tests/ui-components.test.ts`; contraste calculado/verificado; evidencia antes/después en `docs/chromatic-ink-evidence/` | Aprobado — pendiente de ejecución en worktree aislado |
| **V2** | Variantes y matriz de estados de controles compartidos en `src/ui/components/` y `StyleguideView.svelte`; indicador cromático ascendente y separador vertical solo como referencia visual en Styleguide | Primitivas reutilizadas (sin duplicados); misma implementación en Styleguide y consumidores futuros; sin cambios de comportamiento/estado; nombres accesibles, foco, pressed/selected/disabled/error documentados y en Styleguide; contrato de iconos revisado; sin romper aserciones existentes sin justificar | `bun run verify`; `bun test tests/ui-components.test.ts tests/palette.test.ts`; inspección de matriz de estados en Styleguide | Pendiente (aprobado para iniciar tras la puerta V1) |
| **V3** | Estilos de rejilla en el renderer existente (`highway-primitives.ts`, tokens de rejilla, datos visuales derivados si se aprueban) | Colores/opacidades de rejilla desde tokens; compás/pulso/subdivisión/tinte con contraste legible; geometría, timing, hit line, notas, scroll y recorte sin cambios; rejilla detrás del contenido; 60 fps sin reactividad por frame | `bun run verify --build`; `bun test tests/highway-projection.test.ts tests/highway-primitives.test.ts tests/highway-mock.test.ts tests/palette.test.ts tests/unified-stage.test.ts`; comparación visual 360/768/1024/1440 y Stage compacto/completo | Pendiente |
| **V4** | Revisión visual de Styleguide: tokens, controles y rejilla en todos los estados y layouts soportados; aprobación antes de adopción en producción | Aprobación humana explícita de tokens/variantes/rejilla en Styleguide; capturas de estados (default/hover/focus/active/selected/disabled/error), dark/light, 360/768/1024/1440 px; contraste ≥4.5:1 texto normal, ≥3:1 texto grande/indicadores esenciales; foco visible, reduced-motion y objetivos táctiles; sin overflow/clipping | Capturas y checklist de accesibilidad adjuntas; `bun run verify --build`; revisión humana (sin delegación no autorizada) | Pendiente |
| **V5** | Adopción en Practice Lab tras revisión de propiedad y checkpoint funcional: shell/tokens, controles compartidos, transporte protegido y Stage | Practice Lab y Styleguide consumen las mismas primitivas; `#0b0f17` como fondo real; transporte protegido validado en ambos (cinco presets, pista, Loop icono+etiqueta, indicador/divisor según decisión aprobada, A/B, metrónomo, mic, guitarra); sin cambios de comportamiento, estado ni rendimiento; Playlist/UST intactos | `bun run verify --build`; suites `ui-components`, `palette`, `playlist-*`, `unified-stage`, `practice-lab`, `settings-modal`, `highway-*`; prueba manual/automatizada de teclado y responsive; comparación Styleguide vs Practice Lab | Pendiente — requiere aprobación V4 + checkpoint de propietarios |
| **V6** | Adopción en Playlist (componentes y modal compartidos) tras estabilizar la UI funcional | PlaylistBar/PlaylistModal consumen tokens/variantes aprobadas; se preservan cola, duplicados, drag-and-drop, confirmación, añadir/limpiar, búsqueda, filtros, persistencia y `data-part`; sin lógica nueva ni estilos duplicados; Settings/Studio coherentes | `bun run verify --build`; `bun test tests/playlist-ui.test.ts tests/playlist-playback.test.ts tests/playlist.test.ts tests/ui-components.test.ts`; capturas de cola vacía/populada, modal Queue/Library, etiquetas largas, 360/768/1024/1440 | Pendiente — requiere estabilización de Playlist |
| **V7** | Verificación conjunta, accesibilidad, regresión visual, evidencia y riesgos residuales; actualización documental final y revisión arquitectónica | Suite completa y build en verde o bloqueos documentados; checklist de accesibilidad, teclado, contraste, reduced-motion, objetivos táctiles y responsive; sin cambios no relacionados ni regresiones de Playlist/UST; evidencia visual y riesgos residuales registrados; revisión independiente si el usuario la autoriza (hoy no hay delegación automática) | `bun run verify --build`; checklist de `docs/test.md` aplicable; matriz de capturas; `git diff --stat` revisado; revisión independiente solo si se autoriza | Pendiente |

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
