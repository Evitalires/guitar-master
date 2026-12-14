<script lang="ts">
interface Props {
  value?: string;
  placeholder?: string;
  label?: string;
  oninput?: (event: Event) => void;
}

let {
  value = $bindable(""),
  placeholder = "Search exercises…",
  label = "Search",
  oninput,
}: Props = $props();
</script>

<div class="search-input">
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    aria-hidden="true"
  >
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
  <input
    type="search"
    bind:value
    {placeholder}
    {oninput}
    aria-label={label}
    autocomplete="off"
    spellcheck={false}
  />
</div>

<style>
  .search-input {
    display: flex;
    align-items: center;
    gap: 9px;
    width: 100%;
    height: 40px;
    padding: 0 12px;
    border: 1px solid var(--border-subtle);
    border-radius: 10px;
    background: var(--bg-surface);
    color: var(--text-muted);
    transition: border-color 140ms ease;
  }

  .search-input:focus-within {
    border-color: var(--color-primary);
    box-shadow: 0 0 0 1px var(--color-primary);
  }

  .search-input svg {
    width: 16px;
    height: 16px;
    flex: none;
  }

  .search-input input {
    flex: 1;
    min-width: 0;
    height: 100%;
    border: 0;
    outline: 0;
    background: transparent;
    color: var(--text-primary);
    font-family: var(--font-mono);
    font-size: 12px;
    letter-spacing: 0.01em;
  }

  .search-input input::placeholder {
    color: var(--text-muted);
    font-family: var(--font-mono);
    opacity: 0.85;
  }
</style>
