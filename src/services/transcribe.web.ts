import { usesDeviceAI } from "./device-engine";
import { deviceSpeech } from "./device-speech";
import { loadAudio } from "./local-vault";
import { localRequest } from "./assistant";
import { wav16 } from "../utils/wav";
import { api, serverMode } from "./server-api";
export async function transcribe(id: string, language: string, progress: (text: string) => void, signal: AbortSignal, quality = "fast", translate = false): Promise<string> {
  const parts = await loadAudio(id);
  const context = new AudioContext();
  const texts: string[] = [];
  try {
    for (let i = 0; i < parts.length; i++) {
      if (signal.aborted) throw new Error("Cancelled.");
      progress(`Decoding part ${i + 1} of ${parts.length}…`);
      const decoded = await context.decodeAudioData(await parts[i].arrayBuffer());
      // OfflineAudioContext performs proper sample-rate conversion and mono mixing.
      const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
      const source = offline.createBufferSource(); source.buffer = decoded;
      source.connect(offline.destination); source.start();
      const pcm = (await offline.startRendering()).getChannelData(0);
      const windowSize = 16000 * (serverMode ? 20 : usesDeviceAI() ? 60 : 300);
      // Bound each inference to five minutes; never write decrypted audio to disk.
      for (let offset = 0; offset < pcm.length; offset += windowSize) {
        if (signal.aborted) throw new Error("Cancelled.");
        progress(`Transcribing part ${i + 1} of ${parts.length} · ${Math.floor(offset / 16000)}s…`);
        if (serverMode) {
          const form = new FormData(); form.append("audio", new Blob([wav16(pcm.subarray(offset, offset + windowSize))], { type: "audio/wav" }), "segment.wav");
          form.append("language", language); form.append("translate", translate ? "1" : "0");
          const result = await api<{ text: string }>("/ai/speech", form, signal);
          if (result.text.trim()) texts.push(result.text.trim()); continue;
        }
        if (usesDeviceAI()) {
          const text = await deviceSpeech(pcm.slice(offset, offset + windowSize), language, translate, signal, progress);
          if (text.trim()) texts.push(text);
          continue;
        }
        const audio = wav16(pcm.subarray(offset, offset + windowSize));
        const result = await localRequest("/transcribe?language=" + language + "&quality=" + quality, audio, "audio/wav", signal);
        if (typeof result.text !== "string") throw new Error("Invalid speech response.");
        if (result.text.trim()) texts.push(result.text.trim());
      }
    }
  } finally { await context.close(); }
  return texts.join("\n\n");
}
