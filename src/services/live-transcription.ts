import { localRequest } from "./assistant.ts";
import { wav16 } from "../utils/wav.ts";

// Tap the existing recording stream. Never acquire another microphone or interrupt
// MediaRecorder. The worklet outputs silence; microphone audio is not monitored.
export const livePCMProcessor = `class PinpointPCM extends AudioWorkletProcessor {
  constructor() { super(); this.samples = new Float32Array(16000 * 12); this.offset = 0; }
  process(inputs) {
    const channels = inputs[0];
    if (channels && channels.length) {
      for (let i = 0; i < channels[0].length; i++) {
        let sample = 0;
        for (const channel of channels) sample += channel[i] || 0;
        this.samples[this.offset++] = sample / channels.length;
        if (this.offset === this.samples.length) {
          this.port.postMessage(this.samples, [this.samples.buffer]);
          this.samples = new Float32Array(16000 * 12); this.offset = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('pinpoint-pcm', PinpointPCM);`;

export class LiveTranscription {
  private context?: AudioContext;
  private node?: AudioWorkletNode;
  private source?: MediaStreamAudioSourceNode;
  private abort = new AbortController();
  private pending = false;
  private closed = false;
  private text: (text: string) => void;
  private status: (text: string) => void;
  constructor(text: (text: string) => void, status: (text: string) => void) { this.text = text; this.status = status; }
  async start(stream: MediaStream, language: string) {
    const deadline = setTimeout(() => this.abort.abort(), 10000);
    let health;
    try { health = await localRequest("/status", "{}", "application/json", this.abort.signal); }
    finally { clearTimeout(deadline); }
    if (!health.speech) throw new Error("Enable the speech model for this device or check your local AI service.");
    if (this.closed) return;
    this.context = new AudioContext({ sampleRate: 16000 });
    const url = URL.createObjectURL(new Blob([livePCMProcessor], { type: "application/javascript" }));
    try { await this.context.audioWorklet.addModule(url); }
    finally { URL.revokeObjectURL(url); }
    if (this.closed) return;
    this.node = new AudioWorkletNode(this.context, "pinpoint-pcm");
    this.source = this.context.createMediaStreamSource(stream);
    this.source.connect(this.node);
    this.node.connect(this.context.destination);
    this.node.port.onmessage = (event: MessageEvent<Float32Array>) => { void this.process(event.data, language); };
    await this.context.resume();
    if (!this.closed) this.status("Listening · draft updates after each 12-second chunk plus processing time.");
  }
  private async process(pcm: Float32Array, language: string) {
    if (this.closed) return;
    if (this.pending) {
      this.status("Live text is behind; a chunk was skipped. Your audio is still recording. Transcribe after saving for the full text.");
      return;
    }
    // Avoid common silence hallucinations without treating this as a speech detector.
    let energy = 0;
    for (const value of pcm) energy += value * value;
    if (Math.sqrt(energy / pcm.length) < 0.003) return;
    this.pending = true;
    this.status("Transcribing a live chunk… Recording continues.");
    const timeout = setTimeout(() => this.abort.abort(), 60000);
    try {
      const result = await localRequest(`/transcribe?language=${encodeURIComponent(language)}&quality=fast`, wav16(pcm), "audio/wav", this.abort.signal);
      if (!this.closed && typeof result.text === "string" && result.text.trim()) this.text(result.text.trim());
      if (!this.closed) this.status("Listening · live text is a partial draft. Review after saving.");
    } catch (error) {
      if (!this.closed) this.status((error instanceof Error ? error.message : "Live transcription failed.") + " Audio continues. Turn live text off/on to retry; transcribe after saving for missing text.");
    } finally { clearTimeout(timeout); this.pending = false; }
  }
  stop() {
    if (this.closed) return;
    this.closed = true;
    this.abort.abort();
    if (this.node) { this.node.port.onmessage = null; this.node.disconnect(); this.node.port.close(); }
    this.source?.disconnect();
    void this.context?.close().catch(() => {});
  }
}
