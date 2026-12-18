/**
 * Evaluation-only prototype C: VexFlow 4.2.3 (Bravura) reference engraver.
 *
 * Renderer + notation come from the vendored VexFlow UMD bundle; chart
 * annotations (counts, chords, strums, lyrics, techniques, accents, headings)
 * are overlaid with plain SVG text because VexFlow does not model them.
 * This is NOT production code and adds no package.json dependency.
 */
import type {
  RhythmChart,
  RhythmChartEvent,
} from "../../src/renderer/rhythm-chart";
import {
  type TechniqueRange,
  techniqueRanges,
} from "../../src/ui/components/engraving";
import { lyricRows, writtenStep } from "../../src/ui/components/staff";

// The vendored UMD bundle has no TypeScript declarations.
// biome-ignore lint/suspicious/noExplicitAny: untyped evaluation-only UMD bundle.
type VexAny = any;

const G = 10;
const BEAT_W = 92;
const MUSIC_START = 96;
const END_PAD = 26;
const PAD = 8;
const STAFF_TOP_LINE = 82;
const STAFF_BOTTOM_LINE = STAFF_TOP_LINE + 4 * G;
const STAVE_Y = STAFF_TOP_LINE - 4 * G;
const LETTERS = ["c", "d", "e", "f", "g", "a", "b"] as const;

function keyForWrittenStep(written: number): string {
  const index = (((written - 28) % 7) + 7) % 7;
  const octave = 4 + Math.floor((written - 28) / 7);
  return `${LETTERS[index]}/${octave}`;
}

function durationBeats(value: number, dotted: boolean): number {
  return (4 / value) * (dotted ? 1.5 : 1);
}

