import { expect, test } from "bun:test";
import { MIC_RMS_LIMIT, microphoneLevel } from "../src/audio/mic-level";

test("Practice Lab and the styleguide use the same microphone with live and simulated signals", async () => {
  const app = await Bun.file("src/App.svelte").text();
  const guide = await Bun.file("src/ui/StyleguideView.svelte").text();
  for (const page of [app, guide]) {
    expect(page).toContain('components/MicrophoneInput.svelte"');
    expect(page).toContain("<MicrophoneInput ");
  }
  const lab = app.split("{#snippet micControls()}")[1]?.split("{:else}")[0];
  expect(lab).toContain(
    "status={micStatus} level={micLevel} clipping={micClipping}",
  );
  expect(lab).toContain("onclick={toggleMic}");
  expect(lab).not.toContain("mic-thermometer");
  expect(guide).toContain("bind:value={demoLevel}");
});

test("meter saturation stays separate from the engine's RMS rejection limit", () => {
  for (const rms of [0, 0.002, 0.008, 0.024, 0.04, 0.94, 0.95, 1]) {
    expect(microphoneLevel(rms)).toBe(Math.min(10, Math.round(rms * 250)));
  }
  expect(MIC_RMS_LIMIT).toBe(0.95);
  expect(microphoneLevel(0.04)).toBe(microphoneLevel(MIC_RMS_LIMIT));
});

test("the microphone keeps its two hint targets inside a single keyboard control", async () => {
  const source = await Bun.file(
    "src/ui/components/MicrophoneInput.svelte",
  ).text();
  expect(source.match(/<button\b/g)).toHaveLength(1);
  expect(source).toMatch(
    /data-part="Audio.Connect"[\s\S]*<svg[\s\S]*data-part="Audio.Level"[\s\S]*<\/svg>[\s\S]*<\/button>/,
  );
  expect(source).toContain("button:focus-visible");
  expect(source).toContain("prefers-reduced-motion: no-preference");
  expect(source).not.toContain("getUserMedia");
});
