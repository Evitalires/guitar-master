<script lang="ts">
interface Props {
  label?: string;
  size?: number;
}

let { label = "Loading", size = 18 }: Props = $props();
</script>

<span class="ui-spinner" role="status" aria-label={label}>
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.4"
    stroke-linecap="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9" opacity="0.25" />
    <path d="M21 12a9 9 0 0 0-9-9" />
  </svg>
  <span class="ui-spinner-text">{label}</span>
</span>

<style>
  .ui-spinner {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--color-primary);
    font-size: var(--text-caption);
  }

  .ui-spinner svg {
    animation: ui-spin 0.8s linear infinite;
  }

  .ui-spinner-text {
    color: var(--text-muted);
  }

  @keyframes ui-spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
