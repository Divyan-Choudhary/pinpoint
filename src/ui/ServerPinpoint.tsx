import { useEffect, useRef, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "../services/server-api";
import { useDemo } from "../demo/store";
import { Action, Field, Label, Page, Row, Surface } from "./kit";
type Pending = { id: string; tool: string; summary: string; args: Record<string, unknown>; conflict_info: { title: string; start_at: string }[]; status: string };
type Thread = { id: string; title: string; context_id?: string };
type Message = { id: number | string; role: string; content: string };
export function ServerPinpoint({ embedded = false, onHandoff }: { embedded?: boolean; onHandoff?: () => void } = {}) {
  const d = useDemo(); const params = useLocalSearchParams<{ id: string; thread: string; query: string }>();
  const [thread, setThread] = useState(params.thread || ""); const [threads, setThreads] = useState<Thread[]>([]);
  const [messages, setMessages] = useState<Message[]>([]); const [actions, setActions] = useState<Pending[]>([]);
  const [question, setQuestion] = useState(params.query || ""); const [busy, setBusy] = useState(false); const pending = useRef(false);
  const [error, setError] = useState(""); const [showThreads, setShowThreads] = useState(false); const [confirmDelete, setConfirmDelete] = useState(false);
  const request = useRef<AbortController | null>(null);
  const refreshThreads = async () => { const data = await api<{ threads: Thread[] }>("/pinpoint/threads"); setThreads(data.threads); };
  const load = async (id: string) => {
    const [m, a] = await Promise.all([api<{ messages: Message[] }>("/pinpoint/messages?thread_id=" + id), api<{ actions: Pending[] }>("/pinpoint/actions?thread_id=" + id)]);
    setMessages(m.messages); setActions(a.actions);
  };
  useEffect(() => { void api<{ threads: Thread[] }>("/pinpoint/threads").then(data => setThreads(data.threads)).catch(e => setError(e.message)); return () => request.current?.abort(); }, []);
  useEffect(() => {
    if (!thread) return;
    let active = true;
    void Promise.all([api<{ messages: Message[] }>("/pinpoint/messages?thread_id=" + thread), api<{ actions: Pending[] }>("/pinpoint/actions?thread_id=" + thread)])
      .then(([m, a]) => { if (active) { setMessages(m.messages); setActions(a.actions); } }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [thread]);
  const send = async () => {
    if (pending.current || !question.trim()) return;
    pending.current = true; setBusy(true); setError(""); const controller = new AbortController(); request.current = controller;
    try {
      const result = await api<{ thread_id: string }>("/pinpoint/chat", { message: question.trim(), ...(thread ? { thread_id: thread } : params.id ? { recording_id: params.id } : {}) }, controller.signal);
      setThread(result.thread_id); await load(result.thread_id); await refreshThreads(); setQuestion("");
    } catch (e) { if (!controller.signal.aborted) setError((e as Error).message); }
    finally { pending.current = false; setBusy(false); request.current = null; }
  };
  const decide = async (action: Pending, decision: string, args?: Record<string, unknown>) => {
    setError("");
    try { await api("/pinpoint/actions", { id: action.id, decision, ...(args ? { args } : {}) }); await load(thread); await d.refreshServer(); }
    catch (e) { setError((e as Error).message); throw e; }
  };
  const recording = d.meetings.find(m => m.id === params.id);
  return <Page title="Pinpoint" back={!!params.id && !embedded}>
    <Surface>{params.id ? <><Label bold>About this recording</Label><Label muted>{recording?.title || "Selected recording"}</Label><Label muted size={12}>This conversation can only read the selected recording.</Label>{!recording?.transcript && <Action secondary onPress={() => { onHandoff?.(); router.push({ pathname: "/meeting", params: { id: params.id, tab: "Transcript" } }); }}>Open transcription</Action>}{thread && <Action quiet onPress={() => { onHandoff?.(); router.push({ pathname: "/ai", params: { thread } }); }}>Open in Pinpoint</Action>}</> : <Label muted>Ask about your plans, or tell Pinpoint what you want to change.</Label>}
      <Row><Action quiet onPress={() => { setThread(""); setMessages([]); setActions([]); setConfirmDelete(false); }}>New conversation</Action><Action quiet onPress={() => setShowThreads(!showThreads)}>Conversations</Action></Row>
      {showThreads && threads.filter(t => !params.id || t.context_id === params.id).map(t => <Action key={t.id} secondary onPress={() => { setThread(t.id); setShowThreads(false); }}>{t.title}</Action>)}
    </Surface>
    {messages.map(m => <Surface key={m.id}><Label muted size={12}>{m.role === "user" ? "You" : "Pinpoint"}</Label><Label>{m.content}</Label></Surface>)}
    {actions.map(a => <ApprovalCard key={a.id} action={a} decide={decide} />)}
    <Surface><Field label="Message Pinpoint" placeholder={params.id ? "Summarize this recording, or find my action items…" : "Move today’s meeting to 8pm…"} value={question} onChange={setQuestion} multiline />
      {busy ? <><Label muted>Checking your workspace…</Label><Action secondary onPress={() => request.current?.abort()}>Cancel</Action></> : <Action disabled={!question.trim()} onPress={() => void send()}>Send</Action>}
      {!!error && <Label>{error}</Label>}{!!error && <Action secondary disabled={busy || !question.trim()} onPress={() => void send()}>Retry message</Action>}
      {thread && <Action quiet disabled={busy} onPress={() => {
        if (!confirmDelete) { setConfirmDelete(true); return; }
        void api("/pinpoint/threads", { id: thread }).then(() => { setThread(""); setMessages([]); setActions([]); setConfirmDelete(false); return refreshThreads(); }).catch(e => setError(e.message));
      }}>{confirmDelete ? "Confirm delete conversation" : "Delete conversation"}</Action>}
      <Label muted size={12}>Changes appear as proposals. You choose what to approve.</Label>
    </Surface>
  </Page>;
}
function ApprovalCard({ action, decide }: { action: Pending; decide: (a: Pending, d: string, args?: Record<string, unknown>) => Promise<void> }) {
  const [editing, setEditing] = useState(false); const [args, setArgs] = useState(action.args); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const run = async (decision: string) => { setBusy(true); setError(""); try { await decide(action, decision, decision === "edit" ? args : undefined); setEditing(false); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } };
  return <Surface><Label bold>{action.summary}</Label><Label muted size={12}>{action.status === "pending" ? "Awaiting your approval" : action.status === "executed" ? "Applied" : action.status}</Label>
    {Object.entries(editing ? args : action.args).filter(([key]) => !["id", "version"].includes(key)).map(([key, value]) => editing ?
      <Field key={key} label={key.replaceAll("_", " ")} value={String(value ?? "")} onChange={text => setArgs(current => ({ ...current, [key]: typeof value === "boolean" ? text === "true" : typeof value === "number" ? Number(text) : text }))} /> : <Label key={key} size={13}>{key.replaceAll("_", " ")}: {String(value)}</Label>)}
    {action.conflict_info?.map((conflict, i) => <Label key={i}>Overlaps {conflict.title} · {conflict.start_at}. Edit the time before approving.</Label>)}
    {action.status === "pending" && <Row style={{ flexWrap: "wrap" }}>{editing ? <><Action disabled={busy} onPress={() => void run("edit")}>Save edits</Action><Action quiet onPress={() => setEditing(false)}>Cancel edit</Action></> : <><Action disabled={busy || !!action.conflict_info?.length} onPress={() => void run("approve")}>Approve</Action><Action secondary disabled={busy} onPress={() => { setArgs(action.args); setEditing(true); }}>Edit</Action><Action quiet disabled={busy} onPress={() => void run("reject")}>Reject</Action></>}</Row>}
    {!!error && <Label>{error}</Label>}
  </Surface>;
}
