import { expect, test } from "bun:test";
import { inputRoute, ownsAttack } from "../src/engine/input-route";
import {
  createPlaylistEntry,
  createPlaylistState,
  removePlaylistEntry,
} from "../src/engine/playlist";
import {
  createPlaylistPlaybackRef,
  getScorablePlaylistEntryId,
} from "../src/engine/playlist-playback";

test("Study scoring owns the onset stream even when a mixed piece opens with a chord", () => {
  expect(inputRoute(false, true, false, true)).toBe("study");
  expect(inputRoute(false, true, false, false)).toBe("study");
  expect(inputRoute(false, false, true, true)).toBe("study");
  expect(inputRoute(false, false, false, true)).toBe("chord");
  expect(inputRoute(false, false, false, false)).toBe("note");
  expect(inputRoute(true, true, true, true)).toBe("tuner");
});
test("Worker delivery after a boundary cannot move an outgoing onset to the next entry", () => {
  expect(ownsAttack(0, 4, -0.1)).toBe(true);
  expect(ownsAttack(0, 4, 4)).toBe(false);
  expect(ownsAttack(4, 8, 3.999)).toBe(false);
  expect(ownsAttack(4, 8, 4)).toBe(true);
});
test("Identical chords have independent score and SRS owners including after removal", () => {
  const a = createPlaylistEntry({ category: "chord", root: 9, quality: "7" });
  const b = createPlaylistEntry(a.artifact);
  const state = createPlaylistState([a, b]);
  const active = createPlaylistPlaybackRef(b);
  expect(getScorablePlaylistEntryId(active, state, a.id)).toBeNull();
  expect(getScorablePlaylistEntryId(active, state, null)).toBeNull();
  expect(getScorablePlaylistEntryId(active, state, b.id)).toBe(b.id);
  expect(
    getScorablePlaylistEntryId(active, removePlaylistEntry(state, b.id), b.id),
  ).toBeNull();
});
