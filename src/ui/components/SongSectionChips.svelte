<script lang="ts">
import type { SongSection } from "./types";

interface Props {
  sections: readonly SongSection[];
  activeId?: string;
  ariaLabel?: string;
  onSelect?: (id: string) => void;
}

let {
  sections,
  activeId,
  ariaLabel = "Song sections",
  onSelect,
}: Props = $props();
</script>

<div class="sections" role="group" aria-label={ariaLabel}>
  {#each sections as section (section.id)}
    <button
      type="button"
      class="chip {section.kind}"
      class:active={activeId === section.id}
      style={`--span:${section.beats}`}
      aria-pressed={activeId === section.id}
      onclick={() => onSelect?.(section.id)}
    >
      <span class="chip-label">{section.label}</span>
      <span class="chip-beats">{section.beats}b</span>
    </button>
  {/each}
</div>

<style>
  .sections {
    display: flex;
    gap: 4px;
    min-width: 0;
  }

  .chip {
    --chip-tone: var(--text-muted);
    display: grid;
    flex: var(--span) 1 0;
    gap: 3px;
    min-width: 0;
    padding: 7px 6px;
    border: 1px solid
      color-mix(in srgb, var(--chip-tone) 40%, var(--border-subtle));
    border-radius: 8px;
    background: color-mix(in srgb, var(--chip-tone) 12%, var(--bg-surface));
    color: var(--chip-tone);
    text-align: left;
    cursor: pointer;
    transition:
      border-color 140ms ease,
      background-color 140ms ease,
      transform 140ms ease;
  }

  .chip:hover,
  .chip:focus-visible {
    border-color: var(--chip-tone);
    outline: none;
  }

  .chip.active {
    background: color-mix(in srgb, var(--chip-tone) 26%, var(--bg-elevated));
    box-shadow: 0 0 0 1px var(--chip-tone);
    transform: translateY(-1px);
  }

  .chip-label {
    overflow: hidden;
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.03em;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .chip-beats {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 7px;
  }

  .chip.intro {
    --chip-tone: var(--text-muted);
  }

  .chip.verse {
    --chip-tone: var(--fret-degree-6);
  }

  .chip.pre-chorus {
    --chip-tone: var(--fret-degree-5);
  }

  .chip.chorus {
    --chip-tone: var(--color-primary);
  }

  .chip.bridge {
    --chip-tone: var(--color-tertiary);
  }

  .chip.solo {
    --chip-tone: var(--color-secondary);
  }

  @media (prefers-reduced-motion: reduce) {
    .chip {
      transition: none;
    }

    .chip.active {
      transform: none;
    }
  }
</style>
