# Plan de ejecución después de Fase 0

Numeración del nuevo ciclo de consolidación. Conservar el [historial anterior](../archive/progress-history.md). Las salidas son comprobaciones futuras y no declaraciones de funcionalidad existente.

Consultar los [tickets por fase de la evaluación del 16 de diciembre](tickets.md) para ver prioridades propuestas, dependencias, pruebas y descartes. Se mantiene la secuencia y los criterios de salida de esta tabla.

| Fase | Trabajo | Criterio para avanzar |
| --- | --- | --- |
| 0 · Consolidación | Visión, aprendizaje, auditoría, contratos propuestos, guía de aprobación y gobernanza | Documentos conectados y verificaciones del proyecto registradas. Sin modificación del runtime |
| 1 · Tiempo | Probar unidades, pulso, anacrusa, velocidad, transporte y ocurrencias con tiempo inyectado. Adaptar el reloj existente | Casos matemáticos del contrato reproducibles sin DOM ni audio real. Sin regresión en las cinco canciones ni avance dependiente de cuadros |
| 2 · Fundamentos | Espaciado, tipografía, color, foco, movimiento y composición horizontal | En la guía, con controles reales y datos poblados, el área musical sigue legible en los tamaños de referencia. Registrar aprobación |
| 3 · Escritura y técnica | Normalizar cuerdas y grafías, resolver grupos, silencios, ligaduras, digitación y colisiones | Casos de proyección exactos y glifos aprobados en aislamiento y conjunto |
| 4 · Player Lab | Reunir vistas, entrada, click, batería, huecos, bucles y escenarios simulados | Mismo evento y vuelta en cada proyección. Comparar posiciones programadas y observadas. Sin historial real |
| 5 · Transiciones | Variar etiquetas, ayudas y geometría con el transporte activo | Completar el guion visual, probar reducción de movimiento, obtener aprobación antes de llevarlo a la app |
| 6 · Aplicación y audio real | Integrar progresivamente el reproductor, captura, calibración y grabación opcional | Repetir pruebas de paisaje en práctica. Contrastar auriculares, altavoz, micrófono e interfaz. Medir falsos positivos del acompañamiento sin guitarra y evitar calificar entradas inciertas |
| 7 · Práctica adaptativa | Añadir evidencia contextual, repaso independiente y control del estudiante | Reproducir historiales de acierto asistido, recuperación, transferencia y dificultad específica. Mantener orden manual y datos existentes tras migración |
| 8 · Experiencias | Recorrido AUG, biblioteca doble, Jam, Concerts y oído progresivo | Tocar una pieza completa, revisarla opcionalmente y volver otro día para variarla sin asistencia obligatoria |

## Prioridad actual y trabajo de cierre

Primero, comprobar la práctica de principio a fin con una guitarra real. Empezar por F6-02 y revisar en la misma sesión la continuidad del sonido, la lectura y las transiciones pendientes de las [fases 2 a 6](../phase-2-6-validation.md). Resolver los fallos reproducibles antes de ampliar el producto.

**Song Builder para el usuario queda entre las últimas tareas, después de la fase 8**, cuando las experiencias principales estén completas y validadas. Se conserva My songs con sus datos y funciones actuales. Se aplazan el editor visual, la composición avanzada y la ampliación de importadores. La biblioteca de práctica de la fase 8 puede utilizar repertorio preparado.

El equipo puede corregir y preparar canciones para practicar. Limitar los cambios del modelo musical a problemas concretos de reproducción, notación o evaluación. No se requiere una migración general para continuar.

## Primera tarea de Fase 1

Escribir pruebas de caja negra sobre el reloj actual y una tabla con 3/4 y 6/8. A negra 60 ambos compases duran 3 s. En 3/4 los pulsos principales caen en 0, 1 y 2 s. En 6/8 agrupado 3+3 caen en 0 y 1,5 s. Verificar que cambiar el agrupamiento mantiene intactos los ataques escritos. Añadir el caso de cuadro omitido de 250 ms y cambio de velocidad. Separar pruebas de comportamiento existente de las que guían la implementación nueva. No integrar todavía el laboratorio en App.

## Iniciativa · Practice Lab — Unified Playlist System (`PL-PLAYLIST`)

Iniciativa transversal de cola y biblioteca unificadas para Practice Lab y `/` (estado compartido). No renumera las fases 0–8 ni duplica los tickets `F2-01`–`F8-01`; `Song Builder` sigue aplazado hasta después de la fase 8. Identificador reservado: `PL-PLAYLIST`, con sub-hitos `PL-P0`–`PL-P8`.

