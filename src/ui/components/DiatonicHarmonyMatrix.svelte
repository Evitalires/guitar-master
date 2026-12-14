<script lang="ts">
import { diatonicHarmony } from "../../engine/harmony";
import type { AccidentalPreference } from "../../engine/notation";
import { pitchClassName } from "../../engine/notation";

interface Props {
  keyPitchClass?: number;
  prefer?: AccidentalPreference;
  activeDegree?: number;
  ariaLabel?: string;
  onSelect?: (degree: number) => void;
}

let {
  keyPitchClass = 0,
  prefer = "sharp",
  activeDegree,
  ariaLabel = "Diatonic harmony matrix",
  onSelect,
}: Props = $props();

const chords = $derived(diatonicHarmony(keyPitchClass, prefer));

function triadLabel(chord: (typeof chords)[number]): string {
  return chord.triadPitchClasses
    .map((pitchClass) => pitchClassName(pitchClass, prefer))
    .join(" · ");
}
</script>

<div class="matrix" role="group" aria-label={ariaLabel}>
  {#each chords as chord (chord.degree)}
    <button
      type="button"
      class="chord function-{chord.harmonicFunction.toLowerCase()}"
      class:active={activeDegree === chord.degree}
      aria-pressed={activeDegree === chord.degree}
      onclick={() => onSelect?.(chord.degree)}
    >
      <span class="top">
        <span class="roman">{chord.roman}</span>
        <span class="function">{chord.degreeName}</span>
      </span>
      <span class="name">{chord.name}</span>
      <span class="mode">{chord.mode}</span>
      <span class="triad">{triadLabel(chord)}</span>
    </button>
  {/each}
</div>

<style>
  .matrix {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(122px, 1fr));
    gap: 8px;
  }

  .chord {
    display: grid;
    gap: 5px;
    padding: 10px 11px;
    border: 1px solid var(--border-subtle);
    border-left-width: 3px;
    border-radius: 10px;
    background: var(--bg-canvas);
    color: var(--text-primary);
    font-family: var(--font-body);
    text-align: left;
    cursor: pointer;
    transition:
      border-color 140ms ease,
      background-color 140ms ease;
  }

  .chord:hover,
  .chord:focus-visible {
    border-color: var(--color-primary);
    outline: none;
  }

  .chord.active {
    background: var(--bg-elevated);
    border-color: var(--color-primary);
  }

  .function-tonic {
    border-left-color: var(--color-primary);
  }

  .function-subdominant {
    border-left-color: var(--color-secondary);
  }

  .function-dominant {
    border-left-color: var(--color-tertiary);
  }

  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .roman {
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 600;
  }

  .function {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 7px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  .name {
    font-family: var(--font-display);
    font-size: 17px;
    line-height: 1;
  }

  .mode {
    color: var(--text-muted);
    font-size: 9px;
    line-height: 1.25;
  }

  .triad {
    color: var(--color-secondary);
    font-family: var(--font-mono);
    font-size: 9px;
  }
</style>
