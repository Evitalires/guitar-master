const HEADER_INT32_COUNT = 2; // [0] = writeIdx, [1] = readIdx
const HEADER_BYTES = HEADER_INT32_COUNT * Int32Array.BYTES_PER_ELEMENT;
const SLOT_BYTES =
  Float64Array.BYTES_PER_ELEMENT + Float32Array.BYTES_PER_ELEMENT;

/** Creates a SharedArrayBuffer sized for a lock-free float32 ring buffer. */
export function createAudioRingBuffer(capacity: number): SharedArrayBuffer {
  const safeCapacity = Math.max(1024, Math.floor(capacity));
  const byteLength = HEADER_BYTES + safeCapacity * SLOT_BYTES;
  return new SharedArrayBuffer(byteLength);
}

/** Single-producer single-consumer lock-free ring buffer over SharedArrayBuffer. */
export class AudioRingBuffer {
  private readonly header: Int32Array;
  private readonly data: Float32Array;
  private readonly frames: Float64Array;
  readonly capacity: number;

  constructor(sab: SharedArrayBuffer) {
    this.header = new Int32Array(sab, 0, HEADER_INT32_COUNT);
    this.capacity = (sab.byteLength - HEADER_BYTES) / SLOT_BYTES;
    this.frames = new Float64Array(sab, HEADER_BYTES, this.capacity);
    this.data = new Float32Array(sab, HEADER_BYTES + this.frames.byteLength);
  }

  /** Number of samples currently available to read. */
  availableRead(): number {
    const writeIdx = Atomics.load(this.header, 0);
    const readIdx = Atomics.load(this.header, 1);
    return (writeIdx - readIdx + this.capacity) % this.capacity;
  }

  /** Publish audio and its context frame together. A dropped tail leaves a visible gap. */
  push(samples: Float32Array, firstFrame = 0): number {
    const writeIdx = Atomics.load(this.header, 0);
    const readIdx = Atomics.load(this.header, 1);
    const free = (readIdx - writeIdx - 1 + this.capacity) % this.capacity;
    const toWrite = Math.min(samples.length, free);

    for (let i = 0; i < toWrite; i++) {
      const idx = (writeIdx + i) % this.capacity;
      this.data[idx] = samples[i] ?? 0;
      this.frames[idx] = firstFrame + i;
    }

    Atomics.store(this.header, 0, (writeIdx + toWrite) % this.capacity);
    return toWrite;
  }

  /** Reads up to target.length samples into target, returning count read. */
  pop(target: Float32Array, frames?: Float64Array): number {
    const avail = this.availableRead();
    const toRead = Math.min(target.length, frames?.length ?? avail, avail);
    if (toRead === 0) {
      return 0;
    }

    const readIdx = Atomics.load(this.header, 1);
    for (let i = 0; i < toRead; i++) {
      const idx = (readIdx + i) % this.capacity;
      target[i] = this.data[idx] ?? 0;
      if (frames) frames[i] = this.frames[idx] ?? Number.NaN;
    }

    Atomics.store(this.header, 1, (readIdx + toRead) % this.capacity);
    return toRead;
  }
}
