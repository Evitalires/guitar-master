# Criterios de Prueba y Definition of Done (`docs/test.md`)

> **Estado:** Archivo de referencia de **solo lectura durante la ejecución** (ver [docs/permissions.md](permissions.md)).

---

## 1. Definition of Done (DoD)

Ninguna tarea o fase se considera terminada hasta cumplir **todos** los puntos aplicables:

1. **Tipos y Lint (Obligatorio en todo cambio):**
   - `bunx tsc --noEmit` → 0 errores (`strict: true`, `noUncheckedIndexedAccess: true`).
   - `bunx svelte-check` → 0 errores, 0 advertencias de sintaxis Svelte 5 (`runes: true`).
   - `bunx biome check .` → 0 errores de formato o lint.
2. **Pruebas Unitarias (`bun test` — Obligatorio en `src/engine/` y lógica pura):**
   - Todos los tests unitarios pasan al 100% sin tests omitidos ni aserciones relajadas:
     - Matemática de pitch (`Hz` → MIDI / cents / pitch class) y ortografía enarmónica.
     - Generación de escalas, acordes, modos de scaffolding (1–3) y colas aleatorias.
     - Tolerancias de evaluación (ventanas `along` / `wait`, chroma matching polifónico, estrellas y auto-level-up).
     - Algoritmo de repetición espaciada (SRS: `masteryScore`, intervalos, `dueDate` y badge `DUE`).
3. **Build de Producción (Obligatorio al cerrar fase):**
   - `bun run build` genera `dist/` sin errores, emitiendo correctamente los chunks de `AudioWorklet` y Web Worker.
4. **Cumplimiento de UI y Design System (Obligatorio en todo cambio de UI):**
   - **Cero literales hex** en `src/ui/components/` y en las vistas de feature (`.svelte`). Los colores provienen solo de `theme.css` (`var(--token)`) o, en Canvas 2D, de `src/renderer/palette.ts` (`PALETTE.*`).
   - `src/ui/StyleguideView.svelte` incluye y demuestra **todas** las primitivas exportadas por `src/ui/components/`, con sus variantes y estados; los cambios de props/variantes se reflejan en el styleguide en la misma tarea.
   - Pasan `bunx svelte-check`, `bunx biome check .` y `bun test` (incluyendo `tests/ui-components.test.ts` y `tests/palette.test.ts`).
5. **Pruebas End-to-End (E2E) Obligatorias (por flujo principal en navegador):**
   - **Arranque y aislamiento:** La app carga sin errores de consola y con `crossOriginIsolated === true` (headers COOP/COEP activos para `SharedArrayBuffer`).
   - **Playback y Timeline 60fps:** `Play`, `Count-in`, `Click`, `Loop`, `Reset`, `Speed (25%–200%)`, `Play along` vs `Wait mode`, tap sobre notas/acordes y scrub en el timeline roll funcionan sin congelar la UI.
   - **Audio & Micrófono:** Calibración de 2s, detección monofónica (MPM) y polifónica (FFT Chroma) en Web Worker sin bloquear el renderizado.
   - **Persistencia Local-First:** Recargar la página conserva `bestScores`, `speed`, `practiceQueue` y estado SRS en `IndexedDB`.

---

## 2. Cortafuegos de 2 Intentos Máximos ante Fallos

Si una prueba, build o verificación falla durante la implementación:

1. **Intento 1:** Diagnosticar la causa raíz con los logs reales y aplicar una corrección limpia. Re-ejecutar la verificación.
2. **Intento 2:** Si vuelve a fallar el mismo problema, re-evaluar el supuesto (sin parches ni workarounds) y aplicar un segundo intento fundamentado. Re-ejecutar la verificación.
3. **Disparo del Cortafuegos (tras 2 fallos):**
   - **Detenerse inmediatamente** (no entrar en bucles de prueba y error).
   - Registrar el bloqueo en [docs/progress.md](progress.md) y, si aplica, la lección preliminar en [docs/lessons.md](lessons.md).
   - Reportar al usuario el error exacto, qué se intentó en ambos intentos y qué decisión se necesita para desbloquearlo.
