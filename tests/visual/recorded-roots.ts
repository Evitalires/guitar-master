import { NYLON_ROOTS, STEEL_ROOTS } from "../../src/audio/instrument-library";
import {
  bassEvidence,
  confidentMatch,
  sustainedRevision,
} from "../../src/engine/practice-input";
import { STANDARD_TUNING_MIDI } from "../../src/engine/theory";
import type { NoteEvent } from "../../src/engine/types";
import { capture } from "../capture-diagnostics";

export async function recordedRoots(bank: "steel" | "nylon") {
  const steel = bank === "steel";
  const roots = steel ? STEEL_ROOTS : NYLON_ROOTS;
  const rate = 48000;
  const context = new OfflineAudioContext(1, rate, rate);
  const misses: number[] = [];
  const settledMisses: number[] = [];
  const falsePositives: number[] = [];
  let controls = 0;
  for (const midi of roots) {
    const response = await fetch(
      `/src/audio/samples/${bank}/${midi}${steel ? ".wav" : ".flac"}`,
    );
    if (!response.ok) throw Error(`Missing root ${midi}`);
    const buffer = await context.decodeAudioData(await response.arrayBuffer());
    const data = buffer.getChannelData(0);
    const { messages, attacks } = capture(
      (t) => data[Math.round(t * rate)] ?? 0,
      0.7,
      false,
      rate,
    );
    const frame = attacks[0];
    function accepts(target: number, settle = true) {
      // Include the recovery path even for pitches also playable on D or G.
      const row =
        target <= 55
          ? target < 45
            ? 5
            : 4
          : STANDARD_TUNING_MIDI.findIndex((open) => open <= target);
      const open = STANDARD_TUNING_MIDI[row];
      if (open === undefined || !frame) return false;
      const event: NoteEvent = {
        kind: "note",
        row,
        fret: target - open,
        pitchClass: target % 12,
        beat: 0,
        duration: 1,
        degree: 1,
        intervalLabel: "",
        noteName: "",
        solfege: "",
      };
      if (confidentMatch(event, frame) || bassEvidence(frame, row, target))
        return true;
      if (!settle) return false;
      const revise = sustainedRevision(frame, target);
      for (const m of messages) {
        if (m.endFrame <= frame.endFrame) continue;
        const result = revise(m);
        if (
          result !== "stop" &&
          m.bassReview?.onset === frame.attackSample &&
          bassEvidence(m, row, target)
        )
          return true;
        if (result !== "wait") return result === "confirmed";
      }
      return false;
    }
    if (!accepts(midi, false)) misses.push(midi);
    if (!accepts(midi)) settledMisses.push(midi);
    for (const offset of [-12, -1, 1, 12]) {
      if (midi + offset < 40 || midi + offset > 88) continue;
      controls++;
      if (accepts(midi + offset)) falsePositives.push(midi);
    }
  }
  return {
    bank,
    total: roots.length,
    misses,
    settledMisses,
    controls,
    falsePositives,
  };
}
