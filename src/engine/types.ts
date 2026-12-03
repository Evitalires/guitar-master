export type ScaffoldingStage = 1 | 2 | 3;

export type LabelMode = "fret" | "letter" | "int" | "sol" | "none";

export type ColorMode = "deg" | "pos";

export type PlayMode = "along" | "wait";

export type ScaleName =
  | "Major (Ionian)"
  | "Dorian"
  | "Phrygian"
  | "Lydian"
  | "Mixolydian"
  | "Natural minor (Aeolian)"
  | "Locrian"
  | "Harmonic minor"
  | "Melodic minor"
  | "Major pentatonic"
  | "Minor pentatonic"
  | "Blues";

export type ChordQualityId = "M" | "m" | "7" | "m7" | "maj7" | "5";

export type EventHitStatus = 0 | 1 | 2; // 0: pending, 1: hit, 2: miss

export interface NoteEvent {
  readonly kind: "note";
  readonly beat: number;
  readonly duration: number;
  readonly pitchClass: number;
  readonly row: number; // 0 (high e) .. 5 (low E)
  readonly fret: number;
  readonly degree: number; // 1..7
  readonly intervalLabel: string;
  readonly noteName: string;
  readonly solfege: string;
}

export interface ChordEvent {
  readonly kind: "chord";
  readonly beat: number;
  readonly duration: number;
  readonly name: string;
  readonly colorHex: string;
  readonly pitchClasses: readonly number[];
  readonly rootPitchClass: number;
  readonly frets: readonly (number | null)[]; // 6 strings: low E (idx 0) -> high e (idx 5)
}

export type TimelineEvent = NoteEvent | ChordEvent;

export type QueueItemDraft =
  | {
      readonly type: "scale";
      readonly root: number; // 0..11
      readonly scale: ScaleName;
    }
  | {
      readonly type: "chord";
      readonly root: number; // 0..11
      readonly quality: ChordQualityId;
    };

export type QueueItem = QueueItemDraft & { readonly id: string };

export interface SrsCardState {
  readonly itemId: string;
  readonly masteryScore: number; // 0..1
  readonly easeFactor: number;
  readonly intervalHours: number;
  readonly repetitions: number;
  readonly lastPracticedAt: number;
  readonly dueAt: number;
}

export interface ElectiveTemplate {
  readonly id: string;
  readonly category: "Genres" | "Techniques" | "Ear Training";
  readonly title: string;
  readonly description: string;
  readonly items: readonly QueueItemDraft[];
}

export interface PitchReading {
  readonly midi: number;
  readonly nearestMidi: number;
  readonly pitchClass: number;
  readonly cents: number;
}

export interface Exercise {
  readonly id: string;
  readonly title: string;
  readonly tempo: number;
  readonly tuning: readonly string[];
  readonly timeSignature: readonly [number, number];
  readonly keyCenter: string;
  readonly events: readonly TimelineEvent[];
}
