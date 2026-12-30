import type { DspAnalysisMessage } from "../workers/capture";
import type { DspWorkerInMessage, ProbeResult } from "../workers/dsp.worker";
import { chirp, probeFrames } from "./latency";
import { MIC_RMS_LIMIT, microphoneLevel } from "./mic-level";
import workletUrl from "./mic-worklet.ts?worker&url";
import { createAudioRingBuffer } from "./ring-buffer";

export type MicAnalysisSnapshot = DspAnalysisMessage & {
  attackSample: number;
  deliveredMs: number;
};
export interface MicSignalSnapshot {
  readonly rms?: number;
  readonly reading: DspAnalysisMessage["reading"];
  readonly level: number;
  readonly activity?: number;
  readonly clipping: boolean;
  readonly pitchClarity: number | null;
  readonly midi: number | null;
}
export interface MicControllerCallbacks {
  onStatus: (
    status: "calibrating" | "listening" | "off" | "error",
    message: string,
  ) => void;
  onAnalysis: (snapshot: MicAnalysisSnapshot) => void;
  onInputFrame?: (frame: DspAnalysisMessage) => void;
  onSignal: (snapshot: MicSignalSnapshot) => void;
  onCalibrated: (threshold: number) => void;
}

export class MicController {
  private stream?: MediaStream;
  private source?: MediaStreamAudioSourceNode;
  private worklet?: AudioWorkletNode;
  private worker?: Worker;
  private tuning = false;
  private diagnostics = false;
  setDiagnostics(enabled: boolean) {
    this.diagnostics = enabled;
    this.worker?.postMessage({
      type: "diagnostics",
      enabled,
    } satisfies DspWorkerInMessage);
  }
  setTuning(enabled: boolean) {
    this.tuning = enabled;
    this.worker?.postMessage({
      type: "tuning",
      enabled,
    } satisfies DspWorkerInMessage);
  }
  private study = false;
  setStudy(enabled: boolean) {
    this.study = enabled;
    this.worker?.postMessage({
      type: "study",
      enabled,
    } satisfies DspWorkerInMessage);
  }
  private active = false;
  private generation = 0;
  private polyphonic = false;
  private threshold: number | null = null;
  private floor?: number;
  private watchdog?: ReturnType<typeof setTimeout>;
  private measurement?: {
    start: number;
    finish: (delay: number | null) => void;
  };

  cancelMeasurement() {
    this.measurement?.finish(null);
  }

  measureDelay(ctx: AudioContext): Promise<number | null> {
    const worker = this.worker;
    if (
      !worker ||
      this.threshold === null ||
      this.measurement ||
      ctx.state !== "running"
    )
      return Promise.resolve(null);
    const rate = ctx.sampleRate;
    const start = Math.ceil((ctx.currentTime + 0.25) * rate);
    return new Promise((resolve) => {
      const sources: AudioBufferSourceNode[] = [];
      const timer = setTimeout(() => this.cancelMeasurement(), 5200);
      const finish = (delay: number | null) => {
        clearTimeout(timer);
        this.measurement = undefined;
        for (const source of sources) {
          source.disconnect();
        }
        worker.postMessage({
          type: "probe",
          start: null,
        } satisfies DspWorkerInMessage);
        resolve(delay);
      };
      this.measurement = { start, finish };
      try {
        const wave = chirp(rate);
        const buffer = ctx.createBuffer(1, wave.length, rate);
        buffer.getChannelData(0).set(wave);
        worker.postMessage({
          type: "probe",
          start,
        } satisfies DspWorkerInMessage);
        for (const frame of probeFrames(start, rate)) {
          const source = ctx.createBufferSource();
          sources.push(source);
          source.buffer = buffer;
          source.connect(ctx.destination);
          source.start(frame / rate);
        }
      } catch {
        finish(null);
      }
    });
  }

  isActive() {
    return this.active;
  }
  inputId() {
    const track = this.stream?.getAudioTracks()[0];
    const id = track?.getSettings().deviceId;
    if (!id) return null;
    return id === "default"
      ? track?.label
        ? `default:${track.label}`
        : null
      : id;
  }
  setFloor(floor: number) {
    if (!this.worker || floor === this.floor) return;
    this.floor = floor;
    this.worker.postMessage({
      type: "set-floor",
      floor,
    } satisfies DspWorkerInMessage);
  }
  getThreshold() {
    return this.threshold;
  }
  recordingInput() {
    return this.threshold === null ? undefined : this.stream;
  }

  setPolyphonic(polyphonic: boolean) {
    if (this.polyphonic === polyphonic) return;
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
    deviceId?: string,
  ): Promise<boolean> {
    if (this.active) return false;
    this.active = true;
    this.polyphonic = polyphonic;
    const generation = ++this.generation;
    const current = () => generation === this.generation;
    const fail = (reason?: unknown) => {
      if (!current()) return;
      this.stop();
      callbacks.onStatus(
        "error",
        reason instanceof DOMException && reason.name === "NotAllowedError"
          ? "Microphone permission denied."
          : reason instanceof DOMException &&
              ["NotFoundError", "OverconstrainedError"].includes(reason.name)
            ? "Selected input unavailable."
            : "Input disconnected or unavailable.",
      );
    };
    callbacks.onStatus("calibrating", "Waiting for microphone access…");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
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
      this.setStudy(this.study);
      this.setTuning(this.tuning);
      if (this.diagnostics) this.setDiagnostics(true);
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
      worker.onmessage = ({
        data,
      }: MessageEvent<DspAnalysisMessage | ProbeResult>) => {
        if (!current()) return;
        if (data.type === "latency") {
          if (this.measurement?.start === data.start)
            this.measurement.finish(data.delay);
          return;
        }
        // Discard packets queued before opening or closing the tuner.
        if (!!data.tunerOnly !== this.tuning) return;
        const deliveredMs = ctx.currentTime * 1000;
        callbacks.onInputFrame?.(data);
        if (deliveredMs - lastMeter >= (this.tuning ? 50 : 100)) {
          monitor();
          lastMeter = deliveredMs;
          callbacks.onSignal({
            rms: data.rms,
            reading:
              data.clarity >= 0.9 && data.rms < MIC_RMS_LIMIT
                ? data.reading
                : null,
            level: microphoneLevel(data.rms),
            activity: Math.min(1, Math.sqrt(data.rms / 0.04)),
            clipping: data.rms >= MIC_RMS_LIMIT,
            midi:
              data.clarity >= 0.9 && data.rms < MIC_RMS_LIMIT
                ? (data.reading?.nearestMidi ?? null)
                : null,
            pitchClarity: data.reading
              ? Math.min(10, Math.round(data.clarity * 10))
              : null,
          });
        }
        if (data.threshold !== this.threshold) {
          const wasCalibrating = this.threshold === null;
          this.threshold = data.threshold;
          if (data.threshold === null) calibrating();
          else if (wasCalibrating) {
            callbacks.onCalibrated(data.threshold);
            callbacks.onStatus(
              "listening",
              "Input ready. Check timing calibration in Settings.",
            );
          }
        }
        if (
          !data.tunerOnly &&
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
    } catch (error) {
      fail(error);
      return false;
    }
  }

  stop(callbacks?: Pick<MicControllerCallbacks, "onStatus">) {
    this.cancelMeasurement();
    this.generation++;
    this.floor = undefined;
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