function svgText(
  className: string,
  x: number,
  y: number,
  text: string,
  anchor = "start",
): string {
  const escapeXml = (s: string) =>
    s.replace(/[&<>"]/g, (ch) =>
      ch === "&"
        ? "&amp;"
        : ch === "<"
          ? "&lt;"
          : ch === ">"
            ? "&gt;"
            : "&quot;",
    );
  return `<text class="${className}" x="${x.toFixed(2)}" y="${y.toFixed(2)}" text-anchor="${anchor}">${escapeXml(text)}</text>`;
}

export interface PrototypeCResult {
  readonly element: HTMLDivElement;
  readonly width: number;
  readonly height: number;
  readonly metrics: Record<string, number | string>;
}

export function renderVexPrototype(chart: RhythmChart): PrototypeCResult {
  const startTime = performance.now();
  const vex = (window as unknown as { Vex?: { Flow?: VexAny } }).Vex;
  if (!vex?.Flow) throw new Error("VexFlow bundle is not loaded");
  const Flow = vex.Flow;
  const {
    Renderer,
    Stave,
    StaveNote,
    GhostNote,
    Voice,
    Formatter,
    Beam,
    Tuplet,
    Accidental,
    Dot,
    Parenthesis,
    StaveTie,
    BarlineType,
  } = Flow;

  const width = MUSIC_START + chart.loopBeats * BEAT_W + END_PAD;
  const beatX = (beat: number) => MUSIC_START + beat * BEAT_W;

  const writtenOf = (event: RhythmChartEvent): number =>
    writtenStep(event.step ?? 30, "guitar");
  const yOfWritten = (written: number) =>
    STAFF_BOTTOM_LINE - (written - 30) * (G / 2);

  const pitchedWrites = chart.events
    .filter((e) => e.kind !== "rest" && e.step !== undefined)
    .map(writtenOf);
  const minWritten = Math.min(38, ...pitchedWrites);
  const maxWritten = Math.max(30, ...pitchedWrites);
  const lowestY = Math.max(STAFF_BOTTOM_LINE, yOfWritten(minWritten) + 7);
  const highestY = Math.min(STAFF_TOP_LINE, yOfWritten(maxWritten) - 7);

  const accentBaseline = highestY - 10;
  const techniqueRangesList = techniqueRanges(chart.events);
  const techniqueBaseline = techniqueRangesList.length > 0 ? 38 : 18;
  const headerBaseline = 18;

  const bottomRows: {
    beat: number;
    text: string;
    className: string;
    row: number;
  }[] = [];
  let bottomBaseline = lowestY + 20;
  if (chart.counts.length > 0) {
    for (const token of chart.counts) {
      bottomRows.push({
        beat: token.beat,
        text: token.text,
        className: "v-count",
        row: bottomBaseline,
      });
    }
    bottomBaseline += 18;
  }
  const strumEvents = chart.events.filter(
    (e) => e.strum && e.kind !== "rest" && e.voice !== "upper",
  );
  const seenStrum = new Set<number>();
  const strums: { beat: number; strum: string; accent: boolean }[] = [];
  for (const event of strumEvents) {
    // Primary attack at each onset only, as in the production chart renderer.
    if (seenStrum.has(event.beat)) continue;
    seenStrum.add(event.beat);
    strums.push({
      beat: event.beat,
      strum: event.strum ?? "down",
      accent: Boolean(event.accent),
    });
  }
  if (strums.length > 0) {
    for (const strum of strums) {
      const symbol =
        strum.strum === "up"
          ? "\u2191"
          : strum.strum === "mute"
            ? "X"
            : "\u2193";
      bottomRows.push({
        beat: strum.beat,
        text: symbol,
        className: strum.strum === "ghost" ? "v-strum v-ghost" : "v-strum",
        row: bottomBaseline,
      });
    }
    bottomBaseline += 18;
  }
  const lyrics = lyricRows(chart.events, BEAT_W);
  if (lyrics.length > 0) {
    for (const label of lyrics) {
      bottomRows.push({
        beat: label.beat,
        text: label.text,
        className: "v-lyric",
        row: bottomBaseline + label.row * 14,
      });
    }
    bottomBaseline += Math.max(0, ...lyrics.map((l) => l.row)) * 14 + 18;
  }
  const height = Math.max(218, bottomBaseline + 10);
  const minScale = 0.6;
  const minWidth = Math.round(width * minScale);

  const stage = document.createElement("div");
  stage.className = "v-stage";
  const renderer = new Renderer(stage, Renderer.Backends.SVG);
  renderer.resize(width, height);
  const ctx = renderer.getContext();

  const eventNote = new Map<string, VexAny>();
  const eventX = new Map<string, number>();
  const staves: VexAny[] = [];
  const beams: VexAny[] = [];
  const tuplets: VexAny[] = [];
  const tiePlans: { from: string; to: string }[] = [];
  const groupNotesByBeam = new Map<
    string,
    { beat: number; value: number; note: VexAny }[]
  >();
  const groupNotesByTuplet = new Map<
    string,
    { beat: number; note: VexAny }[]
  >();

  const voiceKeyFor = (event: RhythmChartEvent): string => {
    if (event.voice === "upper") return "upper";
    return "melody";
  };

  // Build each bar as a stave segment aligned to the shared beat grid.
  for (let bar = 0; bar < chart.bars; bar += 1) {
    const barStart = chart.pickup + bar * chart.beatsPerBar;
    const barEnd = barStart + chart.beatsPerBar;
    const barEvents = chart.events.filter(
      (e) => e.beat >= barStart - 1e-6 && e.beat < barEnd - 1e-6,
    );
    const x = bar === 0 ? 8 : beatX(barStart);
    const barWidth = beatX(barEnd) - x;
    const stave = new Stave(x, STAVE_Y, barWidth);
    if (bar === 0) {
      stave
        .addClef("treble")
        .addTimeSignature(
          `${chart.timeSignature[0]}/${chart.timeSignature[1]}`,
        );
    } else {
      stave.setBegBarType(BarlineType.NONE);
    }
    stave.setNoteStartX(bar === 0 ? MUSIC_START : beatX(barStart) + 14);
    stave.setContext(ctx).draw();
    staves.push(stave);

    const voiceKeys = [...new Set(barEvents.map(voiceKeyFor))].sort((a, b) =>
      a === "melody" ? -1 : b === "melody" ? 1 : a.localeCompare(b),
    );
    const voices: VexAny[] = [];
    const barBeams: VexAny[] = [];
    const barTuplets: VexAny[] = [];

    for (const voiceKey of voiceKeys) {
      const events = barEvents
        .filter((e) => voiceKeyFor(e) === voiceKey)
        .sort((a, b) => a.beat - b.beat || (a.step ?? 0) - (b.step ?? 0));
      const entries: { beat: number; events: RhythmChartEvent[] }[] = [];
      for (const event of events) {
        const previous = entries.at(-1);
        if (
          event.chordId &&
          event.kind === "note" &&
          previous &&
          Math.abs(previous.beat - event.beat) < 1e-6 &&
          previous.events[0]?.chordId === event.chordId
        ) {
          previous.events.push(event);
        } else {
          entries.push({ beat: event.beat, events: [event] });
        }
      }

      const tickables: VexAny[] = [];
      let usedBeats = 0;

      for (const entry of entries) {
        const head = entry.events[0];
        if (!head) continue;
        usedBeats += durationBeats(head.value, Boolean(head.dotted));
        if (head.kind === "rest") {
          const duration = `${head.value}${head.dotted ? "d" : ""}r`;
          const note = new StaveNote({
            keys: ["b/4"],
            duration,
            clef: "treble",
          });
          if (head.dotted) Dot.buildAndAttach([note], { index: 0 });
          tickables.push(note);
          eventNote.set(head.id, note);
          continue;
        }
        const members = [...entry.events].sort(
          (a, b) => (a.step ?? 0) - (b.step ?? 0),
        );
        const keys = members.map((member) =>
          keyForWrittenStep(writtenOf(member)),
        );
        const isX = members.some(
          (member) => member.kind === "mute" || member.kind === "ghost",
        );
        const isGhost = members.some((member) => member.kind === "ghost");
        const duration = `${head.value}${head.dotted ? "d" : ""}`;
        const note = new StaveNote({
          keys,
          duration,
          clef: "treble",
          auto_stem: true,
          ...(isX ? { type: "x" } : {}),
        });
        if (isGhost) Parenthesis.buildAndAttach([note]);
        if (head.dotted) Dot.buildAndAttach([note], { all: true });
        members.forEach((member, index) => {
          if (member.natural) {
            note.addModifier(new Accidental("n"), index);
          } else if (member.accidental === -2) {
            note.addModifier(new Accidental("bb"), index);
          } else if (member.accidental === -1) {
            note.addModifier(new Accidental("b"), index);
          } else if (member.accidental === 1) {
            note.addModifier(new Accidental("#"), index);
          } else if (member.accidental === 2) {
            note.addModifier(new Accidental("##"), index);
          }
          eventNote.set(member.id, note);
          if (member.beam) {
            const list = groupNotesByBeam.get(member.beam) ?? [];
            if (!list.some((item) => item.note === note)) {
              list.push({ beat: member.beat, value: member.value, note });
            }
            groupNotesByBeam.set(member.beam, list);
          }
          if (member.tuplet) {
            const list = groupNotesByTuplet.get(member.tuplet) ?? [];
            if (!list.some((item) => item.note === note)) {
              list.push({ beat: member.beat, note });
            }
            groupNotesByTuplet.set(member.tuplet, list);
          }
        });
        tickables.push(note);
      }

      let remaining = chart.beatsPerBar - usedBeats;
      while (remaining > 1e-6) {
        const duration =
          remaining >= 4
            ? "1"
            : remaining >= 2
              ? "2"
              : remaining >= 1
                ? "4"
                : "8";
        const beats =
          duration === "1"
            ? 4
            : duration === "2"
              ? 2
              : duration === "4"
                ? 1
                : 0.5;
        tickables.push(new GhostNote({ duration }));
        remaining -= beats;
      }

      const voice = new Voice(`${chart.beatsPerBar}/4`);
      voice.setStrict(false);
      voice.addTickables(tickables);
      voices.push(voice);
    }

    // Beams then tuplets (VexFlow resolves bracketed from hasBeam()).
    for (const list of groupNotesByBeam.values()) {
      const sorted = [...list].sort((a, b) => a.beat - b.beat);
      const notes = sorted.map((item) => item.note);
      if (notes.length < 2) continue;
      if (
        notes.some((note) => note.getStave?.() && note.getStave() !== stave)
      ) {
        // Only beam within the same bar segment.
        continue;
      }
      if (!sorted.every((item) => item.value >= 8)) continue;
      const beam = new Beam(notes, true);
      beams.push(beam);
      barBeams.push(beam);
    }
    for (const list of groupNotesByTuplet.values()) {
      const sorted = [...list].sort((a, b) => a.beat - b.beat);
      const notes = sorted.map((item) => item.note);
      if (notes.length < 2) continue;
      const tuplet = new Tuplet(notes, {
        num_notes: notes.length,
        notes_occupied: 2,
        ratioed: false,
      });
      tuplets.push(tuplet);
      barTuplets.push(tuplet);
    }

    const formatter = new Formatter();
    formatter.joinVoices(voices);
    formatter.formatToStave(voices, stave, {
      align_rests: false,
      stave,
    });
    for (const voice of voices) {
      voice.setStave(stave).draw(ctx, stave);
      for (const tickable of voice.getTickables() as VexAny[]) {
        if (tickable.isRest?.()) continue;
        // Record note-head center X for annotations after formatter placement.
      }
    }
    for (const beam of barBeams) beam.setContext(ctx).draw();
    for (const tuplet of barTuplets) tuplet.setContext(ctx).draw();
    void barWidth;
  }

  // Note X positions for annotation anchoring.
  for (const event of chart.events) {
    const note = eventNote.get(event.id);
    if (!note) continue;
    const x =
      typeof note.getAbsoluteX === "function"
        ? note.getAbsoluteX() + 6
        : beatX(event.beat);
    eventX.set(event.id, x);
  }
  const xForBeat = (beat: number, fallbackBeat = beat): number => {
    let sum = 0;
    let count = 0;
    for (const event of chart.events) {
      if (Math.abs(event.beat - beat) < 1e-4) {
        const x = eventX.get(event.id);
        if (x !== undefined) {
          sum += x;
          count += 1;
        }
      }
    }
    if (count > 0) return sum / count;
    // Interpolate approximate linear beat position for headers.
    return beatX(fallbackBeat);
  };

  // Ties between attack and continuation note heads.
  for (const event of chart.events) {
    if (!event.tieFrom) continue;
    if (!eventNote.has(event.tieFrom) || !eventNote.has(event.id)) continue;
    tiePlans.push({ from: event.tieFrom, to: event.id });
  }
  for (const plan of tiePlans) {
    const first = eventNote.get(plan.from);
    const last = eventNote.get(plan.to);
    if (!first || !last) continue;
    const tie = new StaveTie({
      first_note: first,
      last_note: last,
      first_indices: [0],
      last_indices: [0],
    });
    tie.setContext(ctx).draw();
  }

  // Tokenize VexFlow output: VexFlow uses explicit black/#999999 fills and
  // strokes plus "none" for open sides. Strip colored attributes and inherit
  // tokens from the root, while preserving explicit "none" attributes.
  const svg = stage.querySelector("svg");
  if (!svg) throw new Error("VexFlow did not create an SVG");
  svg.removeAttribute("fill");
  svg.removeAttribute("stroke");
  svg.style.fill = "var(--text-primary)";
  svg.style.stroke = "var(--text-primary)";
  for (const node of svg.querySelectorAll("*")) {
    for (const attr of ["fill", "stroke"]) {
      const value = node.getAttribute(attr);
      if (!value) continue;
      if (value === "none" || value === "transparent") continue;
      node.removeAttribute(attr);
      (node as SVGElement).style.setProperty(attr, "var(--text-primary)");
    }
  }

  // Annotation overlay in the same SVG coordinate system.
  const annotationParts: string[] = [];
  for (let bar = 0; bar < chart.bars; bar += 1) {
    const beat = chart.pickup + bar * chart.beatsPerBar;
    const label = (chart.firstBar ?? 0) + bar + 1;
    annotationParts.push(
      svgText("v-measure", beatX(beat) + 4, headerBaseline, String(label)),
    );
  }
  for (const chord of chart.chords) {
    const centerBeat =
      chart.pickup + chord.bar * chart.beatsPerBar + chart.beatsPerBar / 2;
    annotationParts.push(
      svgText(
        "v-chord",
        beatX(centerBeat),
        headerBaseline,
        chord.name,
        "middle",
      ),
    );
  }
  for (const range of techniqueRangesList) {
    const x1 = xForBeat(range.start, range.start);
    const x2 = xForBeat(range.end, range.end);
    const x = range.kind === "link" ? (x1 + x2) / 2 : x1;
    annotationParts.push(
      svgText("v-tech", x, techniqueBaseline, range.label, "middle"),
    );
  }
  const accentBeats = new Set<number>();
  for (const event of chart.events) {
    if (!event.accent || event.step === undefined) continue;
    if (accentBeats.has(event.beat)) continue;
    accentBeats.add(event.beat);
    annotationParts.push(
      svgText(
        "v-accent",
        xForBeat(event.beat, event.beat),
        accentBaseline,
        ">",
        "middle",
      ),
    );
  }
  for (const row of bottomRows) {
    const x = xForBeat(row.beat, row.beat);
    if (row.className === "v-strum v-ghost") {
      annotationParts.push(
        `<rect class="v-ghost-box" x="${(x - 8).toFixed(2)}" y="${(row.row - 11).toFixed(2)}" width="16" height="15" rx="3" fill="none" stroke-width="1" stroke-dasharray="2 2" />`,
      );
    }
    annotationParts.push(
      svgText(row.className, x, row.row, row.text, "middle"),
    );
  }
  const overlay = document.createElementNS("http://www.w3.org/2000/svg", "g");
  overlay.setAttribute("class", "v-annotations");
  overlay.innerHTML = annotationParts.join("");
  svg.appendChild(overlay);

  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("preserveAspectRatio", "xMinYMin meet");
  svg.removeAttribute("width");
  svg.removeAttribute("height");
  svg.setAttribute("class", "v-svg");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `${chart.title} — VexFlow prototype`);
  svg.setAttribute("data-design-width", width.toFixed(2));
  svg.setAttribute("data-design-height", height.toFixed(2));
  svg.setAttribute("data-staff-gap", String(G));
  const svgStyle = (svg as SVGElement).style;
  svgStyle.width = "100%";
  svgStyle.height = "auto";
  svgStyle.maxWidth = `${width.toFixed(2)}px`;
  svgStyle.minWidth = `${minWidth}px`;

  const element = document.createElement("div");
  element.className = "eval-proto eval-proto-c";
  const scroll = document.createElement("div");
  scroll.className = "eval-sheet v-scroll";
  scroll.dataset.prototype = "C";
  stage.remove();
  scroll.appendChild(svg);
  element.appendChild(scroll);

  for (const [index, range] of techniqueRangesList.entries()) {
    void (index + range.kind);
  }
  const elapsed = performance.now() - startTime;
  const metrics: Record<string, number | string> = {
    designWidth: width,
    designHeight: height,
    staffGap: G,
    noteCount: chart.events.filter((e) => e.kind === "note").length,
    restCount: chart.events.filter((e) => e.kind === "rest").length,
    beamCount: beams.length,
    tupletCount: tuplets.length,
    voiceCount:
      chart.bars > 0 ? new Set(chart.events.map(voiceKeyFor)).size : 0,
    renderMs: Number(elapsed.toFixed(2)),
    svgNodeCount: svg.querySelectorAll("*").length,
    tieCount: tiePlans.length,
  };
  return { element, width, height, metrics };
}

export function vexAccidentalCode(event: RhythmChartEvent): string {
  return event.natural
    ? "n"
    : event.accidental === -2
      ? "bb"
      : event.accidental === -1
        ? "b"
        : event.accidental === 1
          ? "#"
          : event.accidental === 2
            ? "##"
            : "";
}

void vexAccidentalCode;
void svgText;
void PAD;
void techniqueRanges;
