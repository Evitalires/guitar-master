import { describe, expect, it } from "bun:test";
import type { NotationEvent } from "../src/engine/notation";
import {
  STAFF_BARLINE_GUTTER,
  STAFF_BOTTOM_Y,
  STAFF_LINE_GAP,
  STAFF_SLOT_WIDTH,
  STAFF_START_X,
  TAB_TOP,
  layoutStaff,
  ledgerLineYs,
  needsLedger,
  staffLineYs,
  staffStepY,
} from "../src/ui/components/staff";

const PHRASE: readonly NotationEvent[] = [
  { kind: "note", pitchClass: 0, octave: 4, value: 4 },
  { kind: "rest", value: 4 },
  { kind: "note", pitchClass: 4, octave: 4, value: 8, string: 5, fret: 0 },
  { kind: "note", pitchClass: 9, octave: 5, value: 2, string: 1, fret: 1 },
];

describe("staff geometry", () => {
  it("places five lines one gap apart", () => {
    expect(staffLineYs()).toEqual([20, 28, 36, 44, 52]);
    expect(staffLineYs()[4]).toBe(STAFF_BOTTOM_Y);
  });

  it("maps treble steps to the expected line positions", () => {
    expect(staffStepY(30)).toBe(52); // E4 bottom line
    expect(staffStepY(34)).toBe(36); // B4 middle line
    expect(staffStepY(38)).toBe(20); // F5 top line
    expect(staffStepY(28)).toBe(52 + STAFF_LINE_GAP); // C4 below the staff
  });

  it("maps bass clef steps independently", () => {
    expect(staffStepY(18, "bass")).toBe(52); // G2 bottom line
    expect(staffStepY(22, "bass")).toBe(36); // D3 middle line
    expect(staffStepY(26, "bass")).toBe(20); // A3 top line
  });

  it("adds ledger lines only outside the staff", () => {
    expect(needsLedger(34)).toBe(false);
    expect(needsLedger(28)).toBe(true);
    expect(needsLedger(40)).toBe(true);
    expect(ledgerLineYs(28)).toEqual([60]);
    expect(ledgerLineYs(26)).toEqual([60, 68]);
    expect(ledgerLineYs(40)).toEqual([12]);
    expect(ledgerLineYs(34)).toEqual([]);
  });
});

describe("staff layout", () => {
  it("advances one slot per event and reserves the clef margin", () => {
    const layout = layoutStaff(PHRASE);
    expect(layout.events.map((event) => event.x)).toEqual([
      STAFF_START_X,
      STAFF_START_X + STAFF_SLOT_WIDTH,
      STAFF_START_X + STAFF_SLOT_WIDTH * 2,
      STAFF_START_X + STAFF_SLOT_WIDTH * 3,
    ]);
    expect(layout.width).toBe(
      STAFF_START_X + PHRASE.length * STAFF_SLOT_WIDTH + 22,
    );
    expect(layout.tabLineYs).toHaveLength(6);
    expect(layout.tabLineYs[0]).toBe(TAB_TOP);
    expect(layout.height).toBeGreaterThan(TAB_TOP + 35);
  });

  it("keeps rests off the pitch axis and notes on it", () => {
    const layout = layoutStaff(PHRASE);
    expect(layout.events[0]?.y).toBe(60); // C4 below the staff
    expect(layout.events[1]?.y).toBe(0); // rest has no pitch position
    expect(layout.events[3]?.ledgers).toEqual([12]); // A5 sits on a ledger line
  });

  it("honours a custom left margin and slot width", () => {
    const layout = layoutStaff(PHRASE.slice(0, 2), {
      startX: 100,
      slotWidth: 40,
    });
    expect(layout.events.map((event) => event.x)).toEqual([100, 140]);
    expect(layout.width).toBe(100 + 80 + 22);
  });

  it("lands the first barline after a pickup", () => {
    const layout = layoutStaff(PHRASE, {
      rhythmic: true,
      beatsPerMeasure: 3,
      pickupBeats: 1,
    });
    expect(layout.barlines[0]).toBe(
      STAFF_START_X + STAFF_SLOT_WIDTH - STAFF_BARLINE_GUTTER,
    );
    expect(layout.barlines[1]).toBe(
      STAFF_START_X + 4 * STAFF_SLOT_WIDTH - STAFF_BARLINE_GUTTER,
    );
  });

  it("trims the reserved TAB band for a standard-only staff", () => {
    const withTab = layoutStaff(PHRASE);
    const withoutTab = layoutStaff(PHRASE, { showTab: false });
    expect(withoutTab.height).toBe(STAFF_BOTTOM_Y + 48);
    expect(withoutTab.height).toBeLessThan(withTab.height);
    expect(withoutTab.tabLineYs).toHaveLength(6);
  });
});
