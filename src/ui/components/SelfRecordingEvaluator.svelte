<script lang="ts">
import type { RecordingChecklistItem } from "./types";

interface Props {
  title?: string;
  takeLabel?: string;
  status?: "idle" | "recording" | "review";
  checklist: readonly RecordingChecklistItem[];
  ariaLabel?: string;
}

let {
  title = "Take self-evaluation",
  takeLabel = "Take 03",
  status = "review",
  checklist,
  ariaLabel = "Self-recording evaluator (preview only)",
}: Props = $props();

const WAVE = [18, 34, 52, 30, 66, 44, 72, 38, 58, 26, 48, 62, 36, 54, 22, 40];
const checkedCount = $derived(checklist.filter((item) => item.checked).length);
</script>

<div class="recorder" role="group" aria-label={ariaLabel}>
  <div class="head">
    <div>
      <span class="kicker">Mock · Phase 2</span>
      <h4>{title}</h4>
    </div>
    <span class="status {status}">{status}</span>
  </div>

  <div class="take">
    <span class="take-label">{takeLabel}</span>
    <div class="wave" aria-hidden="true">
      {#each WAVE as height, index (index)}
        <span style={`height:${height}%`}></span>
      {/each}
    </div>
  </div>

  <div class="transport">
    <button type="button" class="record" disabled aria-label="Record take (preview only)">
      <span class="dot" aria-hidden="true"></span>
      Record
    </button>
    <span class="mock-note">Recording is a Phase 2 feature; this is a visual mock.</span>
  </div>

  <ul class="checklist" aria-label="Self-evaluation checklist">
    {#each checklist as item (item.id)}
      <li class:checked={item.checked}>
        <span class="tick" aria-hidden="true">{item.checked ? "✓" : "·"}</span>
        {item.label}
      </li>
    {/each}
  </ul>

  <p class="score">{checkedCount} / {checklist.length} checks passed</p>
</div>

<style>
  .recorder {
    display: grid;
    gap: 12px;
    padding: 14px;
    border: 1px solid var(--border-subtle);
    border-radius: 14px;
    background: var(--bg-canvas);
  }

  .head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }

  .kicker {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 8px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  h4 {
    margin: 3px 0 0;
    font-family: var(--font-display);
    font-size: 15px;
  }

  .status {
    padding: 3px 8px;
    border: 1px solid var(--border-subtle);
    border-radius: 999px;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 8px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  .status.recording {
    border-color: var(--color-danger);
    color: var(--color-danger);
  }

  .status.review {
    border-color: var(--color-secondary);
    color: var(--color-secondary);
  }

  .take {
    display: grid;
    gap: 6px;
  }

  .take-label {
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
  }

  .wave {
    display: flex;
    align-items: center;
    gap: 3px;
    height: 46px;
    padding: 6px 8px;
    border: 1px solid var(--border-subtle);
    border-radius: 8px;
    background: var(--bg-surface);
  }

  .wave span {
    flex: 1;
    min-width: 2px;
    border-radius: 2px;
    background: color-mix(in srgb, var(--color-primary) 70%, transparent);
  }

  .transport {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }

  .record {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 12px;
    border: 1px solid var(--border-subtle);
    border-radius: 9px;
    background: var(--bg-surface);
    color: var(--text-muted);
    font-family: var(--font-body);
    font-size: 11px;
    font-weight: 600;
    opacity: 0.7;
  }

  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--color-danger);
  }

  .mock-note {
    max-width: 34ch;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 8px;
    line-height: 1.5;
  }

  .checklist {
    display: grid;
    gap: 5px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .checklist li {
    display: flex;
    align-items: center;
    gap: 7px;
    color: var(--text-muted);
    font-size: 11px;
  }

  .checklist li.checked {
    color: var(--text-primary);
  }

  .tick {
    display: grid;
    place-items: center;
    width: 15px;
    height: 15px;
    border: 1px solid var(--border-subtle);
    border-radius: 4px;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
  }

  .checklist li.checked .tick {
    border-color: var(--color-secondary);
    color: var(--color-secondary);
  }

  .score {
    margin: 0;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 9px;
  }
</style>
