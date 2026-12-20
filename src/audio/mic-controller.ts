import type { DspAnalysisMessage } from "../workers/capture";
import type { DspWorkerInMessage } from "../workers/dsp.worker";
import workletUrl from "./mic-worklet.ts?worker&url";
import { createAudioRingBuffer } from "./ring-buffer";

export type MicAnalysisSnapshot = DspAnalysisMessage & {
  attackSample: number;
  deliveredMs: number;
};
export interface MicSignalSnapshot {
  readonly level: number;
  readonly pitchClarity: number | null;
  readonly midi: number | null;
}
export interface MicControllerCallbacks {
  onStatus: (
    status: "calibrating" | "listening" | "off" | "error",
    message: string,
  ) => void;
  onAnalysis: (snapshot: MicAnalysisSnapshot) => void;
  onSignal: (snapshot: MicSignalSnapshot) => void;
  onCalibrated: (threshold: number) => void;
}

export class MicController {
  private stream?: MediaStream;
  private source?: MediaStreamAudioSourceNode;
  private worklet?: AudioWorkletNode;
  private worker?: Worker;
  private active = false;
  private generation = 0;
  private polyphonic = false;
  private threshold: number | null = null;
  private watchdog?: ReturnType<typeof setTimeout>;

  isActive() {
    return this.active;
  }
  getThreshold() {
    return this.threshold;
  }
  recordingInput() {
    return this.threshold === null ? undefined : this.stream;
  }

  setPolyphonic(polyphonic: boolean) {
    this.polyphonic = polyphonic;
    this.worker?.postMessage({
      type: "set-mode",
      polyphonic,
    } satisfies DspWorkerInMessage);
  }

  async start(
    ctx: AudioContext,
    polyphonic: boolean,
    callbacks: MicControllerCallbacks,
  ): Promise<boolean> {
    if (this.active) return false;
    this.active = true;
    this.polyphonic = polyphonic;
    const generation = ++this.generation;
    const current = () => generation === this.generation;
    const fail = () => {
      if (!current()) return;
      this.stop();
      callbacks.onStatus(
        "error",
        "Input unavailable. Retry or keep practising by tapping.",
      );
    };
    callbacks.onStatus("calibrating", "Waiting for microphone access…");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      if (!current()) {
        for (const track of stream.getTracks()) track.stop();
        return false;
      }
      this.stream = stream;
      const track = stream.getAudioTracks()[0];
      if (!track || track.readyState === "ended")
        throw new Error("No live input");
      track.onended = track.onmute = fail;
      await ctx.resume();
      if (!current()) return false;
      await ctx.audioWorklet.addModule(workletUrl);
      if (!current()) return false;

      const source = ctx.createMediaStreamSource(stream);
      this.source = source;
      const worklet = new AudioWorkletNode(ctx, "guitar-mic-processor", {
        numberOfOutputs: 0,
      });
      this.worklet = worklet;
      const worker = new Worker(
        new URL("../workers/dsp.worker.ts", import.meta.url),
        { type: "module" },
      );
      this.worker = worker;
      worker.onerror = worker.onmessageerror = worklet.onprocessorerror = fail;
      const sab =
        typeof SharedArrayBuffer !== "undefined" &&
        globalThis.crossOriginIsolated
          ? createAudioRingBuffer(16384)
          : null;
      worker.postMessage({
        type: "init",
        sampleRate: ctx.sampleRate,
        sab,
        polyphonic: this.polyphonic,
      } satisfies DspWorkerInMessage);
      if (sab) worklet.port.postMessage({ type: "init", sab });
      else
        worklet.port.onmessage = ({
          data,
        }: MessageEvent<Extract<DspWorkerInMessage, { type: "samples" }>>) => {
          if (current() && data.type === "samples")
            worker.postMessage(data, [data.samples.buffer]);
        };
      const calibrating = () =>
        callbacks.onStatus(
          "calibrating",
          "Stay quiet for 2 seconds to measure room noise.",
        );
      calibrating();
      let lastMeter = Number.NEGATIVE_INFINITY;
      const monitor = () => {
        clearTimeout(this.watchdog);
        this.watchdog = setTimeout(fail, 4000);
      };
      monitor();
      worker.onmessage = ({ data }: MessageEvent<DspAnalysisMessage>) => {
        if (!current()) return;
        const deliveredMs = ctx.currentTime * 1000;
        if (deliveredMs - lastMeter >= 100) {
          monitor();
          lastMeter = deliveredMs;
          callbacks.onSignal({
            level: Math.min(10, Math.round(data.rms * 250)),
            midi:
              data.clarity >= 0.9 && data.rms < 0.95
                ? (data.reading?.nearestMidi ?? null)
                : null,
            pitchClarity: data.reading
              ? Math.min(10, Math.round(data.clarity * 10))
              : null,
          });
        }
        if (data.threshold !== this.threshold) {
          this.threshold = data.threshold;
          if (data.threshold === null) calibrating();
          else {
            callbacks.onCalibrated(data.threshold);
            callbacks.onStatus(
              "listening",
              "Input ready. Check timing calibration in Settings.",
            );
          }
        }
        if (
          data.attackSample !== null &&
          this.threshold !== null &&
          data.rms >= this.threshold
        )
          callbacks.onAnalysis({
            ...data,
            attackSample: data.attackSample,
            deliveredMs,
          });
      };
      source.connect(worklet);
      return true;
    } catch {
      fail();
      return false;
    }
  }

  stop(callbacks?: Pick<MicControllerCallbacks, "onStatus">) {
    this.generation++;
    this.active = false;
    this.threshold = null;
    clearTimeout(this.watchdog);
    this.worker?.terminate();
    this.worker = undefined;
    if (this.worklet) {
      this.worklet.port.postMessage({ type: "stop" });
      this.worklet.port.close();
      this.worklet.disconnect();
      this.worklet = undefined;
    }
    this.source?.disconnect();
    this.source = undefined;
    for (const track of this.stream?.getTracks() ?? []) {
      track.onended = track.onmute = null;
      track.stop();
    }
    this.stream = undefined;
    callbacks?.onStatus("off", "Microphone off. Tap notes to practise.");
  }
}
