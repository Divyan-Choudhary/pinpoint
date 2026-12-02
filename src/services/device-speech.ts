import { deviceJob } from "./device-engine.ts";

export function deviceSpeech(
  pcm: Float32Array,
  language: string,
  translate: boolean,
  signal?: AbortSignal,
  progress?: (text: string) => void,
) {
  let energy = 0;
  for (const value of pcm) energy += value * value;
  if (!pcm.length || Math.sqrt(energy / pcm.length) < 0.001)
    return Promise.resolve("");
  return deviceJob(
    "speech",
    {
      op: "infer",
      pcm,
      translate,
      language:
        language === "en"
          ? "english"
          : language === "hi" || language === "hinglish"
            ? "hindi"
            : undefined,
    },
    signal,
    progress,
  );
}
