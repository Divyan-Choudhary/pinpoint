import { useEffect, useState } from "react";
import { loadAudio } from "../services/local-vault";
import { useTheme } from "../theme/ThemeProvider";
import { Label, Surface } from "./kit";

function wavFromBuffer(buffer: AudioBuffer) {
  const channels = Math.min(buffer.numberOfChannels, 2);
  const frames = buffer.length;
  const output = new ArrayBuffer(44 + frames * channels * 2);
  const view = new DataView(output);
  const write = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  };
  write(0, "RIFF");
  view.setUint32(4, 36 + frames * channels * 2, true);
  write(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, frames * channels * 2, true);
  const data = Array.from({ length: channels }, (_, channel) => buffer.getChannelData(channel));
  let offset = 44;
  for (let frame = 0; frame < frames; frame++) {
    for (let channel = 0; channel < channels; channel++) {
      const sample = Math.max(-1, Math.min(1, data[channel][frame]));
      view.setInt16(offset, sample < 0 ? sample * 32768 : sample * 32767, true);
      offset += 2;
    }
  }
  return new Blob([output], { type: "audio/wav" });
}

async function makePlayable(blob: Blob) {
  const probe = document.createElement("audio");
  if (probe.canPlayType(blob.type)) return blob;
  const context = new AudioContext();
  try {
    return wavFromBuffer(await context.decodeAudioData(await blob.arrayBuffer()));
  } finally {
    await context.close();
  }
}

export function AudioPlayer({ id }: { id: string }) {
  const c = useTheme();
  const [urls, setUrls] = useState<{ url: string; type: string }[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    let created: { url: string; type: string }[] = [];
    loadAudio(id).then(parts => {
      if (cancelled) return;
      Promise.all(parts.map(makePlayable)).then(playable => {
        if (cancelled) return;
        created = playable.map(blob => ({ url: URL.createObjectURL(blob), type: blob.type }));
        setUrls(created);
      }).catch(() => setError("This phone could not decode the saved recording. Try opening it in Safari or Chrome and record again."));
    }).catch(() => { if (!cancelled) setError("Could not load audio. Reload this page to try again."); });
    return () => { cancelled = true; created.forEach(part => URL.revokeObjectURL(part.url)); };
  }, [id]);
  return <Surface>
    <Label bold>Listen back</Label>
    {!!error && <Label>{error}</Label>}
    {!urls.length && !error && <Label muted>Loading audio…</Label>}
    {urls.map((part, index) => <div key={part.url}>
      {urls.length > 1 && <Label muted size={12}>Part {index + 1} · split at pause</Label>}
      <audio aria-label={`Recording part ${index + 1}`} controls preload="metadata" src={part.url} onError={() => setError("This phone could not play this audio format. Record again in Safari or Chrome.")} style={{ width: "100%", marginTop: 8 }} />
      <a href={part.url} download={`pinpoint-${id}-${index + 1}.${part.type.includes("mp4") ? "m4a" : "webm"}`} style={{ color: c.primary, fontSize: 13 }}>Download audio{urls.length > 1 ? ` · part ${index + 1}` : ""}</a>
    </div>)}
    <Label muted size={11}>Downloaded audio is unencrypted.</Label>
  </Surface>;
}
