<script lang="ts">
import { noteLabels } from "../../engine/notation";
import type { AccidentalPreference } from "../../engine/notation";
import type { LabelMode } from "../../engine/types";

interface Props {
  pitchClass: number;
  rootPitchClass?: number;
  fret?: number;
  active: LabelMode;
  prefer?: AccidentalPreference;
  onSelect?: (mode: LabelMode) => void;
}

let {
  pitchClass,
  rootPitchClass = 0,
  fret,
  active,
  prefer = "sharp",
  onSelect,
}: Props = $props();

const labels = $derived(noteLabels(pitchClass, rootPitchClass, fret, prefer));

const modes: readonly { id: LabelMode; name: string }[] = [
  { id: "letter", name: "Letter" },
  { id: "int", name: "Number" },
  { id: "sol", name: "Solfege" },
  { id: "fret", name: "Fret" },
  { id: "none", name: "Hidden" },
];

const valueFor = $derived<Record<LabelMode, string>>({
  letter: labels.letter,
  int: labels.integer,
  sol: labels.solfege,
  fret: labels.fret,
  none: "·",
});
</script>

<div class="translator" role="group" aria-label="Musical number translator">
  {#each modes as mode (mode.id)}
    <button
      type="button"
      class="mode"
      class:active={active === mode.id}
      aria-pressed={active === mode.id}
      onclick={() => onSelect?.(mode.id)}
    >
      <span class="value">{valueFor[mode.id]}</span>
      <span class="name">{mode.name}</span>
    </button>
  {/each}
</div>

<style>
  .translator {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 8px;
  }

  .mode {
    display: grid;
    gap: 3px;
    padding: 10px 6px;
    border: 1px solid var(--border-subtle);
    border-radius: 10px;
    background: var(--bg-canvas);
    color: var(--text-primary);
    font-family: var(--font-body);
    cursor: pointer;
    transition:
      border-color 140ms ease,
      background-color 140ms ease;
  }

  .mode:hover {
    border-color: var(--color-primary);
  }

  .mode:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }

  .mode.active {
    border-color: var(--color-primary);
    background: var(--bg-elevated);
    box-shadow: inset 0 -2px 0 var(--color-primary);
  }

  .value {
    font-family: var(--font-mono);
    font-size: 17px;
    font-weight: 600;
    line-height: 1;
  }

  .mode.active .value {
    color: var(--color-primary);
  }

  .name {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 8px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }
</style>
