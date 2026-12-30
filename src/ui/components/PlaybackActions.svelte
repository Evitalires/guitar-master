<script lang="ts">
import type { Snippet } from "svelte";

type Action = "previous" | "next" | "restart";
type Control = {
  part: string;
  title: string;
  icon: "play" | "pause" | "previous" | "next" | "stop";
  disabled: boolean;
  onclick: () => void;
};

let {
  playing,
  toggle,
  previous,
  next,
  restart,
  visible,
  enabled,
  children,
}: {
  playing: boolean;
  toggle: () => void;
  previous: () => void;
  next: () => void;
  restart: () => void;
  visible: (id: Action) => boolean;
  enabled: (id: Action | "transport") => boolean;
  children: Snippet<[Control]>;
} = $props();
const navigation = $derived([
  {
    id: "previous",
    part: "Transport.Previous",
    title: "Previous exercise",
    icon: "previous",
    onclick: previous,
  },
  {
    id: "next",
    part: "Transport.Next",
    title: "Next exercise",
    icon: "next",
    onclick: next,
  },
  {
    id: "restart",
    part: "Transport.Restart",
    title: "Stop and reset this pass",
    icon: "stop",
    onclick: restart,
  },
] as const);
</script>

{@render children({part:"Transport.PlayPause", title:playing?"Pause practice playback":"Start practice playback", icon:playing?"pause":"play", disabled:!playing&&!enabled("transport"), onclick:toggle})}
{#each navigation as action (action.id)}
  {#if visible(action.id)}
    {@render children({...action, disabled:!enabled(action.id)})}
  {/if}
{/each}
