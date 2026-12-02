/** UI-only contracts. Native implementations are intentionally deferred to backend/integration work. */
export interface SpeechProvider {
  transcribe(input: {
    meetingId: string;
    audioPath: string;
  }): Promise<{ text: string }>;
}
export interface LlmProvider {
  summarise(input: {
    transcript: string;
    templateId: string;
  }): Promise<{ short: string; standard: string; detailed: string }>;
}
export interface EmbeddingProvider {
  embed(text: string): Promise<Float32Array>;
}
export interface CalendarSyncProvider {
  sync(): Promise<void>;
}
