# Ejemplos "Golden Output" (`docs/examples.md`)

Este documento define el estándar de **código** y **formato de respuesta** exigido en **Guitar Master**. Sirve como referencia para mantener TypeScript estricto, arquitectura desacoplada y comunicación verificable.

---

## Ejemplo 1: Motor Musical Puro (`src/engine/`) + Test Unitario (`tests/`)

### Entrada (Solicitud)
> Implementa la conversión de frecuencia en Hz a nota MIDI y desviación en cents (respecto a `A4 = 440 Hz`), más sus tests unitarios en `bun test`.

### Salida Esperada (Código)

```ts
// src/engine/pitch-math.ts

export interface PitchReading {
  readonly midi: number;
  readonly nearestMidi: number;
  readonly pitchClass: number;
  readonly cents: number;
}

const A4_HZ = 440;
const A4_MIDI = 69;

/** Converts a positive frequency in Hz to MIDI note and cent deviation. */
export function frequencyToPitchReading(hz: number): PitchReading | null {
  if (!Number.isFinite(hz) || hz <= 0) {
    return null;
  }

  const midi = A4_MIDI + 12 * Math.log2(hz / A4_HZ);
  const nearestMidi = Math.round(midi);
  const cents = Math.round((midi - nearestMidi) * 100);
  const pitchClass = ((nearestMidi % 12) + 12) % 12;

  return { midi, nearestMidi, pitchClass, cents };
}
```

```ts
// tests/pitch-math.test.ts
import { describe, expect, it } from "bun:test";
import { frequencyToPitchReading } from "../src/engine/pitch-math";

describe("frequencyToPitchReading", () => {
  it("maps A4 (440 Hz) to MIDI 69 with 0 cents", () => {
    const reading = frequencyToPitchReading(440);
    expect(reading).toEqual({
      midi: 69,
      nearestMidi: 69,
      pitchClass: 9,
      cents: 0,
    });
  });

  it("maps E2 (82.41 Hz) to MIDI 40 with slight cent precision", () => {
    const reading = frequencyToPitchReading(82.41);
    expect(reading?.nearestMidi).toBe(40);
    expect(reading?.pitchClass).toBe(4);
    expect(Math.abs(reading?.cents ?? 99)).toBeLessThanOrEqual(1);
  });

  it("returns null for invalid or non-positive frequencies", () => {
    expect(frequencyToPitchReading(0)).toBeNull();
    expect(frequencyToPitchReading(-110)).toBeNull();
    expect(frequencyToPitchReading(Number.NaN)).toBeNull();
  });
});
```

### Por qué es "Golden Output"
- **Cero `any`, tipos estrictos y guardas explícitas:** Maneja `<= 0` y `NaN` con *early return*.
- **Puro y testeable:** Sin dependencias de `AudioContext` ni DOM; `bun test` lo valida en milisegundos.
- **Docstring conciso:** Explica el contrato sin comentarios redundantes línea por línea.

---

## Ejemplo 2: Componente Svelte 5 (Runes) + Formato de Respuesta del Agente

### Entrada (Solicitud)
> Crea el componente de indicador de estado del micrófono en Svelte 5 usando Runes y repórtame el resultado de las verificaciones.

### Salida Esperada (Código)

```svelte
<!-- src/ui/components/MicButton.svelte -->
<script lang="ts">
  interface Props {
    active: boolean;
    calibrating: boolean;
    onToggle: () => void;
  }

  let { active, calibrating, onToggle }: Props = $props();

  let label = $derived(
    calibrating ? "Calibrating..." : active ? "Mic On" : "Mic",
  );
</script>

<button
  type="button"
  class:on={active}
  aria-pressed={active}
  disabled={calibrating}
  onclick={onToggle}
>
  {label}
</button>
```

### Salida Esperada (Respuesta del Agente)

> Implementado el botón de micrófono con Svelte 5 Runes:
> - **[MicButton.svelte](file:///c:/Users/Jair/IdeaProjects/Guitar%20Master/src/ui/components/MicButton.svelte):** Usa `$props()` y `$derived()` sin sintaxis legacy de Svelte 4, manteniendo la lógica de audio fuera del componente.
>
> **Verificación ejecutada:**
> - `bunx tsc --noEmit`: sin errores.
> - `bunx svelte-check`: 0 errores, 0 advertencias.
> - `bunx biome check .`: aprobado.
> - `bun test`: 3/3 tests aprobados en `tests/pitch-math.test.ts`.

### Por qué es "Golden Output"
- **Svelte 5 estricto:** Usa `$props()`, `$derived()` y `onclick={onToggle}` (sin `export let`, `$:`, ni `on:click`).
- **Desacoplamiento:** El componente solo refleja estado UI y delega la captura real al módulo `src/audio/`.
- **Respuesta honesta y verificable:** Enlaces `file:///` clicables y reporte exacto de los comandos ejecutados después de la última edición.
