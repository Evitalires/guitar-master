<script lang="ts">
import type { MicControllerCallbacks } from "../../audio/mic-controller";
import { MIC_LEVEL_MAX } from "../../audio/mic-level";

interface Props {
  status: Parameters<MicControllerCallbacks["onStatus"]>[0];
  level?: number;
  clipping?: boolean;
  disabled?: boolean;
  message?: string;
  onclick: () => void;
}
let {
  status,
  level = 0,
  clipping = false,
  disabled = false,
  message,
  onclick,
}: Props = $props();
const live = $derived(status === "listening");
const amount = $derived(live ? Math.max(0, Math.min(level, MIC_LEVEL_MAX)) : 0);
const signal = $derived(
  !live
    ? status
    : clipping
      ? "clipping"
      : amount === MIC_LEVEL_MAX
        ? "high"
        : "connected",
);
const description = $derived.by(() => {
  switch (signal) {
    case "off":
      return "Disconnected";
    case "error":
      return message || "Connection error";
    case "calibrating":
      return "Connecting and calibrating";
    case "high":
      return "High input";
    case "clipping":
      return "Clipping warning";
    default:
      return amount ? "Connected" : "Connected, silent";
  }
});
const meter = $derived(`${description} · Input ${amount}/${MIC_LEVEL_MAX}`);
const label = $derived(
  `${disabled ? "Microphone disabled" : live || status === "calibrating" ? "Stop microphone" : "Start microphone"} · ${live ? meter : description}`,
);
let previous = 0;
$effect(() => {
  const next = amount;
  if (bar) bar.style.transitionDuration = next > previous ? "30ms" : "180ms";
  previous = next;
});
let bar: SVGRectElement;
const id = $props.id();
</script>

<button type="button" data-part="Audio.Connect" data-signal={signal} {disabled} {onclick}
  aria-label={label} title={label}>
  <svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor"
    stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <defs><clipPath id={id}><rect x="11" y="3" width="10" height="17" rx="5"/></clipPath></defs>
    <g data-part="Audio.Level" aria-label={meter} clip-path={`url(#${id})`} stroke="none">
      <title>{meter}</title>
      <rect x="11" y="3" width="10" height="17" fill="transparent"/>
      <rect bind:this={bar} class="fill" x="11" y="3" width="10" height="17" fill="currentColor"
        style:transform={`scaleY(${amount / MIC_LEVEL_MAX})`}/>
    </g>
    <rect x="10" y="2" width="12" height="19" rx="6"/>
    <path d="M6 14v1a10 10 0 0 0 20 0v-1M16 25v5m-5 0h10"/>
    {#if status === "off" || status === "error"}<path d="M3 4l25 24"/>{/if}
    {#if status === "error"}<path d="M27 3v5m0 3v.1"/>{/if}
  </svg>
</button>

<style>
  button {
    display: inline-grid;
    place-items: center;
    flex: none;
    min-width: 44px;
    min-height: 44px;
    padding: 0;
    border: 0;
    background: transparent;
    box-shadow: none;
    color: var(--color-secondary);
    cursor: pointer;
  }
  button:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 1px; }
  button:disabled { opacity: .4; cursor: default; pointer-events: none; }
  [data-signal="off"] { color: var(--text-muted); }
  [data-signal="high"], [data-signal="calibrating"] { color: var(--color-primary); }
  [data-signal="error"], [data-signal="clipping"] { color: var(--color-danger); }
  [data-signal="clipping"] svg { stroke-width: 3.4; }
  [data-signal="calibrating"] svg > rect { stroke-dasharray: 6 4; }
  .fill { transform-origin: 16px 20px; transition-property: none; }
  @media (prefers-reduced-motion: no-preference) {
    .fill { transition-property: transform; transition-timing-function: ease-out; }
    [data-signal="calibrating"] svg > rect { animation: connecting 1s linear infinite; }
  }
  @keyframes connecting { to { stroke-dashoffset: -10; } }
</style>
