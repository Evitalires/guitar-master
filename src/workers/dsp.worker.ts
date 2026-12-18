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
  | { type: "samples"; samples: Float32Array; firstFrame: number };

let analyzer: CaptureAnalyzer | undefined;
const emit = (message: DspAnalysisMessage) => self.postMessage(message);

self.onmessage = (event: MessageEvent<DspWorkerInMessage>) => {
  const msg = event.data;
  if (msg.type === "init") {
    analyzer = new CaptureAnalyzer(msg.sampleRate, msg.polyphonic);
    if (msg.sab) {
      const ring = new AudioRingBuffer(msg.sab);
      const samples = new Float32Array(4096);
      const frames = new Float64Array(samples.length);
      setInterval(() => {
        const n = ring.pop(samples, frames);
        if (!n) return;
        const start = frames[0];
        const end = frames[n - 1];
        // Discard a torn window. The next contiguous block forces recalibration.
        if (start !== undefined && end === start + n - 1)
          analyzer?.push(samples.subarray(0, n), start, emit);
      }, 20);
    }
  } else if (msg.type === "set-mode") {
    analyzer?.setMode(msg.polyphonic);
  } else {
    analyzer?.push(msg.samples, msg.firstFrame, emit);
  }
};
