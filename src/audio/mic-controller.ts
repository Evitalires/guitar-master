import type { PitchReading } from "../engine/types";
import type {
  DspAnalysisMessage,
  DspWorkerInMessage,
} from "../workers/dsp.worker";
import workletUrl from "./mic-worklet.ts?worker&url";
import { createAudioRingBuffer } from "./ring-buffer";

export interface MicAnalysisSnapshot {
  readonly rms: number;
  readonly clarity: number;
  readonly pitchClass: number | null;
  readonly cents: number | null;
  readonly frequency: number | null;
  readonly chroma: readonly number[] | null;
  readonly timestamp: number;
}

export interface MicSignalSnapshot {
  readonly level: number;
  readonly pitchClarity: number | null;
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
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private worker: Worker | null = null;
  private threshold = 0.015;
  private calibrating = false;
  private calibrationMaxRms = 0;
  private calibrationTimer: ReturnType<typeof setTimeout> | null = null;
  private lastSignalUpdateMs = Number.NEGATIVE_INFINITY;
  private active = false;

  isActive(): boolean {
    return this.active;
  }

  getThreshold(): number {
    return this.threshold;
  }

  setPolyphonic(polyphonic: boolean): void {
    if (!this.worker) return;
    const msg: DspWorkerInMessage = { type: "set-mode", polyphonic };
    this.worker.postMessage(msg);
  }

  async start(
    audioContext: AudioContext,
    polyphonic: boolean,
    callbacks: MicControllerCallbacks,
  ): Promise<boolean> {
    if (this.active) return true;

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      this.ctx = audioContext;
      await this.ctx.resume();
      await this.ctx.audioWorklet.addModule(workletUrl);

      this.sourceNode = this.ctx.createMediaStreamSource(this.stream);
      this.workletNode = new AudioWorkletNode(this.ctx, "guitar-mic-processor");
      this.sourceNode.connect(this.workletNode);

      const useSab =
        typeof SharedArrayBuffer !== "undefined" &&
        Boolean(globalThis.crossOriginIsolated);
      const sab = useSab ? createAudioRingBuffer(16384) : null;

      this.worker = new Worker(
        new URL("../workers/dsp.worker.ts", import.meta.url),
        { type: "module" },
      );

      const initWorker: DspWorkerInMessage = {
        type: "init",
        sampleRate: this.ctx.sampleRate,
        sab,
        polyphonic,
      };
      this.worker.postMessage(initWorker);

      if (sab) {
        this.workletNode.port.postMessage({ type: "init", sab });
      } else {
        this.workletNode.port.onmessage = (
          ev: MessageEvent<{ type: string; samples?: Float32Array }>,
        ) => {
          if (ev.data.type === "samples" && ev.data.samples && this.worker) {
            const msg: DspWorkerInMessage = {
              type: "samples",
              samples: ev.data.samples,
            };
            this.worker.postMessage(msg, [ev.data.samples.buffer]);
          }
        };
      }

      this.calibrating = true;
      this.calibrationMaxRms = 0;
      this.lastSignalUpdateMs = Number.NEGATIVE_INFINITY;
      this.active = true;
      callbacks.onStatus(
        "calibrating",
        "Calibrating: stay quiet for 2 seconds...",
      );

      this.worker.onmessage = (event: MessageEvent<DspAnalysisMessage>) => {
        const data = event.data;
        if (data.timestamp - this.lastSignalUpdateMs >= 50) {
          callbacks.onSignal({
            level: Math.min(10, Math.max(0, Math.round(data.rms * 250))),
            pitchClarity:
              data.reading === null
                ? null
                : Math.min(10, Math.max(0, Math.round(data.clarity * 10))),
          });
          this.lastSignalUpdateMs = data.timestamp;
        }
        if (this.calibrating) {
          this.calibrationMaxRms = Math.max(this.calibrationMaxRms, data.rms);
          return;
        }
        if (data.rms < this.threshold) {
          return;
        }
        const reading: PitchReading | null = data.reading;
        callbacks.onAnalysis({
          rms: data.rms,
          clarity: data.clarity,
          pitchClass: reading ? reading.pitchClass : null,
          cents: reading ? reading.cents : null,
          frequency: data.frequency,
          chroma: data.chroma,
          timestamp: data.timestamp,
        });
      };

      this.calibrationTimer = setTimeout(() => {
        this.calibrating = false;
        this.threshold = Math.max(0.012, this.calibrationMaxRms * 2.5);
        callbacks.onCalibrated(this.threshold);
        callbacks.onStatus(
          "listening",
          "Listening. Play what reaches the green line.",
        );
      }, 2000);

      return true;
    } catch {
      this.stop(callbacks);
      callbacks.onStatus(
        "error",
        "Microphone unavailable here. You can still tap notes and chords to score them.",
      );
      return false;
    }
  }

  stop(callbacks?: Pick<MicControllerCallbacks, "onStatus">): void {
    if (this.calibrationTimer !== null) {
      clearTimeout(this.calibrationTimer);
      this.calibrationTimer = null;
    }
    this.calibrating = false;
    this.active = false;

    if (this.workletNode) {
      this.workletNode.port.postMessage({ type: "stop" });
      this.workletNode.disconnect();
      this.workletNode = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    if (this.worker) {
      const stopMsg: DspWorkerInMessage = { type: "stop" };
      this.worker.postMessage(stopMsg);
      this.worker.terminate();
      this.worker = null;
    }

    callbacks?.onStatus(
      "off",
      "Microphone off. Tap a note or chord to score it.",
    );
  }
}
