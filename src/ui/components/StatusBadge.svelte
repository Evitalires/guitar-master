<script lang="ts">
import type { StatusKind } from "./types";

interface Props {
  status: StatusKind;
  label: string;
}

let { status, label }: Props = $props();
</script>

<span class="status-badge {status}">{label}</span>

<style>
  .status-badge {
    --status-tone: var(--text-muted);
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 8px;
    border: 1px solid
      color-mix(in srgb, var(--status-tone) 45%, transparent);
    border-radius: 5px;
    background: color-mix(in srgb, var(--status-tone) 12%, transparent);
    color: var(--status-tone);
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.07em;
    line-height: 1.4;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .completed {
    --status-tone: var(--color-secondary);
  }

  .in-progress {
    --status-tone: var(--color-primary);
  }

  .practicing {
    --status-tone: var(--color-primary);
  }

  .level {
    --status-tone: var(--color-primary);
  }

  .stage {
    --status-tone: var(--color-primary);
    background: color-mix(in srgb, var(--color-primary) 8%, transparent);
  }

  .pending {
    --status-tone: var(--text-muted);
  }

  .position {
    --status-tone: var(--text-muted);
  }

  .locked {
    --status-tone: var(--text-muted);
  }

  .active {
    --status-tone: var(--color-primary);
  }

  .error {
    --status-tone: var(--color-danger);
  }
</style>
