import { usesDeviceAI, packEnabled } from "./device-engine.ts";
import { deviceAnswer } from "./device-answer.ts";
import { deviceSpeech } from "./device-speech.ts";
import { api, serverMode } from "./server-api.ts";
export type Plan = { title: string; date: string; time: string; duration: number; sourceId: string; quote: string; needsClarification: boolean };
export type Answer = { answer: string; sources: string[]; plans: Plan[] };
export async function localRequest(path: string, body: BodyInit, type = "application/json", signal?: AbortSignal) {
  if (serverMode) {
    if (path === "/status") return { assistant: true, speech: true, server: true };
    if (path.startsWith("/transcribe?") && body instanceof ArrayBuffer) {
      const form = new FormData(); form.append("audio", new Blob([body], { type: "audio/wav" }), "segment.wav");
      form.append("language", new URLSearchParams(path.split("?")[1]).get("language") || "auto");
      return api<{ text: string }>("/ai/speech", form, signal);
    }
    throw new Error("Use the server assistant for this operation.");
  }
  if (usesDeviceAI()) {
    if (path === "/status") return { device: true, assistant: packEnabled("assistant"), speech: packEnabled("speech") };
    if (path === "/ask" && typeof body === "string") return deviceAnswer(JSON.parse(body), signal);
    if (path.startsWith("/transcribe?") && body instanceof ArrayBuffer) {
      const language = new URLSearchParams(path.split("?")[1]).get("language") || "auto";
      const pcm = Float32Array.from(new Int16Array(body, 44), n => n / 32768);
      return { text: await deviceSpeech(pcm, language, false, signal) };
    }
    throw new Error("This operation is unavailable in on-device mode.");
  }
  let response: Response;
  try {
    let attempt = 0;
    while (true) {
    response = await fetch("http://127.0.0.1:8178" + path, { method: "POST",
      headers: { "Content-Type": type, "X-Pinpoint": "local" }, body,
      signal: signal ?? AbortSignal.timeout(600000) });
    if (response.status !== 409 || attempt >= 4 || path === "/status") break;
    await response.text();
    const delay = 250 * 2 ** attempt++;
    await new Promise<void>((resolve, reject) => {
      if (signal?.aborted) { reject(new Error("Cancelled.")); return; }
      const cancel = () => { clearTimeout(timer); reject(new Error("Cancelled.")); };
      const timer = setTimeout(() => { signal?.removeEventListener("abort", cancel); resolve(); }, delay);
      signal?.addEventListener("abort", cancel, { once: true });
    });
    }
  } catch {
    throw new Error(signal?.aborted ? "Cancelled." : "Could not reach local AI. Start the local AI service on this computer and retry.");
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Local AI request failed.");
  return data;
}
