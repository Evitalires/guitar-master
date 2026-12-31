import { describe, expect, it } from "bun:test";
import { createTemporalProjection } from "../src/engraving/temporal";
import {
  HIGHWAY_HIT_LATERAL,
  HIGHWAY_TRAVEL_SPAN,
  SONG_BEAT_WIDTH,
  SONG_GUTTER,
  type TabAttack,
  joinedTabStrums,
  layoutTabAttacks,
  practiceStartX,
  songPillX,
} from "../src/renderer/highway-projection";

function attack(
  id: string,
  x: number,
  durationWidth: number,
  strings = 1,
  kind: TabAttack["kind"] = "note",
): TabAttack {
  return { id, x, durationWidth, strings, kind };
}

describe("Unified TAB attack geometry", () => {
  it("matches staff, strum and playhead coordinates at normal and compound-meter zoom", () => {
    for (const viewport of [553, 1152]) {
      const startX = practiceStartX(viewport);
      for (const beatWidth of [80, 160]) {
        const staff = createTemporalProjection({ startX, beatWidth });
        const length = 6;
        for (const beat of [0, 1 / 6, 0.75, 1.5, 2.5]) {
          for (const clockBeat of [0, beat, 5.999]) {
            const travel = (beat / length) * HIGHWAY_TRAVEL_SPAN;
            const scroll =
              (clockBeat / length) * HIGHWAY_TRAVEL_SPAN - HIGHWAY_HIT_LATERAL;
            const tabX =
              songPillX(travel, scroll, length, 0, startX, beatWidth) +
              SONG_GUTTER;
            expect(tabX).toBeCloseTo(
              staff.xAt(beat) - clockBeat * beatWidth,
              6,
            );
            if (clockBeat === beat) expect(tabX).toBeCloseTo(startX, 6);
          }
        }
      }
    }
  });

  it("joins direct strums across a change in string range and breaks at silence or a collision", () => {
    const attacks = [
      attack("first", 0, 40, 0b011100, "chord"),
      attack("repeat", 40, 40, 0b011100, "repeat"),
      attack("change", 80, 40, 0b011110, "chord"),
      attack("after-rest", 130, 100, 0b011110, "chord"),
      attack("note", 170, 55, 0b000010),
      attack("next-chord", 230, 40, 0b011110, "chord"),
    ];
    const layout = layoutTabAttacks(attacks, 320);
    const runs = joinedTabStrums(
      attacks
        .filter(({ kind }) => kind !== "note")
        .map(({ id }) => {
          const geometry = layout.get(id);
          if (!geometry) throw new Error("Missing strum geometry");
          return {
            id,
            first: id === "first" || id === "repeat" ? 2 : 1,
            last: 4,
            geometry,
          };
        }),
    );
    expect(runs.map((run) => run.map(({ id }) => id))).toEqual([
      ["first", "repeat", "change"],
    ]);
  });

  it("keeps exact handoffs flush and leaves clearance across a rest or overlap", () => {
    for (const [duration, gap] of [
      [20, 0],
      [16, 3],
      [60, 3],
    ] as const) {
      const layout = layoutTabAttacks(
        [attack("a", 0, duration), attack("b", 20, 20)],
        100,
      );
      const a = layout.get("a");
      const b = layout.get("b");
      expect(a?.right).toBe(10 - gap);
      expect(b?.left).toBe(10);
      expect(a?.onset).toBe(0);
      expect(a?.sustainEnd).toBe(duration);
      expect(b?.onset).toBe(20);
    }
  });

  it("restricts only shared strings and includes the whole chord body span", () => {
    const layout = layoutTabAttacks(
      [
        attack("chord", 0, 160, 0b1110, "chord"),
        attack("bass", 8, 40, 0b0001),
        attack("inner", 22, 20, 0b0100),
      ],
      320,
    );
    expect(layout.get("bass")?.compact).toBe(false);
    expect(layout.get("chord")?.right).toBeLessThanOrEqual(9);
    expect(layout.get("chord")?.sustainEnd).toBe(160);
    expect(layout.get("inner")?.onset).toBe(22);
  });

  it("fills the sustain when there is room and keeps the head inset stable", () => {
    for (const kind of ["note", "chord", "repeat", "muted"] as const) {
      const layout = layoutTabAttacks(
        [attack("short", 0, 8, 1, kind), attack("long", 80, 200, 1, kind)],
        320,
      );
      const short = layout.get("short");
      const long = layout.get("long");
      if (!short || !long) throw new Error("Missing attack bounds");
      expect(long.left - 80).toBe(short.left);
      expect(long?.right).toBe(280);
      expect(long?.sustainEnd).toBe(280);
    }
  });

  it("fills through a direct handoff and chooses the full chord at the width threshold", () => {
    const layout = layoutTabAttacks(
      [
        attack("chord", 0.1, 43, 0b0110, "chord"),
        attack("repeat", 43.1, 100, 0b0110, "repeat"),
      ],
      200,
    );
    expect(layout.get("chord")?.right).toBeCloseTo(29.1, 8);
    expect(layout.get("chord")?.right).toBe(layout.get("repeat")?.left);
    expect(layout.get("chord")?.compact).toBe(false);
    expect(layout.get("repeat")?.right).toBeCloseTo(143.1, 8);
  });

  it("uses compact geometry at dense lead arrivals and strums, including a loop seam", () => {
    const layout = layoutTabAttacks(
      [
        attack("start", 0, 8),
        attack("hammer-arrival", 8, 5),
        attack("pull-arrival", 13, 60),
        attack("last-strum", 96, 4, 1, "repeat"),
      ],
      100,
    );
    expect(layout.get("start")?.left).toBe(-2);
    expect(layout.get("last-strum")?.right).toBe(98);
    expect(layout.get("hammer-arrival")?.compact).toBe(true);
    expect(layout.get("hammer-arrival")?.onset).toBe(8);
    expect(layout.get("pull-arrival")?.onset).toBe(13);
    expect(layout.get("pull-arrival")?.sustainEnd).toBe(73);
  });

  it("preserves simultaneous onsets and the independent duration of each voice", () => {
    const layout = layoutTabAttacks(
      [
        attack("strum", 20, 110, 0b0110, "chord"),
        attack("lead", 20, 25, 0b0010),
        attack("bass", 20, 80, 0b0001),
      ],
      160,
    );
    expect(layout.get("strum")).toMatchObject({
      onset: 20,
      sustainEnd: 130,
      simultaneous: true,
    });
    expect(layout.get("lead")).toMatchObject({
      onset: 20,
      sustainEnd: 45,
      simultaneous: true,
    });
    expect(layout.get("bass")).toMatchObject({
      onset: 20,
      sustainEnd: 100,
      simultaneous: false,
    });
  });

  it("translates collision bounds with the same onset after scroll, resize, and lap rollover", () => {
    const length = 2;
    const period = length * SONG_BEAT_WIDTH;
    const late = attack("late", period - 8, 20);
    const early = attack("early", 0, 16);
    const layout = layoutTabAttacks([late, early], period);
    const lateBody = layout.get(late.id);
    const earlyBody = layout.get(early.id);
    if (!lateBody || !earlyBody) throw new Error("Missing attack bounds");
    for (const width of [553, 1152]) {
      for (const beat of [0, length - 0.001, length]) {
        const project = (event: TabAttack, lap: number) =>
          songPillX(
            (event.x / period) * HIGHWAY_TRAVEL_SPAN,
            (beat / length) * HIGHWAY_TRAVEL_SPAN - HIGHWAY_HIT_LATERAL,
            length,
            lap,
            practiceStartX(width),
          );
        expect(project(early, 1) - project(late, 0)).toBeCloseTo(8, 6);
        expect(
          project(early, 1) + earlyBody.left - earlyBody.onset,
        ).toBeGreaterThanOrEqual(
          project(late, 0) + lateBody.right - lateBody.onset,
        );
      }
    }
  });
});
