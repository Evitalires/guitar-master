import { isDynamic } from "../engine/expression";
import { midiToNotation } from "../engine/notation";
import { gestureShape } from "../engine/ornaments";
import { guitarPosition } from "../engine/technique";
import {
  type HighwaySong,
  type HighwaySongNote,
  chordRootPitchClass,
  songDegree,
} from "./highway-songs";
import { songRhythmChart } from "./rhythm-chart";

type Fields = Record<string, unknown>;
function assert(ok: unknown, message: string): asserts ok {
  if (!ok) throw new RangeError(message);
}
function fields(value: unknown, keys?: string): Fields {
  assert(
    value && typeof value === "object" && !Array.isArray(value),
    "Expected an object",
  );
  if (keys)
    for (const key of Object.keys(value))
      assert(keys.split(" ").includes(key), `Unknown field: ${key}`);
  return value as Fields;
}
function text(value: unknown, name: string) {
  assert(
    typeof value === "string" && value.trim(),
    `Missing or invalid ${name}`,
  );
  return value;
}
function symbol(value: unknown) {
  assert(
    typeof value === "string" && (!value || /^[A-G][#♯b♭]?[^\s]*$/.test(value)),
    `Invalid chord: ${value}`,
  );
  return value;
}
function shape(tab: unknown) {
  const value = text(tab, "TAB");
  const slots = value.match(/\[\d{2}\]|[0-9-]/g);
  assert(
    slots?.length === 6 && slots.join("") === value && value !== "------",
    `Expected six strings, got ${value}`,
  );
  return slots.map((slot) => {
    if (slot === "-") return null;
    const fret = Number(slot.length === 1 ? slot : slot.slice(1, -1));
    assert(fret <= 24, `Fret outside 0–24: ${fret}`);
    return fret;
  });
}
function parseRhythm(value: unknown, extended: boolean) {
  assert(Array.isArray(value) && value.length, "Empty rhythm");
  return value.map((token) => {
    if (
      extended &&
      (token === "q16" || token === "s16" || token === "sept16")
    ) {
      const group = token === "q16" ? 5 : token === "s16" ? 6 : 7;
      return { ticks: 6 / group, triplet: true, group };
    }
    if (token === "t32") return { ticks: 0.5, triplet: true };
    if (token === "t16" || token === "t8")
      return { ticks: token === "t16" ? 1 : 2, triplet: true };
    assert(
      typeof token === "number" && token > 0 && Number.isInteger(token * 4),
      `Invalid tick count: ${token}`,
    );
    return { ticks: token, triplet: false };
  });
}
function definitions<T>(source: unknown, parse: (v: unknown) => T) {
  return new Map(
    Object.entries(fields(source === undefined ? {} : source)).map(
      ([k, v]) => [k, parse(v)] as const,
    ),
  );
}

// Six ticks per quarter. Keep score IDs stable across edits to other bars.
export function compileSong(source: unknown): HighwaySong {
  const data = fields(
    source,
    "version id title subtitle bpm meter root feel shapes rhythms marks bars",
  );
  const advanced = data.version === "1.3";
  const expressive = advanced || data.version === "1.2";
  const extended = expressive || data.version === "1.1";
  assert(extended || data.version === 1, "Unsupported song version");
  const { id, bpm, meter, bars, feel } = data;
  assert(
    typeof id === "string" && /^[a-z0-9][a-z0-9_-]*$/.test(id),
    "Invalid song ID",
  );
  assert(
    typeof bpm === "number" && bpm >= 30 && bpm <= 240,
    "Tempo outside 30–240 BPM",
  );
  assert(
    Array.isArray(meter) &&
      meter.length === 2 &&
      (([2, 3, 4].includes(meter[0]) && meter[1] === 4) ||
        (extended && meter[0] === 6 && meter[1] === 8)),
    "Expected 2/4, 3/4, 4/4 or (v1.1) 6/8",
  );
  const beatsPerBar: number = (meter[0] * 4) / meter[1];
  assert(!id.startsWith("local-"), "Reserved personal song ID");
  assert(Array.isArray(bars) && bars.length, "Expected bars");
  assert(
    feel === undefined || feel === "straight" || feel === "swing",
    "Unknown feel",
  );
  const root = text(data.root, "root");
  assert(/^[A-G][#♯b♭]?$/.test(root), "Invalid root");
  const shapes = definitions(data.shapes, shape);
  const rhythm = (value: unknown) => parseRhythm(value, expressive);
  const rhythms = definitions(data.rhythms, rhythm);
  const marks = definitions(data.marks, (v) => text(v, "articulation label"));
  const notes: HighwaySongNote[] = [];
  const rests: NonNullable<HighwaySong["rests"]>[number][] = [];
  const chords: string[] = [];
  const rakes: NonNullable<HighwaySong["rakes"]>[number][] = [];
  const resolved: Fields[] = [];
  const releases = Array<number>(6).fill(0);
  const barTicks = beatsPerBar * 6;
  for (const [bar, raw] of bars.entries()) {
    try {
      const row =
        typeof raw === "number"
          ? resolved[raw - 1]
          : fields(raw, "chord rhythm tab");
      assert(row, "Bar references must point to a previous bar");
      resolved.push(row);
      const label = symbol(row.chord ?? "");
      chords.push(label);
      const pattern =
        typeof row.rhythm === "string"
          ? rhythms.get(row.rhythm)
          : rhythm(row.rhythm);
      assert(pattern, `Unknown rhythm: ${row.rhythm}`);
      const tab: unknown = row.tab;
      assert(
        Array.isArray(tab) && tab.length === pattern.length,
        "TAB and rhythm counts differ",
      );
      let offset = 0;
      for (const [index, { ticks, triplet, group }] of pattern.entries()) {
        const item: unknown = tab[index];
        const stroke: Fields =
          typeof item === "string"
            ? { shape: item }
            : fields(
                item,
                expressive
                  ? `shape hold chord mark direction holds gesture palmMute accent dynamic releaseMs gestures graceFret${advanced ? " percussion tremolo" : ""}`
                  : extended
                    ? "shape hold chord mark direction holds gesture"
                    : "shape hold chord mark",
              );
        const name = text(stroke.shape, "shape");
        const { dynamic, accent, releaseMs, percussion, tremolo } = stroke;
        assert(
          percussion === undefined ||
            (name === "dead" &&
              !shapes.has(name) &&
              (percussion === "body" || percussion === "slap")),
          "Invalid percussion",
        );
        assert(
          tremolo === undefined ||
            (name !== "rest" &&
              !group &&
              !triplet &&
              typeof tremolo === "number" &&
              [2, 4, 8, 16].includes(tremolo) &&
              Object.keys(stroke).every((k) =>
                ["shape", "dynamic", "accent", "tremolo", "chord"].includes(k),
              )),
          "Invalid tremolo",
        );
        assert(dynamic === undefined || isDynamic(dynamic), "Invalid dynamic");
        assert(
          accent === undefined || typeof accent === "boolean",
          "Invalid accent",
        );
        assert(
          stroke.palmMute === undefined || typeof stroke.palmMute === "boolean",
          "Invalid palmMute",
        );
        assert(
          releaseMs === undefined ||
            (typeof releaseMs === "number" &&
              releaseMs >= 3 &&
              releaseMs <= 120),
          "Invalid releaseMs",
        );
        const holds = fields(
          stroke.holds === undefined ? {} : stroke.holds,
          "1 2 3 4 5 6",
        );
        const direction = stroke.direction;
        assert(
          direction === undefined || direction === "down" || direction === "up",
          "Invalid direction",
        );
        const chord = stroke.chord === undefined ? label : symbol(stroke.chord);
        const technique =
          stroke.mark === undefined
            ? undefined
            : marks.get(text(stroke.mark, "mark"));
        assert(
          stroke.mark === undefined || technique,
          `Unknown mark: ${stroke.mark}`,
        );
        const at = bar * barTicks + offset;
        const duration = (value: unknown) => {
          const hold = value === undefined ? ticks : value;
          assert(
            typeof hold === "number" &&
              hold >= ticks &&
              (group ? hold === ticks : Number.isInteger(hold * 4)) &&
              at + hold <= bars.length * barTicks + 1e-8 &&
              offset + hold <= 2 * barTicks,
            "Invalid hold or tie beyond the score",
          );
          return hold;
        };
        const defaultHold = duration(stroke.hold);
        const beat = bar * beatsPerBar + offset / 6;
        const onset = `${id}-${bar}-${offset}`;
        const swing = feel === "swing" && !triplet;
        offset += ticks;
        if (Math.abs(offset - Math.round(offset)) < 1e-8)
          offset = Math.round(offset);
        if (name === "rest") {
          assert(
            defaultHold === ticks &&
              dynamic === undefined &&
              accent === undefined &&
              releaseMs === undefined &&
              stroke.palmMute === undefined &&
              !technique &&
              stroke.gestures === undefined &&
              stroke.graceFret === undefined &&
              stroke.gesture === undefined &&
              !direction &&
              !Object.keys(holds).length,
            "A rest cannot sustain or carry a mark",
          );
          rests.push({
            ...(group ? { group } : {}),
            id: onset,
            beat,
            duration: ticks / 6,
            swing,
          });
          continue;
        }
        if (expressive && name === "dead" && !shapes.has(name)) {
          assert(!group, "Dead rake in irregular group");
          assert(
            (percussion ? !direction : direction) &&
              Object.keys(stroke).every((k) =>
                ["shape", "direction", "chord", "percussion"].includes(k),
              ),
            "Dead rake requires direction only",
          );
          assert(
            releases.every((end) => end <= at + 1e-8),
            "Dead rake overlaps ringing strings",
          );
          rakes.push({
            id: onset,
            beat,
            duration: ticks / 6,
            strum: {
              kind: "dead",
              direction: direction ?? "down",
              ...(percussion ? { percussion } : {}),
              frets: ["x", "x", "x", "x", "x", "x"],
            },
          });
          continue;
        }
        const frets = shapes.get(name) ?? shape(name);
        const strings = frets.filter((f) => f !== null).length;
        const grouped = strings > 1;
        assert(!grouped || !tremolo, "Single-string tremolo required");
        assert(!direction || grouped, "Strum needs multiple strings");
        const members = fields(stroke.gestures ?? {}, "1 2 3 4 5 6");
        assert(
          stroke.gestures === undefined ||
            (grouped &&
              stroke.gestures !== null &&
              Object.keys(members).length > 0),
          "Expected chord member gestures",
        );
        assert(
          !grouped || stroke.gesture === undefined,
          "Gesture requires a single string",
        );
        const graceFret = stroke.graceFret;
        assert(
          graceFret === undefined ||
            (!grouped &&
              !stroke.gesture &&
              !stroke.palmMute &&
              typeof graceFret === "number" &&
              Number.isInteger(graceFret) &&
              graceFret >= 0 &&
              graceFret <= 24 &&
              !frets.includes(graceFret)),
          "Invalid grace fret",
        );
        const chordRoot = chordRootPitchClass(chord || root);
        let part = 0;
        frets.forEach((fret, string) => {
          const override = holds[6 - string];
          if (fret === null) {
            assert(
              members[6 - string] === undefined,
              "Gesture on omitted string",
            );
            assert(override === undefined, "Hold on omitted string");
            return;
          }
          const rawGesture = grouped ? members[6 - string] : stroke.gesture;
          let parsedGesture: HighwaySongNote["gesture"];
          const gesture =
            rawGesture === undefined
              ? undefined
              : fields(
                  rawGesture,
                  expressive
                    ? `articulation targetFret fromPrevious${
                        advanced
                          ? " start arrival release preBend vibratoAt harmonicKind"
                          : ""
                      }`
                    : "articulation targetFret",
                );
          const articulation = gesture?.articulation;
          const targetFret = gesture?.targetFret;
          if (gesture) {
            const shapeOptions = gestureShape(gesture);
            assert(
              articulation === "hammer" ||
                articulation === "pull" ||
                articulation === "slide" ||
                articulation === "vibrato" ||
                (expressive &&
                  (articulation === "tap" ||
                    articulation === "bend" ||
                    articulation === "trill" ||
                    articulation === "harmonic" ||
                    articulation === "palm-mute")),
              "Unknown gesture",
            );
            const from = fret;
            assert(from !== undefined, "Missing gesture source");
            if (gesture.fromPrevious !== undefined) {
              const prev = notes.at(-1);
              assert(
                !grouped &&
                  gesture.fromPrevious === true &&
                  targetFret === undefined &&
                  (articulation === "hammer" ||
                    articulation === "pull" ||
                    articulation === "tap" ||
                    articulation === "slide") &&
                  prev &&
                  !prev.chordId &&
                  prev.string === frets.indexOf(from) &&
                  prev.fret !== from &&
                  (!prev.gesture || prev.gesture.fromId) &&
                  Math.abs(prev.beat + prev.duration - beat) < 1e-7,
                "Invalid previous gesture source",
              );
              if (articulation === "slide")
                notes[notes.length - 1] = { ...prev, slideToFret: from };
              parsedGesture = { articulation, fromId: prev.id };
            } else {
              assert(
                articulation === "vibrato" ||
                  articulation === "harmonic" ||
                  articulation === "palm-mute"
                  ? targetFret === undefined
                  : typeof targetFret === "number" &&
                      Number.isInteger(targetFret) &&
                      targetFret >= 0 &&
                      targetFret <= 24 &&
                      targetFret !== from &&
                      ((articulation !== "hammer" && articulation !== "bend") ||
                        targetFret > from) &&
                      (articulation !== "pull" || targetFret < from),
                "Invalid gesture destination",
              );
              parsedGesture = {
                ...shapeOptions,
                articulation,
                ...(typeof targetFret === "number" ? { targetFret } : {}),
              };
            }
          }
          assert(
            stroke.palmMute === undefined || !parsedGesture,
            "Use one muting or lead technique",
          );
          const palmMute =
            stroke.palmMute === true || articulation === "palm-mute";
          const hold =
            override === undefined ? defaultHold : duration(override);
          assert(
            (releases[string] ?? 0) <= at + 1e-8,
            `Overlapping notes on string ${6 - string}`,
          );
          releases[string] = at + hold;
          const { midi } = guitarPosition({ string }, fret);
          assert(midi !== null, "Muted position");
          const pitch = midiToNotation(midi);
          notes.push({
            id: `${onset}-${string}`,
            beat,
            duration: hold / 6,
            ...(group ? { group } : {}),
            swing,
            bar,
            string,
            fret,
            midi,
            pitchClass: midi % 12,
            octave: pitch.octave,
            noteName: pitch.name,
            syllable: "",
            chord,
            chordRoot,
            ...songDegree(midi % 12, chordRoot),
            voice:
              hold > ticks
                ? `held-${string}`
                : part === 0
                  ? "melody"
                  : `part-${part}`,
            chordId: grouped ? onset : undefined,
            ...(dynamic ? { dynamic } : {}),
            ...(accent ? { accent } : {}),
            ...(releaseMs ? { releaseMs } : {}),
            ...(palmMute ? { palmMute } : {}),
            ...(direction
              ? {
                  strumMs:
                    (direction === "down" ? part : strings - 1 - part) * 9,
                  pick: direction,
                  strumDuration: ticks / 6,
                }
              : {}),
            strum:
              grouped && (!expressive || direction)
                ? {
                    kind: "full",
                    direction: direction ?? "down",
                    frets,
                    ...(palmMute ? { palmMute } : {}),
                  }
                : undefined,
            ...(grouped && extended && !expressive && !direction
              ? { implicitStrum: true }
              : {}),
            ...(graceFret === undefined ? {} : { graceFret }),
            ...(parsedGesture ? { gesture: parsedGesture } : {}),
            technique:
              part === 0
                ? (technique ?? (palmMute && !parsedGesture ? "PM" : undefined))
                : undefined,
          });
          if (tremolo) {
            const original = notes.pop();
            assert(original, "Missing tremolo attack");
            const span = original.duration / tremolo;
            assert(
              [0.125, 0.25, 0.5, 1].includes(span),
              "Unsupported tremolo subdivision",
            );
            for (let i = 0; i < tremolo; i++)
              notes.push({
                ...original,
                id: i ? `${original.id}-pick-${i}` : original.id,
                beat: beat + span * i,
                duration: span,
                pick: i % 2 ? "up" : "down",
                accent: !!accent && i === 0,
                technique: i ? undefined : "trem.",
              });
          }
          part++;
        });
      }
      assert(offset === barTicks, `Expected ${barTicks} ticks, got ${offset}`);
    } catch (error) {
      throw new Error(`${id}, bar ${bar + 1}: ${error}`);
    }
  }
  assert(notes.length, "Song contains only rests");
  const song: HighwaySong = {
    id,
    title: text(data.title, "title"),
    subtitle:
      data.subtitle === undefined ? "" : text(data.subtitle, "subtitle"),
    bpm,
    timeSignature: [meter[0], meter[1]],
    pickup: 0,
    bars: bars.length,
    beatsPerBar,
    loopBeats: beatsPerBar * bars.length,
    chords,
    notes,
    rests,
    ...(rakes.length ? { rakes } : {}),
  };
  // Validate real notation constraints, including split ties and complete tuplets.
  for (const event of songRhythmChart(song).events) {
    if (event.value === 32)
      assert(
        expressive || (extended && event.beam),
        `Isolated 32nd notes and rests require v1.2: ${event.id}`,
      );
  }
  return song;
}

export function compileSongLibrary(
  files: Record<string, string>,
  reserved: readonly HighwaySong[],
) {
  const ids = new Set(reserved.map((s) => s.id));
  return Object.keys(files)
    .sort()
    .map((path) => {
      try {
        const song = compileSong(JSON.parse(files[path] ?? ""));
        assert(!ids.has(song.id), `Duplicate song ID: ${song.id}`);
        assert(
          path.split("/").at(-1) === `${song.id}.json`,
          "Filename must match the song ID",
        );
        ids.add(song.id);
        return song;
      } catch (error) {
        throw new Error(`${path}: ${error}`);
      }
    });
}
