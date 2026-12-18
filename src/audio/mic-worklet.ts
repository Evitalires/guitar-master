import { AudioRingBuffer } from "./ring-buffer";
declare const currentFrame: number;

declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
  process(
    inputs: Float32Array[][],
    outputs: Float32Array[][],
    parameters: Record<string, Float32Array>,
  ): boolean;
}

declare function registerProcessor(
  name: string,
  processorCtor: new () => AudioWorkletProcessor,
): void;

type WorkletMessage =
  | { type: "init"; sab: SharedArrayBuffer }
  | { type: "stop" };

class GuitarMicProcessor extends AudioWorkletProcessor {
  private ring: AudioRingBuffer | null = null;
  private active = true;

  constructor() {
    super();
    this.port.onmessage = (event: MessageEvent<WorkletMessage>) => {
      if (event.data.type === "init") {
        this.ring = new AudioRingBuffer(event.data.sab);
      } else if (event.data.type === "stop") {
        this.active = false;
      }
    };
  }

  override process(inputs: Float32Array[][]): boolean {
    if (!this.active) {
      return false;
    }
    const channel = inputs[0]?.[0];
    if (!channel || channel.length === 0) {
      return true;
    }

    if (this.ring) {
      this.ring.push(channel, currentFrame);
    } else {
      // Fallback when SharedArrayBuffer / crossOriginIsolated is unavailable
      const copy = new Float32Array(channel.length);
      copy.set(channel);
      this.port.postMessage(
        { type: "samples", samples: copy, firstFrame: currentFrame },
        [copy.buffer],
      );
    }
    return true;
  }
}

registerProcessor("guitar-mic-processor", GuitarMicProcessor);
