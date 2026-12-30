export type InputRoute = "tuner" | "study" | "chord" | "note";

// StudyListener resolves individual notes, strums and simultaneous voices
// against the current score group. Its worker needs the mono onset stream.
export function inputRoute(
  tuning: boolean,
  mixedStudy: boolean,
  playlistChord: boolean,
  chordEvent: boolean,
): InputRoute {
  if (tuning) return "tuner";
  if (mixedStudy || playlistChord) return "study";
  return chordEvent ? "chord" : "note";
}

export function ownsAttack(start: number, end: number, beat: number) {
  return (beat >= start || start === 0) && beat < end;
}
