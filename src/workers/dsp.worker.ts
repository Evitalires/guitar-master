import { LatencyProbe } from "../audio/latency";
import { AudioRingBuffer } from "../audio/ring-buffer";
import { CaptureAnalyzer, type DspAnalysisMessage } from "./capture";

export type DspWorkerInMessage =
  | {
      type: "init";
      sampleRate: number;
      sab: SharedArrayBuffer | null;
      polyphonic: boolean;
    }
  | { type: "set-mode"; polyphonic: boolean }
  | { type: "set-floor"; floor: number }
  | { type: "tuning"; enabled: boolean }
  | { type: "study"; enabled: boolean }
  | { type: "diagnostics"; enabled: boolean }
  | { type: "probe"; start: number | null }
  | { type: "samples"; samples: Float32Array; firstFrame: number };

let analyzer: CaptureAnalyzer | undefined;
let probe: LatencyProbe | undefined;
let rate = 0;
let probeStart = 0;
export type ProbeResult = {
  type: "latency";
  start: number;
  delay: number | null;
};
function consume(samples: Float32Array, frame: number) {
  analyzer?.push(samples, frame, emit);
  if (!probe) return;
  const delay = probe.push(samples, frame);
  if (delay === undefined) return;
  probe = undefined;
  self.postMessage({
    type: "latency",
    start: probeStart,
    delay,
  } satisfies ProbeResult);
}
const emit = (message: DspAnalysisMessage) => self.postMessage(message);

self.onmessage = (event: MessageEvent<DspWorkerInMessage>) => {
  const msg = event.data;
  if (msg.type === "init") {
    rate = msg.sampleRate;
    analyzer = new CaptureAnalyzer(msg.sampleRate, msg.polyphonic);
    if (msg.sab) {
      const ring = new AudioRingBuffer(msg.sab);
      const samples = new Float32Array(4096);
      const frames = new Float64Array(samples.length);
      setInterval(() => {
        const n = ring.pop(samples, frames);
        if (!n) return;
        // Preserve valid samples on both sides of a dropped block.
        let from = 0;
        for (let i = 1; i <= n; i++) {
          const start = frames[from];
          if (start === undefined) break;
          if (i === n || frames[i] !== start + i - from) {
            consume(samples.subarray(from, i), start);
            from = i;
          }
        }
      }, 20);
    }
  } else if (msg.type === "probe") {
    probeStart = msg.start ?? 0;
    probe = msg.start === null ? undefined : new LatencyProbe(rate, msg.start);
  } else if (msg.type === "tuning") {
    analyzer?.setTuning(msg.enabled);
  } else if (msg.type === "diagnostics") {
    analyzer?.setDiagnostics(msg.enabled);
  } else if (msg.type === "study") {
    analyzer?.setStudy(msg.enabled);
  } else if (msg.type === "set-floor") {
    analyzer?.setFloor(msg.floor);
  } else if (msg.type === "set-mode") {
    analyzer?.setMode(msg.polyphonic);
  } else {
    consume(msg.samples, msg.firstFrame);
  }
};
