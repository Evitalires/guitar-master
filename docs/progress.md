# Estado y Progreso del Proyecto (`docs/progress.md`)

Seguimiento vivo de fases, verificaciones en verde y bloqueos en el pipeline de **Guitar Master**.

---

## Trabajo Terminado (Tests en Verde)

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

---

## Tarea en Curso

- **Fase 5 (Interfaz Svelte 5 Runes) — Implementación conectada; validación de sesión pendiente.**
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
  - El tablero queda anclado a la altura visible de la ventana; el carril de práctica toma el espacio disponible y el canvas ajusta su alto al contenedor. Se quitó el desbordamiento horizontal del selector y se añadió padding a la barra de selector y Routine. Revisado en navegador a 1280×720: todos los controles visibles y sin scroll de página.
  - Se unificaron Routine, Now y Up Next bajo `PracticeSessionState`; picker, electivas, hidratación, selección y borrado actualizan el mismo estado. Se añadió `tests/practice-session.test.ts` sin modificar los tests existentes. Verificado: 39/39 tests, TypeScript, Svelte, Biome y build aprobados; la vista activa se contrastó en navegador.
  - Se eliminaron los prefijos `Q:0x` de las fichas en Up Next; los nombres y la selección del ejercicio siguen igual.
  - Se corrigió la carga de rutinas antiguas: la migración de una sola vez reconoce también la lista de ocho ejercicios que aparecía en Routine, y una adición hecha mientras carga el estado ya no se sobrescribe. La vista modal, Now y Up Next siguen derivadas de la misma cola.
  - Verificación de esta corrección: `bun test` (35/35), `bunx tsc --noEmit`, `bunx svelte-check` (0 errores/advertencias), `bunx biome check` en los archivos modificados y `bun run build` aprobados. La validación interactiva en navegador sigue pendiente.
  - Verificado tras esta corrección: `bunx tsc --noEmit`, `bunx svelte-check` (0 errores/advertencias), `bunx biome check src/App.svelte src/storage/db.ts` y `bun run build` aprobados; no se ejecutaron pruebas unitarias.
  - Se quitó la sección de bienvenida “Find your flow” del tablero y del catálogo de elementos reordenables.
  - Integración con `src/engine/`, `src/audio/`, `src/renderer/` y `src/storage/`; accesibilidad de teclado y preferencias de tema incluidas.
  - Verificado tras esta edición: `bunx tsc --noEmit`, `bunx svelte-check` (0 errores/advertencias), `bunx biome check src/App.svelte` y `bun run build` aprobados.
  - Verificación de la cola: `bun test` (33/33), `bunx tsc --noEmit`, `bunx svelte-check` (0 errores/advertencias), `bunx biome check` sobre los archivos modificados y `bun run build` aprobados. La prueba interactiva en navegador sigue pendiente.
  - Se mejoró el feedback al tocar notas: el canvas muestra ON TIME, EARLY o LATE con el desfase firmado en milisegundos; la posición del hit también conserva el color del resultado. El panel de micrófono ahora muestra nivel de entrada de 0 a 10, claridad de pitch cuando se detecta una nota y un pulso animado al recibir sonido. El nivel se actualiza hasta 20 veces por segundo desde los análisis del worker, incluso debajo del umbral que filtra notas para puntuación; la animación respeta `prefers-reduced-motion`. Verificado con TypeScript, Svelte, Biome, build y navegador; no se habilitó la captura real del micrófono.
  - El control del micrófono se compactó en un botón de icono único junto a un termómetro vertical. El tubo muestra la claridad del pitch cuando hay una nota y el nivel de entrada mientras espera detección; el botón conserva el pulso de entrada y el nivel exacto queda disponible para accesibilidad y tooltip.

---

## Bloqueos en el Pipeline

*(Ningún bloqueo activo).*