- **Estado actual:** `PL-P0`, `PL-P1` y `PL-P2` completados el 2026-12-23 (investigación, dominio `Playlist`, persistencia/migración e integración de reproducción desacoplada). `PL-P3` (barra principal) implementado el 2026-12-23, pendiente de aprobación visual humana. `PL-P4` (modal Queue) implementado, también pendiente de aprobación visual. `PL-P5` (Library) implementado según la referencia visual, pendiente de aprobación. `PL-P6` requiere autorización.
- **Objetivo:** sustituir la barra/modal heredada `Routine` (`Session.Queue`, `<dialog data-part="Routine">`) por una Playlist unificada de una sola fila con modal `Queue`/`Library`, identidad estable por entrada, artefactos heterogéneos y continuidad total de reproducción al mutar la cola.
- **Alcance:** estado de dominio `Playlist`, persistencia/migración desde `Routine` (`queueVersion`), integración segura con `PracticePlayer`/`PlaybackClock`, barra principal de una fila, modal nativo `Queue` + `Library`, catálogo unificado de artefactos, integración en tabs de práctica (`Scale`, `Chord`, `Song`) y ejemplos/aprobación en `StyleguideView.svelte`. Fuera de alcance: editor de canciones avanzado (`Song Builder`), telemetría, backend o cambios al router/harness.
- **Dependencias:**
  - `src/engine/practice-session.ts`, `src/engine/queue.ts`, `src/engine/types.ts`, `src/engine/electives.ts`, `src/engine/theory.ts`, `src/engine/srs.ts`.
  - `src/storage/db.ts` (`PersistedAppState`, `CURRENT_QUEUE_VERSION`, `idb` + mirror `localStorage`, export/import JSON v1).
  - `src/renderer/highway-songs.ts` (`HIGHWAY_SONGS`, `EM_STUDY`, `GESTURE_STUDY`, `VOICE_STUDY`, `COMMON_GROUND`, `exerciseSong`), `src/ui/styleguide-writing.ts` (`WRITING_STUDY`) y `src/ui/melodies.ts` (`personal` / `guitar-master.melodies.v1`).
  - `src/renderer/practice-player.ts` y `src/renderer/playback-clock.ts` (reloj y reproducción compartidos, ADR-012–ADR-014).
  - `src/ui/practice.ts` (`Lesson`/`Part`/`control`: `session`, `routine`, `upcoming`, `picker`, `transfer`).
  - `src/ui/practice-hints.ts` (gestión de Escape dentro de `<dialog open>`), `src/App.svelte` (estado compartido `/` y `/practice-lab`, además de cambios locales sin confirmar del modal de Settings que deben preservarse).
  - ADR-009 (tokens duales), ADR-010 (primitive-first + puerta en Styleguide) y `tests/ui-components.test.ts` (prohibición de hex fuera de `LEGACY_HEX_FILES`).
- **Especificación visual aprobada:** **Chromatic Ink — Refined** (referencia independiente `playlist-visual-reference.html`). Todos sus colores ya existen en `src/ui/styles/theme.css`; no requiere nuevos hex en `.svelte` ni en `src/renderer/`:
  - Semántica y superficies: `--bg-canvas`, `--bg-surface`, `--bg-elevated`, `--border-subtle`, `--color-primary` (botón `Playlist`, pestañas activas, botón `Add`), `--color-secondary` (`NOW`, categoría seleccionada), `--color-danger` (papelera `Clear` y acciones destructivas), `--text-primary`, `--text-muted`, `--color-neutral`.
  - Mapeo de categorías sobre tokens existentes: `Songs` → `--fret-degree-7`, `Scales` → `--fret-degree-5`, `Chords` → `--color-primary`, `Techniques` → `--color-tertiary`, `Rhythms` → `--fret-degree-2`, `Genres` → `--fret-degree-7`, `Ear training` → `--fret-tracked`, `Warm-ups` → `--text-muted`.
  - En `theme.css` solo se añadirán alias semánticos `var(--...)` si facilitan la lectura. Cualquier primitiva/variante nueva vive en `src/ui/components/` y se aprueba en `StyleguideView.svelte` antes de integrarse (ADR-010).
