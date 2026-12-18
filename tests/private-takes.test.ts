import { afterEach, beforeEach, expect, it } from "bun:test";
import { PrivateTakes } from "../src/audio/private-takes";

class Recorder {
  static last: Recorder;
  state = "inactive";
  mimeType = "audio/webm";
  ondataavailable?: (event: { data: Blob }) => void;
  onstop?: () => void;
  onerror?: () => void;
  start() {
    Recorder.last = this;
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
  }
  finish() {
    this.ondataavailable?.({ data: new Blob(["audio"]) });
    this.onstop?.();
  }
}

const original = Object.getOwnPropertyDescriptor(globalThis, "MediaRecorder");
const stream = {} as MediaStream;
beforeEach(() => {
  Object.defineProperty(globalThis, "MediaRecorder", {
    configurable: true,
    value: Recorder,
  });
});
afterEach(() => {
  if (original) Object.defineProperty(globalThis, "MediaRecorder", original);
  else Reflect.deleteProperty(globalThis, "MediaRecorder");
});

it("waits for the last audio chunk, keeps two takes and releases each private URL", async () => {
  const states: string[] = [];
  let urls: string[] = [];
  const takes = new PrivateTakes((state, next) => {
    states.push(state);
    urls = next;
  });
  for (let i = 0; i < 2; i++) {
    takes.start(stream);
    takes.stop();
    takes.stop();
    expect(urls.length).toBe(i);
    Recorder.last.finish();
  }
  takes.start(stream);
  expect(states).toEqual([
    "recording",
    "finishing",
    "idle",
    "recording",
    "finishing",
    "idle",
  ]);
  const [first, second] = urls;
  if (!first || !second) throw Error("Missing take");
  expect(await (await fetch(first)).text()).toBe("audio");
  takes.delete(first);
  expect(urls).toEqual([second]);
  takes.dispose();
  expect(
    await fetch(first).then(
      () => true,
      () => false,
    ),
  ).toBe(false);
  expect(
    await fetch(second).then(
      () => true,
      () => false,
    ),
  ).toBe(false);
});
it("ignores callbacks from failed or disposed recordings and permits a retry", () => {
  const states: string[] = [];
  const takes = new PrivateTakes((state) => states.push(state));
  takes.start(stream);
  const lateStop = Recorder.last.onstop;
  Recorder.last.onerror?.();
  takes.start(stream);
  lateStop?.();
  const active = Recorder.last;
  takes.dispose();
  active.finish();
  expect(active.state).toBe("inactive");
  expect(states).toEqual(["recording", "error", "recording"]);
});
