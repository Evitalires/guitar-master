# AGENTS.md — Guitar Practice Lab

Web app de audio en tiempo real (Web Audio API), TypeScript estricto y renderizado a 60fps.

## Regla de Jerarquía y Gobernanza

1. **Prioridad absoluta:** Sigue siempre las reglas de este archivo (`AGENTS.md`).
2. **Segunda prioridad:** Consulta `docs/decisions.md` para decisiones técnicas y de producto.
3. **Detención obligatoria:** Si detectas una contradicción con las ideas centrales o entre documentos, **detente y pide feedback al usuario** antes de escribir código o modificar arquitectura.
4. **Restricciones de ejecución:** Respeta estrictamente los niveles y bloqueos definidos en `docs/permissions.md` (incluyendo el bloqueo de edición de `docs/test.md`).
5. **Web Best Practices:** Consulta la skill/plugin **Modern Web Guidance** (`modern-web-guidance-plugin`) cuando implementes APIs web modernas, CSS, rendimiento o accesibilidad.

## Stack Validado

- **Runtime / Tests / Paquetes:** Bun (`bun install`, `bun test`)
- **Bundler / Dev Server:** Vite (`runes: true` en Svelte 5)
- **Frontend UI:** Svelte 5 (Runes) + TypeScript estricto (`strict: true`, `noUncheckedIndexedAccess: true`)
- **Linter / Formatter:** Biome
- **Audio & DSP:** `AudioWorklet` + Web Worker en TypeScript puro (`SharedArrayBuffer` / Ring Buffer)
- **Renderizado Timeline:** Híbrido — Canvas 2D (60fps) + SVG/DOM estático
- **Persistencia:** Local-first con `IndexedDB` (`idb`)
- **CI/CD:** GitHub Actions + Cloudflare Pages (headers COOP/COEP para `SharedArrayBuffer`)

## Estructura Base del Proyecto

```text
.
├── AGENTS.md                 # Reglas raíz y enrutamiento (máx. 100 líneas)
├── docs/                     # Documentación técnica y gobernanza
│   ├── decisions.md          # Decisiones de arquitectura y producto (ADR)
│   ├── permissions.md        # Niveles de permisos y archivos bloqueados
│   └── test.md               # Especificación de pruebas (bloqueado en ejecución)
├── public/
│   └── _headers              # Headers COOP/COEP para Cloudflare Pages
├── src/
│   ├── audio/                # AudioContext, AudioWorkletProcessor y captura mic
│   ├── workers/              # Web Workers de DSP (pitch monofónico/polifónico)
│   ├── engine/               # Motor musical, teoría y repetición espaciada (TS puro)
│   ├── renderer/             # Loop 60fps en Canvas 2D (desacoplado de Svelte)
│   ├── storage/              # Esquema, migraciones y repositorios IndexedDB
│   └── ui/                   # Componentes Svelte 5 (Runes) y SVG estáticos
└── tests/                    # Tests unitarios rápidos con `bun test`
```

## Comandos Rápidos

| Acción | Comando | Propósito |
| :--- | :--- | :--- |
| **Setup** | `bun install` | Instalar dependencias |
| **Dev** | `bun --bun run dev` | Servidor de desarrollo Vite |
| **Test** | `bun test` | Tests unitarios (motor musical, DSP y SRS) |
| **Check** | `bunx tsc --noEmit && bunx svelte-check && bunx biome check .` | Tipos estrictos, Svelte 5 y lint/formato |
| **Build** | `bun run build` | Build de producción en `dist/` |

## Enrutamiento hacia `docs/`

| Documento | Cuándo consultarlo | Estado |
| :--- | :--- | :--- |
| [docs/decisions.md](docs/decisions.md) | Antes de proponer cambios de arquitectura, stack o algoritmos | Activo |
| [docs/examples.md](docs/examples.md) | Estándar "Golden Output" de código y respuestas | Activo |
| [docs/sdd.md](docs/sdd.md) | Especificación funcional y de producto (SDD v1.2 alineado) | Activo |
| [docs/AUG_theory_musical.pdf](docs/AUG_theory_musical.pdf) | Referencia de teoría musical para atomizar lecciones | Activo |
| [docs/permissions.md](docs/permissions.md) | Antes de ejecutar comandos o editar archivos sensibles | Activo |
| [docs/test.md](docs/test.md) | Para consultar criterios de prueba y validación | **Solo lectura en ejecución** |
| [docs/lessons.md](docs/lessons.md) | Tras cualquier fallo o aprendizaje técnico (plantilla 3 puntos) | Activo |
| [docs/progress.md](docs/progress.md) | Al completar tareas, cambiar de fase o detectar bloqueos | Activo |

## Nice to Have (Futuro)

- **Pitch polifónico avanzado (WASM):** Migrar el interior del Web Worker de DSP a Rust/WASM para soportar algoritmos pesados como **NMF** (*Non-negative Matrix Factorization*) o **redes neuronales ligeras**, manteniendo intacto el contrato de entrada/salida con el `AudioWorklet` y la UI.
