<script lang="ts">
import Button from "./Button.svelte";
import type { EarOption } from "./types";

interface Props {
  prompt: string;
  options: readonly EarOption[];
  correctId: string;
  hint?: string;
  playLabel?: string;
  ariaLabel?: string;
  onPlay?: () => void;
  onAnswer?: (id: string, correct: boolean) => void;
}

let {
  prompt,
  options,
  correctId,
  hint,
  playLabel = "Play phrase",
  ariaLabel = "Ear training prompt",
  onPlay,
  onAnswer,
}: Props = $props();

let selected = $state<string | null>(null);
const answered = $derived(selected !== null);
const correct = $derived(selected === correctId);

function choose(id: string): void {
  if (answered) {
    return;
  }
  selected = id;
  onAnswer?.(id, id === correctId);
}

function reset(): void {
  selected = null;
}
</script>

<div class="ear-card" role="group" aria-label={ariaLabel}>
  <div class="head">
    <span class="kicker">Ear training</span>
    {#if hint}<span class="hint">{hint}</span>{/if}
  </div>

  <p class="prompt">{prompt}</p>

  {#if onPlay}
    <div class="play">
      <Button variant="outlined" onclick={onPlay}>{playLabel}</Button>
    </div>
  {/if}

  <div class="options">
    {#each options as option (option.id)}
      {@const state = !answered
        ? "idle"
        : option.id === correctId
          ? "correct"
          : option.id === selected
            ? "wrong"
            : "idle"}
      <button
        type="button"
        class="option {state}"
        disabled={answered}
        aria-pressed={selected === option.id}
        onclick={() => choose(option.id)}
      >
        {option.label}
      </button>
    {/each}
  </div>

  {#if answered}
    <p class="feedback" class:correct>
      {correct ? "Correct" : `Not quite — it was ${correctId}`}
    </p>
    <Button variant="outlined" onclick={reset}>Try again</Button>
  {/if}
</div>

<style>
  .ear-card {
    display: grid;
    gap: 12px;
    padding: 14px;
    border: 1px solid var(--border-subtle);
    border-radius: 14px;
    background: var(--bg-canvas);
  }

  .head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
  }

  .kicker,
  .hint {
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }

  .kicker {
    color: var(--text-muted);
  }

  .hint {
    color: var(--color-tertiary);
    letter-spacing: 0.04em;
    text-transform: none;
  }

  .prompt {
    margin: 0;
    font-family: var(--font-display);
    font-size: 16px;
    line-height: 1.35;
  }

  .options {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(70px, 1fr));
    gap: 8px;
  }

  .play {
    justify-self: start;
  }

  .option {
    padding: 10px 8px;
    border: 1px solid var(--border-subtle);
    border-radius: 10px;
    background: var(--bg-surface);
    color: var(--text-primary);
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition:
      border-color 140ms ease,
      background-color 140ms ease;
  }

  .option:hover:not(:disabled) {
    border-color: var(--color-primary);
  }

  .option:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }

  .option:disabled {
    cursor: default;
  }

  .option.correct {
    border-color: var(--color-secondary);
    background: color-mix(in srgb, var(--color-secondary) 18%, var(--bg-surface));
    color: var(--color-secondary);
  }

  .option.wrong {
    border-color: var(--color-danger);
    background: color-mix(in srgb, var(--color-danger) 18%, var(--bg-surface));
    color: var(--color-danger);
  }

  .feedback {
    margin: 0;
    color: var(--color-danger);
    font-family: var(--font-mono);
    font-size: 10px;
  }

  .feedback.correct {
    color: var(--color-secondary);
  }
</style>
