<script lang="ts">
import SettingsRow from "./SettingsRow.svelte";
import Switch from "./Switch.svelte";

const copy = {
  "Audio.countIn": ["Count-in", "Play a short lead-in before the first beat."],
  "Audio.drums": ["Drums", "Add synthesized percussion to the pulse."],
  "Audio.gap": [
    "Silent alternate loops",
    "Mute every other loop to test recall.",
  ],
} as const;
let {
  dataPart,
  checked,
  disabled = false,
  onchange,
}: {
  dataPart: keyof typeof copy;
  checked: boolean;
  disabled?: boolean;
  onchange: (checked: boolean) => void;
} = $props();
const [label, description] = $derived(copy[dataPart]);
</script>
<SettingsRow {label} {description} {dataPart}>
  <Switch {label} hideLabel {checked} {disabled} {onchange}/>
</SettingsRow>
