export async function transcribe(id: string, language: string, progress: (text: string) => void, signal: AbortSignal, quality = "fast", translate = false): Promise<string> {
  throw new Error("Transcription is currently available in the browser version.");
}
