// Browser-first adapter. Audio stays in memory until Save; never uploaded.
export class LocalRecorder {
  private recorder?: MediaRecorder;
  private stopping?: Promise<void>;
  private stream?: MediaStream;
  private parts: Blob[] = [];
  private chunks: Blob[] = [];
  onInterrupted?: () => void;
  get activeStream() { return this.stream; }
  async resume() {
    await this.stopping;
    if (!globalThis.navigator?.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined")
      throw new Error("Microphone recording needs a supported browser on localhost or HTTPS.");
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    try {
      const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find(t => MediaRecorder.isTypeSupported(t));
      const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      this.stream = stream;
      this.recorder = recorder;
      this.chunks = [];
      recorder.ondataavailable = e => { if (e.data.size) this.chunks.push(e.data); };
      stream.getAudioTracks().forEach(track => track.onended = () => this.onInterrupted?.());
      recorder.onerror = () => this.onInterrupted?.();
      recorder.start(1000);
    } catch (error) { stream.getTracks().forEach(t => t.stop()); throw error; }
  }
  async pause() {
    const recorder = this.recorder;
    if (!recorder) return this.stopping;
    this.recorder = undefined;
    this.stopping = new Promise<void>(resolve => {
      const finish = () => {
        if (this.chunks.length) this.parts.push(new Blob(this.chunks, { type: recorder.mimeType }));
        this.chunks = [];
        resolve();
      };
      recorder.onstop = finish;
      if (recorder.state === "inactive") finish(); else recorder.stop();
      this.stream?.getTracks().forEach(t => { t.onended = null; t.stop(); });
      this.stream = undefined;
    });
    await this.stopping;
  }
  async finish() { await this.pause(); return this.parts; }
  async discard() { await this.pause(); this.parts = []; }
}
