import { writeFileSync } from "node:fs";
import { basename } from "node:path";
import { builtInSongs } from "../src/content/built-in-songs";
import { buildEngraving } from "../src/engraving/engraver";
import { EVALUATION_PROJECTION } from "../src/engraving/temporal";
import { songRhythmChart } from "../src/renderer/rhythm-chart";
import { compileSongLibrary } from "../src/renderer/song-content";
import { replaceStroke, reviewSong } from "./song-authoring";

const file = Bun.argv[2];
if (!file) throw Error("Usage: bun scripts/validate-song.ts <id>.json");
const [mode, bar, slot, value, out] = Bun.argv.slice(3);
if (mode && mode !== "--suggest" && mode !== "--replace")
  throw Error("Unknown option");
if (
  mode === "--replace" &&
  (!out || !value || basename(out) !== basename(file))
)
  throw Error("Expected --replace bar slot JSON output-directory/<id>.json");
const input = await Bun.file(file).text();
const raw =
  mode === "--replace" && value
    ? replaceStroke(input, Number(bar), Number(slot), JSON.parse(value))
    : input;
const [song] = compileSongLibrary({ [basename(file)]: raw }, builtInSongs);
if (!song) throw Error("No song");
for (const arrivals of [false, true]) {
  buildEngraving(songRhythmChart(song, undefined, { arrivals }), {
    projection: EVALUATION_PROJECTION,
    staffSpace: 10,
    policy: "full",
  });
}
console.log(
  song.id,
  song.timeSignature.join("/"),
  song.bpm,
  "BPM",
  song.bars,
  "bars",
  song.notes.length,
  "notes",
  song.loopBeats,
  "quarter beats",
);

for (const message of reviewSong(raw, mode === "--suggest"))
  console.warn(message);
if (mode === "--replace" && out) writeFileSync(out, raw, { flag: "wx" });
