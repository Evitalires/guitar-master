import { buildSong } from "../src/renderer/highway-songs";
// Original C-major recording used by the microphone and timing regressions.
export const recordedOde = buildSong({
  id: "ode-to-joy",
  title: "Ode to Joy",
  subtitle: "Original exercise",
  timeSignature: [4, 4],
  bpm: 80,
  pickup: 0,
  chords: ["C", "G", "Am", "G"],
  notes: "E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4/1.5 D4/.5 D4/2",
});