- **Criterios de aceptación funcionales:**
  1. Identidad única e inmutable por entrada (permite duplicados del mismo artefacto en la cola).
  2. Soporte heterogéneo: canciones (`HIGHWAY_SONGS` y estudios/melodías locales), escalas, acordes, técnicas, ritmos, géneros, entrenamiento auditivo y warm-ups (con configuración propia cuando corresponda).
  3. Migración sin pérdida desde `Routine` (`queue` en `guitar-master-db` / `guitar-master-v1` y JSON exportado), preservando colas vacías intencionales y estado por defecto vacío.
  4. Mutar la cola (añadir, reordenar, eliminar próximos, limpiar) nunca interrumpe la reproducción activa, el reconocimiento de entrada ni el estado de puntuación; progresión segura, fin al completar la última entrada y manejo explícito de limpieza durante reproducción.
  5. Barra principal de una fila: botón dorado `Playlist`, indicador `NOW` con tipo y nombre, chips próximos con icono/color de categoría, botón rojo de papelera con confirmación, drag-and-drop horizontal y desborde responsive (incluido paisaje móvil en `.lab`).
  6. Modal `<dialog>` nativo con pestañas doradas `Queue` y `Library`, iconos desnudos de búsqueda y cierre, fila actual, filas próximas con drag-and-drop vertical + controles accesibles arriba/abajo + eliminar, confirmación de vaciado, acciones `Add exercises` y `Done`.
  7. `Library`: catálogo unificado, accesos rápidos por categoría con iconos/colores, búsqueda, filtrado, filas de resultado, adición con soporte de duplicados y estados vacío / sin resultados.
  8. Integración compartida entre `Scale`, `Chord` y `Song` en Practice Lab (y `/`), reutilización de primitivas en producción y documentación interactiva en `StyleguideView.svelte`.
  9. Accesibilidad (teclado, foco restaurado, `aria-*`, `prefers-reduced-motion`), táctil, responsive, tema claro/oscuro y regresión verde.
- **Restricciones arquitectónicas:**
  - TypeScript estricto con `noUncheckedIndexedAccess` y Svelte 5 con runes (sin `export let`, `$:` ni `any` injustificado).
  - Cero reactividad Svelte por frame desde Canvas, `AudioWorklet` o Worker; `PlaybackClock` sigue siendo la única autoridad temporal.
  - Usar `<dialog>` nativo (patrón ya implementado en `Settings` en `src/App.svelte` con restauración de foco y `practice-hints.ts`).
  - Reutilizar primitivas existentes (`Button`, `EmptyState`, `SearchInput`, `Tabs`, `SettingsNav` como referencia) o crear primitivas dedicadas con tokens en `src/ui/components/`; no reutilizar `Dialog.svelte` sin adaptarlo porque usa `<div role="dialog">` fijo a 440 px en lugar de `<dialog>` nativo con top-layer.
  - Preservar cambios sin confirmar existentes del modal de Settings y no modificar `docs/test.md`, el harness ni el selector de modelos.
- **Hallazgos del repositorio que refinan el plan (evidencia `PL-P0`):**
  - `src/App.svelte` contiene ~158 coincidencias de cola/rutina/electivas, con `selectedIndex` acoplado simultáneamente a la edición de la cola y al ítem en reproducción.
  - **Riesgo crítico de continuidad:** `removeQueueItem` (`src/App.svelte:2456`) y `moveQueueItem` (`src/App.svelte:2465`) invocan `rebuildPass()` siempre, incluso al modificar ejercicios futuros. Además `completePass()` (`src/App.svelte:2090,2100`) lee `queue[selectedIndex]?.id`, y `advanceQueue()` (`src/App.svelte:2130`) excluye canciones (`!song`). `PL-P2` debe desacoplar la entrada activa en reproducción (ID/snapshot) de las mutaciones de cola.
  - **Catálogo actual fragmentado:** `QueueItem` (`src/engine/types.ts`) solo admite `"scale" | "chord"`. Las canciones (`HIGHWAY_SONGS`: 5 piezas + `EM_STUDY`, `GESTURE_STUDY`, `VOICE_STUDY`, `COMMON_GROUND`, `WRITING_STUDY` + `personal` en `src/ui/melodies.ts`) viven aparte, y `ELECTIVE_CATALOG` (`src/engine/electives.ts`) solo tiene 6 plantillas en 3 categorías (`Genres`, `Techniques`, `Ear Training`). No hay catálogo dedicado aún para `Rhythms` ni `Warm-ups` en `src/engine/`.
  - **Ocultación CSS en paisaje móvil:** `.lab .queue-overview :is(.current-exercise,.upcoming-queue){display:none}` (`src/App.svelte:3904`) oculta `NOW`/`UP NEXT` en pantallas `max-height: 540px` landscape; `PL-P3` debe definir un comportamiento compacto explícito para esa regla.
  - **Estilos legacy hex en `App.svelte`:** el modal actual `.routine-modal` (`src/App.svelte:3767–3772`) usa hex crudos (archivo dentro de `LEGACY_HEX_FILES`); los nuevos componentes de Playlist en `src/ui/components/` serán 100 % tokenizados.
  - **Cobertura actual:** solo `tests/queue.test.ts` (migración, hidratación, `appendQueueItem`/`getUpcomingExercises`) y `tests/practice-session.test.ts` (estado de sesión, selección, borrado). No existen pruebas para `movePracticeExercise`, reproducción durante mutación de cola, drag-and-drop ni UI de `Routine`.
  - **Styleguide actual:** tiene secciones `01` a `11` (`11` es `Settings`); Playlist ocupará una sección nueva `12` (`Playlist`) tras aprobar `PL-P6` o como puerta de aprobación en `PL-P3`–`PL-P6` según ADR-010.
