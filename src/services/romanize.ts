import { usesDeviceAI } from "./device-engine";
import { serverMode } from "./server-api";
import { romanHindi } from "../utils/roman-hindi";
import { localRequest } from "./assistant";

export async function romanize(text: string, progress: (message: string) => void, signal: AbortSignal, english = false) {
  if (serverMode && !english) return romanHindi(text);
  if (usesDeviceAI() && !english) {
    if (/\p{Script=Arabic}/u.test(text)) throw new Error("The speech model returned Arabic-script text for this audio. The original is saved. Try English audio translation or retry recognition with Hindi selected.");
    return romanHindi(text);
  }
  // Bounded chunks avoid model context/output truncation; never overwrite the source.
  const chunks = text.match(/[\s\S]{1,1800}(?:\s|$)|[\s\S]{1,1800}/g) || [];
  const converted: string[] = [];
  for (const [index, chunk] of chunks.entries()) {
    if (signal.aborted) throw new Error("Cancelled.");
    if (!english && !/[\u0900-\u097f]/.test(chunk)) { converted.push(chunk); continue; }
    progress(`${english ? "Translating to English" : "Writing Roman Hinglish"} · part ${index + 1} of ${chunks.length}…`);
    const result = await localRequest(english ? "/translate" : "/romanize", JSON.stringify({ text: chunk }), "application/json", signal);
    if (typeof result.answer !== "string" || !result.answer.trim()) throw new Error("Conversion failed. Original transcript kept.");
    converted.push(result.answer.trim());
  }
  return converted.join(" ").trim();
}
