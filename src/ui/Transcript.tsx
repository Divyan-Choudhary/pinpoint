import { usePackReady } from "../services/use-device-pack";
import { useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import { useDemo, type Meeting } from "../demo/store";
import { transcribe } from "../services/transcribe";
import { DevicePack } from "./DevicePack";
import { usesDeviceAI } from "../services/device-engine";
import { serverMode } from "../services/server-api";
import { romanize } from "../services/romanize";
import { Action, Choices, Field, Label, Surface } from "./kit";
export function Transcript({ meeting }: { meeting: Meeting }) {
  const d = useDemo();
  const device = usesDeviceAI();
  const speechReady = usePackReady("speech");
  const [language, setLanguage] = useState(meeting.transcriptLanguage === "Auto / Hinglish" ? "Auto" : meeting.transcriptLanguage || "Auto");
  const [quality, setQuality] = useState("Full model");
  const [output, setOutput] = useState("Roman Hinglish");
  const [showOriginal, setShowOriginal] = useState(false);
  const [showEnglish, setShowEnglish] = useState(false);
  const [replace, setReplace] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(meeting.transcript || "");
  const controller = useRef<AbortController | null>(null);
  const automatic = meeting.transcriptionState === "queued" || meeting.transcriptionState === "working";
  const blocked = !!progress || automatic;
  const [options, setOptions] = useState(false);
  const queueTranscript = d.updateMeeting;
  useEffect(() => {
    if (meeting.hasAudio && !meeting.transcript && !meeting.transcriptionState) {
      queueTranscript(meeting.id, { transcriptionState: "queued", transcriptLanguage: meeting.transcriptLanguage || "Auto" });
    }
  }, [meeting.id, meeting.hasAudio, meeting.transcript, meeting.transcriptionState, meeting.transcriptLanguage, queueTranscript]);
  useEffect(() => () => controller.current?.abort(), []);
  const run = async () => {
    if (controller.current) return;
    const request = new AbortController(); controller.current = request;
    setError(""); setProgress("Preparing local transcription…");
    try {
      const text = await transcribe(meeting.id, language === "Hindi" ? "hi" : language === "English" ? "en" : language === "Hinglish" ? "hinglish" : "auto", setProgress, request.signal, quality === "Full model" ? "full" : "fast");
      if (!request.signal.aborted) {
        if (!text.trim()) setError("No speech detected. Try a clearer recording or choose the spoken language.");
        else {
          d.updateMeeting(meeting.id, { transcript: text, transcriptOriginal: undefined, englishTranslation: undefined, transcriptLanguage: language, transcriptDraft: false, transcriptionState: "done", transcriptionError: undefined });
          if (output === "Roman Hinglish") {
            const converted = await romanize(text, setProgress, request.signal);
            if (!request.signal.aborted) d.updateMeeting(meeting.id, { transcript: converted, transcriptOriginal: text });
          }
          setShowOriginal(false);
        }
      }
    } catch (e) { if (!request.signal.aborted) setError(e instanceof Error ? e.message : "Transcription failed."); }
    finally { controller.current = null; setProgress(""); setReplace(false); }
  };
  const convertExisting = async (english = false) => {
    if (controller.current || !meeting.transcript) return;
    const request = new AbortController(); controller.current = request;
    setError(""); setProgress(english ? "Preparing English translation…" : "Preparing Roman Hinglish…");
    const original = meeting.transcript;
    try {
      const converted = english && (device || serverMode)
        ? await transcribe(meeting.id, language === "English" ? "en" : language === "Hindi" ? "hi" : "auto", setProgress, request.signal, "fast", true)
        : await romanize(original, setProgress, request.signal, english);
      if (!converted.trim()) throw new Error("No clear speech detected for translation.");
      if (!request.signal.aborted) {
        d.updateMeeting(meeting.id, english ? { englishTranslation: converted } : { transcript: converted, transcriptOriginal: meeting.transcriptOriginal || original });
        setShowEnglish(english);
        setShowOriginal(false);
      }
    } catch (e) { if (!request.signal.aborted) setError(e instanceof Error ? e.message : "Conversion failed. Original kept."); }
    finally { controller.current = null; setProgress(""); }
  };
  return <Surface>
    <Label bold>{showEnglish && meeting.englishTranslation ? "English translation" : showOriginal ? "Original transcript" : "Transcript"}</Label>
    {editing ? <Field label="Edit transcript" value={draft} onChange={setDraft} multiline /> : !!meeting.transcript && <Label size={16}>{(showEnglish && meeting.englishTranslation ? meeting.englishTranslation : showOriginal ? meeting.transcriptOriginal : meeting.transcript) || meeting.transcript}</Label>}
    {device && <DevicePack pack="speech" />}
    {automatic && speechReady && <Label muted>{meeting.transcriptionState === "queued" ? "Audio saved. Transcript queued…" : d.transcriptionProgress} You can browse other screens; keep this browser open.</Label>}
    {automatic && speechReady && <Action quiet onPress={() => d.updateMeeting(meeting.id, { transcriptionState: "error", transcriptionError: "Automatic transcription cancelled." })}>Cancel transcription</Action>}
    {!!meeting.transcriptionError && <Label>{meeting.transcriptionError} Audio is saved. Open transcript options to retry.</Label>}
    {meeting.transcriptDraft && <Label muted>Partial transcript. Transcribe again to include the full recording.</Label>}
    {!!meeting.transcript && !editing && <Action secondary disabled={blocked || (device && !meeting.englishTranslation && (!speechReady || !meeting.hasAudio))} onPress={() => { if (meeting.englishTranslation) { setShowEnglish(!showEnglish); setShowOriginal(false); } else void convertExisting(true); }}>{showEnglish && meeting.englishTranslation ? "Show transcript" : meeting.englishTranslation ? "Show English translation" : device ? "Translate audio to English" : "Translate to English"}</Action>}
    {!!progress && <Label muted>{progress}</Label>}
    {!!error && <Label>{error}</Label>}
    <Action quiet disabled={blocked || editing} onPress={() => setOptions(!options)}>{options ? "Hide transcript options" : "Transcript options & retry"}</Action>
    {options && <>
    <Label muted size={12}>Roman Hinglish writes Hindi in English letters. Review names and dates against the audio.</Label>
    <Choices values={["Hinglish", "Hindi", "English", "Auto"]} value={language} onChange={setLanguage} />
    {!device && <Choices values={["Full model", "Fast"]} value={quality} onChange={setQuality} />}
    <Choices values={["Roman Hinglish", "Original script"]} value={output} onChange={setOutput} />
    <Label muted size={11}>{device ? "This device uses multilingual Whisper Base. Try Hindi for mostly Hindi speech, or Auto for mixed speech." : "Automatic transcription uses Fast and detects the spoken language. Full model is slower and may help difficult audio."}</Label>
    </>}
    {showEnglish && !!meeting.englishTranslation && <Label muted size={12}>English translation · AI-generated. Check names, dates and unclear speech against the audio.</Label>}
    {options && !!meeting.transcript && <Action secondary disabled={blocked || editing} onPress={() => convertExisting()}>Convert to Roman Hinglish</Action>}
    {!!meeting.transcriptOriginal && <Action quiet disabled={editing} onPress={() => { setShowEnglish(false); setShowOriginal(!showOriginal); }}>{showOriginal ? "Show Roman Hinglish" : "Show original transcript"}</Action>}
    {options && <Action disabled={blocked || !meeting.hasAudio || editing} onPress={() => { if (meeting.transcript && !replace) setReplace(true); else void run(); }}>{replace ? "Confirm: replace transcript" : meeting.transcript ? "Transcribe again" : "Transcribe recording"}</Action>}
    {replace && !progress && <Action secondary onPress={() => setReplace(false)}>Keep existing transcript</Action>}
    {!!progress && <Action secondary onPress={() => { controller.current?.abort(); }}>Cancel</Action>}
    {!!meeting.transcript && <>
      <Action secondary disabled={blocked} onPress={() => {
        if (editing) { d.updateMeeting(meeting.id, { transcript: draft, englishTranslation: undefined }); setShowEnglish(false); }
        else { setDraft(meeting.transcript || ""); setShowOriginal(false); setShowEnglish(false); }
        setEditing(!editing);
      }}>{editing ? "Save transcript" : "Edit transcript"}</Action>
      <Action secondary onPress={() => router.push({ pathname: "/ask", params: { id: meeting.id, query: "Find my tasks and calendar commitments in this recording." } })}>Find tasks &amp; plan time</Action>
    </>}
    {options && <Label muted size={11}>Retranscribing replaces the existing transcript. Keep this screen open until it finishes.</Label>}
  </Surface>;
}
