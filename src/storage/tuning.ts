import { openDB } from "idb";
import {
  type AcousticProfile,
  type Levels,
  TUNER_FLOOR,
  emptyLevels,
  validResponse,
} from "../engine/tuner";

// Device-local only. Keep input identifiers out of exported practice sessions.
export const guitars = [
  "Acoustic · steel",
  "Classical · nylon",
  "Electric",
  "Mixed strings",
];
export function blankTuning() {
  return {
    active: -1,
    profiles: [] as {
      name: string;
      type: string;
      frets?: number;
      levels: Levels;
      response?: AcousticProfile;
      chords?: Record<string, number[][]>;
    }[],
  };
}
export type Tuning = ReturnType<typeof blankTuning>;

export function restoreTuning(data: Partial<Tuning> | undefined) {
  const result = blankTuning();
  if (!Array.isArray(data?.profiles)) return result;
  for (const [i, profile] of data.profiles.entries()) {
    const legacy = Array.isArray(profile);
    const raw = legacy ? profile : profile?.levels;
    if (!Array.isArray(raw)) continue;
    const levels = emptyLevels().map((_, row) => {
      const level = raw[row];
      return Number.isFinite(level) && level >= TUNER_FLOOR && level < 0.95
        ? level
        : null;
    });
    if (legacy && !levels.some(Boolean)) continue;
    if (data.active === i) result.active = result.profiles.length;
    const chords: Record<string, number[][]> = {};
    for (const [key, values] of Object.entries(profile.chords ?? {})) {
      if (
        /^(?:x|[0-9]{1,2})(?:,(?:x|[0-9]{1,2})){5}$/.test(key) &&
        Array.isArray(values) &&
        values.length === 3 &&
        values.every(
          (row) =>
            Array.isArray(row) &&
            row.length >= 2 &&
            row.length <= 16 &&
            row.every((n) => Number.isInteger(n) && n >= 0 && n <= 127),
        )
      )
        chords[key] = values;
    }
    result.profiles.push({
      ...(Array.isArray(profile.response)
        ? {
            response: levels.map((level, i) => {
              const r = profile.response?.[i];
              return level && validResponse(r)
                ? {
                    second: r.second,
                    third: r.third,
                    noise: r.noise,
                    cents: r.cents,
                  }
                : null;
            }),
          }
        : {}),
      ...(Object.keys(chords).length ? { chords } : {}),
      name:
        typeof profile.name === "string" && profile.name.trim()
          ? profile.name.trim().slice(0, 36)
          : i === 0
            ? "My guitar"
            : `Guitar ${i + 1}`,
      type: guitars.includes(profile.type) ? profile.type : "Mixed strings",
      frets:
        typeof profile.frets === "number" &&
        Number.isInteger(profile.frets) &&
        profile.frets >= 1 &&
        profile.frets <= 24
          ? profile.frets
          : 24,
      levels,
    });
  }
  if (result.active < 0 && result.profiles.length) result.active = 0;
  return result;
}

function database() {
  return openDB("guitar-master-tuning", 1, {
    upgrade(db) {
      db.createObjectStore("inputs");
    },
  });
}

export async function loadTuning(device: string): Promise<Tuning> {
  const db = await database();
  try {
    const data = await db.get("inputs", device);
    return restoreTuning(data);
  } finally {
    db.close();
  }
}

export async function saveTuning(device: string, tuning: Tuning) {
  const db = await database();
  try {
    await db.put("inputs", tuning, device);
  } finally {
    db.close();
  }
}