- **Fases de implementación (`PL-P0`–`PL-P8`) y estado:**

| Sub-hito | Fase | Alcance principal | Estado |
| --- | --- | --- | --- |
| `PL-P0` | Investigación y planificación | Inventario de Routine, puntos de integración, primitivas, riesgos, cobertura y registro en roadmap | Completado (2026-12-23) |
| `PL-P1` | Base de dominio | Modelo unificado `Playlist` con identidad estable, artefactos heterogéneos, mutaciones puras, persistencia/migración desde `Routine` (`queueVersion`), comportamiento vacío/por defecto y pruebas de dominio | Completado (2026-12-23) |
| `PL-P2` | Integración de reproducción | Desacoplar mutaciones de Playlist de la ejecución activa (`PracticePlayer`, `completePass`, `advanceQueue`, `rebuildPass`), preservar continuidad/reconocimiento/puntuación, progresión segura, fin de cola, vaciado en reproducción y pruebas de regresión | Completado (2026-12-23) |
| `PL-P3` | Interfaz principal de Playlist | Botón dorado `Playlist`, layout de una fila, `NOW`, chips `UP NEXT`, papelera roja, drag-and-drop horizontal y desborde responsive (incluido landscape móvil `.lab`) | Implementado; falta aprobación visual |
| `PL-P4` | Modal Queue | `<dialog>` nativo con pestañas doradas `Queue`/`Library`, iconos Search/Close desnudos, fila actual, filas próximas, drag-and-drop vertical, controles accesibles, eliminación, confirmación de vaciado, `Add exercises` y `Done` | Implementado; falta aprobación visual |
| `PL-P5` | Library | Catálogo unificado (canciones, escalas, acordes, estudios, electivas y categorías faltantes `Rhythms`/`Warm-ups`), accesos rápidos con colores/iconos, búsqueda, filtros, filas de resultado, duplicados y estados vacío/sin resultados | Pendiente |
| `PL-P6` | Integración Practice Lab y Styleguide | Integrar `Scale`, `Chord` y `Song`, Playlist compartida entre pestañas, reutilización de componentes de producción, sección `12` en `StyleguideView.svelte` y consistencia visual | Pendiente |
| `PL-P7` | Aseguramiento de calidad | Accesibilidad, responsive, teclado, táctil, consistencia visual, regresiones, reconciliación documental y `bun run verify --build` | Pendiente |
| `PL-P8` | Revisión arquitectónica final | Inspección independiente completa, verificación de continuidad/persistencia/migración/criterios visuales y funcionales, simplificación, actualización final del roadmap e informe de aceptación | Pendiente |

- **Verificación requerida:** `bun run verify` al cerrar cada fase de código y `bun run verify --build` al cerrar `PL-P2` (toca reproducción/renderer), `PL-P7` y `PL-P8`; pruebas focalizadas de dominio/regresión en `tests/`; revisión visual en navegador para `PL-P3`–`PL-P7` (especialmente Styleguide, escritorio y móvil horizontal/vertical, tema oscuro/claro) con aprobación humana explícita antes de dar por cerrada la integración visual.
- **Trabajo restante:** ejecutar `PL-P3` a `PL-P8`, cada una bajo autorización explícita del usuario.

## Investigación independiente

Explorar TAB textual, formatos estructurados, MIDI, MusicXML y transcripción asistida por modelos. Comparar con un pasaje de referencia autorizado. Registrar información preservada, perdida, inferida y corregible sobre ritmo, altura, voces, cuerdas y técnicas. Acordes estimados no determinan un arreglo. Ningún formato, proveedor, editor avanzado ni servicio de subida se considera elegido.
