import { usePackReady } from "../services/use-device-pack";
import { DevicePack } from "../ui/DevicePack";
import { usesDeviceAI } from "../services/device-engine";
import { useEffect, useRef, useState } from "react";
import { router, useLocalSearchParams, usePathname } from "expo-router";
import { Page, Field, Surface, Label, Action, Choices, Row } from "../ui/kit";
import { ArrowUpRight, SlidersHorizontal } from "lucide-react-native";
import { View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { directSchedule, exactPlan } from "../utils/plans";
import { selectContext } from "../utils/assistant-context";
import { PlanCard } from "../ui/PlanCard";
import { useDemo, today } from "../demo/store";
import { localRequest, type Answer, type Plan } from "../services/assistant";
import { serverMode } from "../services/server-api";
import { ServerPinpoint } from "../ui/ServerPinpoint";
export default function Ask() {
  return serverMode ? <ServerPinpoint /> : <LocalAsk />;
}
function LocalAsk() {
  const d = useDemo();
  const device = usesDeviceAI();
  const assistantReady = usePackReady("assistant");
  const c = useTheme();
  const params = useLocalSearchParams<{ id: string; query: string }>();
  const [q, setQ] = useState(params.query || "");
  const answers = d.conversation.filter(turn => turn.scope === params.id);
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState("Review first");
  const [replyStyle, setReplyStyle] = useState("Concise");
  const [options, setOptions] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [health, setHealth] = useState("Checking local AI…");
  const checkHealth = async () => {
    try {
      const status = await localRequest("/status", "{}");
      setHealth(status.assistant ? (status.busy ? "Local AI is busy with another job." : "Local AI service connected") : "LM Studio is offline. Start it to use AI.");
    } catch (e) { setHealth(e instanceof Error ? e.message : "Local AI is offline."); }
  };
  useEffect(() => {
    let active = true;
    localRequest("/status", "{}").then(status => {
      if (active) setHealth(status.assistant ? "Local AI service connected" : "LM Studio is offline. Start it to use AI.");
    }).catch((e) => { if (active) setHealth(e instanceof Error ? e.message : "Local AI is offline."); });
    return () => { active = false; };
  }, []);
  const pending = useRef(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const ask = async (question = q.trim()) => {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError("");
    const request = new AbortController(); controller.current = request;

    const records = d.meetings.filter(m => !m.deleted && (!params.id || params.id === m.id));
    const context = selectContext(records, question);
    try {
      const direct = mode === "Auto: exact dates" ? directSchedule(question) : null;
      const data: Answer = direct ? { answer: "", sources: [], plans: [direct] } : await localRequest("/ask", JSON.stringify({ question, replyStyle, today: today(), recordingOnly: !!params.id,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, records: context,
        tasks: device ? d.tasks : d.tasks.slice(0, 30), calendar: device ? d.events : d.events.slice(0, 30),
        history: answers.slice(-4).map(turn => ({question: turn.q.slice(0, 250), answer: turn.answer.slice(0, 500)})) }), "application/json", request.signal) as Answer;
      if (request.signal.aborted) return;
      const sources = Array.isArray(data.sources) ? [...new Set(data.sources.filter(id => context.some(m => m.id === id)))] : [];
      const plans = Array.isArray(data.plans) ? data.plans.slice(0, 8).filter((p: Plan) =>
        typeof p.title === "string" && typeof p.quote === "string" && p.quote.trim().length > 0 &&
        (p.sourceId ? context.some(m => m.id === p.sourceId && m.text.includes(p.quote)) : question.includes(p.quote))
      ).map(p => ({ title: p.title.slice(0, 200), quote: p.quote, sourceId: p.sourceId,
        date: typeof p.date === "string" ? p.date : "", time: typeof p.time === "string" ? p.time : "",
        duration: Number.isInteger(p.duration) && p.duration > 0 && p.duration <= 1440 ? p.duration : 30,
        needsClarification: p.needsClarification !== false })) : [];
      const candidates = mode === "Auto: exact dates" ? plans.filter(exactPlan) : [];
      const accepted = d.scheduleBatch(candidates.map(p => ({ title: p.title, date: p.date, time: p.time, duration: p.duration + " min", meetingId: p.sourceId || undefined })));
      const scheduled = accepted.map(index => candidates[index]);
      const confirmation = scheduled.length ? "Scheduled: " + scheduled.map(p => p.title + " · " + p.date + " " + p.time).join(", ") : "";
      d.addConversation({ answer: [data.answer, confirmation].filter(Boolean).join("\n\n") || "Review the time before adding this event.",
        sources, plans: plans.filter(p => !scheduled.includes(p)), q: question, scope: params.id });
      setQ(current => current.trim() === question ? "" : current);
    } catch(e) { if (!request.signal.aborted) setError(e instanceof Error ? e.message : "Local AI failed."); }
    finally { pending.current = false; controller.current = null; setBusy(false); }
  };
  const recording = params.id ? d.meetings.find(m => m.id === params.id && !m.deleted) : undefined;
  return <Page back={pathname !== "/ai"} title="Ask Pinpoint">
    <Surface style={{ gap: 14 }}>
      {recording && <Label bold size={13} maxLines={2}>{recording.title}</Label>}
      {device && !params.id && !q.trim() && <Row style={{ flexWrap: "wrap" }}>
        <Action secondary disabled={busy || !d.loaded || !!d.storageError} onPress={() => ask("What is on my calendar today?")}>Today’s agenda</Action>
        <Action secondary disabled={busy || !d.loaded || !!d.storageError} onPress={() => ask("List my open tasks")}>Open tasks</Action>
      </Row>}
      <Field label="Your question" value={q} onChange={setQ} placeholder={recording ? "What did I agree to in this recording?" : "What do I have planned for tomorrow?"} multiline />
      <Row style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
        <Action quiet icon={SlidersHorizontal} onPress={() => setOptions(!options)}>{options ? "Hide options" : "Options"}</Action>
        {busy ? <Action secondary onPress={() => controller.current?.abort()}>Cancel request</Action> :
          <Action icon={ArrowUpRight} disabled={!q.trim() || !d.loaded || !!d.storageError} onPress={() => ask()}>Ask Pinpoint</Action>}
      </Row>
      <Label muted size={12}>{busy ? "Working…" : device ? (assistantReady ? "On-device assistant ready" : "Calendar and task lookups work before the download.") : health}</Label>
      {!!error && <Label color={c.danger}>{error}</Label>}
      {options && <>
        {!device && <Choices values={["Concise", "Detailed"]} value={replyStyle} onChange={setReplyStyle} />}
        <Choices values={["Review first", "Auto: exact dates"]} value={mode} onChange={setMode} />
        <Label muted size={11}>Automatic scheduling needs a date (YYYY-MM-DD), time (HH:MM) and duration. Events appear in Pinpoint’s calendar.</Label>
        {!device && <Action quiet onPress={checkHealth}>Check connection</Action>}
        <Label muted size={11}>{device ? "On-device answers use short saved excerpts. Ask in English for best results." : params.id ? "Answers use text from this recording." : "Answers use saved recordings, tasks and calendar events. There’s no web search."}</Label>
        {!!answers.length && <Action quiet danger disabled={busy} onPress={() => { if (confirmClear) { d.clearConversation(params.id); setConfirmClear(false); } else setConfirmClear(true); }}>{confirmClear ? "Confirm clear conversation" : "Clear this conversation"}</Action>}
        {confirmClear && <Action quiet onPress={() => setConfirmClear(false)}>Keep conversation</Action>}
      </>}
    </Surface>
    {device && <DevicePack pack="assistant" />}
    {answers.length > 0 && <View><Label bold size={16}>Conversation</Label></View>}
    {answers.slice().reverse().map((a, i) => <Surface key={answers.length - i}>
      <Label bold>{a.q}</Label><Label>{a.answer}</Label>
      {[...new Set(a.sources)].map(id => <Action key={id} secondary onPress={() => router.push({pathname:"/meeting",params:{id,tab:"Transcript"}})}>Open source recording</Action>)}
      {a.plans.map((plan, j) => <PlanCard key={j} plan={plan} />)}
    </Surface>)}
  </Page>;
}
