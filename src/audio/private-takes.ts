/** Two local takes at most. No storage, export or upload path. */
export class PrivateTakes {
  private recorder?: MediaRecorder;
  private timer?: ReturnType<typeof setTimeout>;
  private urls: string[] = [];
  private finishing = false;

  constructor(
    private readonly report: (
      status: "idle" | "recording" | "finishing" | "error",
      urls: string[],
    ) => void,
  ) {}

  start(stream: MediaStream) {
    if (this.recorder || this.urls.length >= 2) return;
    try {
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      this.recorder = recorder;
      recorder.ondataavailable = ({ data }) => {
        if (recorder === this.recorder && data.size) chunks.push(data);
      };
      recorder.onerror = () => this.fail(recorder);
      recorder.onstop = () => {
        if (recorder !== this.recorder) return;
        if (!chunks.length) return this.fail(recorder);
        try {
          const blob = new Blob(chunks, {
            type: recorder.mimeType || chunks[0]?.type,
          });
          this.urls.push(URL.createObjectURL(blob));
        } catch {
          return this.fail(recorder);
        }
        this.detach();
        this.report("idle", [...this.urls]);
      };
      recorder.start(1000);
      this.timer = setTimeout(() => this.stop(), 120_000);
      this.report("recording", [...this.urls]);
    } catch {
      this.fail(this.recorder);
    }
  }

  stop() {
    const recorder = this.recorder;
    if (!recorder || this.finishing) return;
    this.finishing = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.fail(recorder), 5000);
    this.report("finishing", [...this.urls]);
    try {
      if (recorder.state !== "inactive") recorder.stop();
    } catch {
      this.fail(recorder);
    }
  }

  delete(url: string) {
    this.urls = this.urls.filter((item) => item !== url);
    URL.revokeObjectURL(url);
    this.report(
      this.finishing ? "finishing" : this.recorder ? "recording" : "idle",
      [...this.urls],
    );
  }

  dispose() {
    this.detach();
    for (const url of this.urls) URL.revokeObjectURL(url);
    this.urls = [];
  }

  private fail(recorder?: MediaRecorder) {
    if (recorder !== this.recorder) return;
    this.detach();
    this.report("error", [...this.urls]);
  }

  private detach() {
    clearTimeout(this.timer);
    this.finishing = false;
    const recorder = this.recorder;
    this.recorder = undefined;
    if (!recorder) return;
    recorder.ondataavailable = recorder.onstop = recorder.onerror = null;
    if (recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        /* The input may already have ended. */
      }
    }
  }
}
