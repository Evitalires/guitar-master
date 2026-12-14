<script lang="ts">
import { chromaticSteps } from "../../engine/harmony";
import { pitchClassName } from "../../engine/notation";
import type { AccidentalPreference } from "../../engine/notation";

interface Props {
  rootPitchClass?: number;
  selectedPitchClass?: number;
  prefer?: AccidentalPreference;
  ariaLabel?: string;
  onSelect?: (pitchClass: number) => void;
}

let {
  rootPitchClass = 0,
  selectedPitchClass,
  prefer = "sharp",
  ariaLabel = "Chromatic wheel",
  onSelect,
}: Props = $props();

const positions = $derived(
  chromaticSteps(prefer).map((step, index) => {
    const angle = ((-90 + index * 30) * Math.PI) / 180;
    return {
      ...step,
      left: 50 + Math.cos(angle) * 40,
      top: 50 + Math.sin(angle) * 40,
    };
  }),
);

const rootName = $derived(pitchClassName(rootPitchClass, prefer));

/** Half steps between B–C and E–F have no black key; mark them with a ½. */
const halfStepMarks = $derived(
  positions
    .filter((position) => position.naturalHalfStepAfter)
    .map((position) => {
      const angle = ((-90 + (position.semitones + 0.5) * 30) * Math.PI) / 180;
      const next = positions[(position.semitones + 1) % 12];
      return {
        id: position.pitchClass,
        label: `${position.name}–${next?.name ?? ""}`,
        left: 50 + Math.cos(angle) * 29,
        top: 50 + Math.sin(angle) * 29,
      };
    }),
);
</script>

<div class="wheel" role="group" aria-label={ariaLabel}>
  <svg class="ring" viewBox="0 0 100 100" aria-hidden="true">
    <circle class="rim" cx="50" cy="50" r="47" />
    {#each positions as position (position.pitchClass)}
      <line
        class="spoke"
        class:natural={position.natural}
        x1="50"
        y1="50"
        x2={position.left}
        y2={position.top}
      />
    {/each}
    {#each halfStepMarks as mark (mark.id)}
      <text
        class="half-step"
        x={mark.left}
        y={mark.top + 2.2}
        text-anchor="middle"
      >
        <title>{mark.label} is a natural half step with no black key</title>
        ½
      </text>
    {/each}
    <circle class="hub-ring" cx="50" cy="50" r="15" />
  </svg>

  {#each positions as position (position.pitchClass)}
    <button
      type="button"
      class="step"
      class:natural={position.natural}
      class:root={position.pitchClass === rootPitchClass}
      class:selected={position.pitchClass === selectedPitchClass}
      style={`left:${position.left}%;top:${position.top}%`}
      aria-pressed={position.pitchClass === selectedPitchClass}
      aria-label={`${position.name}${position.pitchClass === rootPitchClass ? " root" : ""}`}
      onclick={() => onSelect?.(position.pitchClass)}
    >
      {position.name}
    </button>
  {/each}

  <div class="hub" aria-hidden="true">
    <span>Root</span>
    <strong>{rootName}</strong>
  </div>
</div>

<style>
  .wheel {
    position: relative;
    width: min(100%, 320px);
    aspect-ratio: 1;
    margin: 0 auto;
  }

  .ring {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  .rim {
    fill: var(--bg-canvas);
    stroke: var(--border-subtle);
    stroke-width: 1;
  }

  .spoke {
    stroke: var(--border-subtle);
    stroke-width: 0.7;
  }

  .spoke.natural {
    stroke: var(--color-primary);
    stroke-opacity: 0.22;
  }

  .half-step {
    fill: var(--color-secondary);
    font-family: var(--font-mono);
    font-size: 7px;
    font-weight: 600;
  }

  .hub-ring {
    fill: var(--bg-surface);
    stroke: var(--border-subtle);
    stroke-width: 1;
  }

  .step {
    position: absolute;
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    padding: 0;
    border: 1px solid var(--border-subtle);
    border-radius: 50%;
    transform: translate(-50%, -50%);
    background: var(--bg-surface);
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 600;
    cursor: pointer;
    transition:
      border-color 140ms ease,
      background-color 140ms ease;
  }

  .step.natural {
    color: var(--text-primary);
  }

  .step:hover {
    border-color: var(--color-primary);
  }

  .step:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }

  .step.root {
    border-color: var(--color-primary);
    color: var(--color-primary);
  }

  .step.selected {
    background: var(--color-primary);
    border-color: var(--color-primary);
    color: var(--bg-canvas);
  }

  .hub {
    position: absolute;
    top: 50%;
    left: 50%;
    display: grid;
    gap: 2px;
    place-items: center;
    transform: translate(-50%, -50%);
    text-align: center;
  }

  .hub span {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 8px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  .hub strong {
    color: var(--color-primary);
    font-family: var(--font-display);
    font-size: 22px;
    line-height: 1;
  }
</style>
