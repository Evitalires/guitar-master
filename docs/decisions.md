# Decisiones de Arquitectura y Producto (`docs/decisions.md`)

Resumen consolidado del stack tecnológico elegido, las alternativas descartadas y las restricciones técnicas innegociables para **Guitar Master** (`ADR-001` a `ADR-008`).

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
