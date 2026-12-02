import { api, currentAccountId, currentAccountTimezone } from "./server-api.ts";
import type { Meeting, Task, Event } from "../demo/store";
import { zonedInstant } from "../utils/zoned-time.ts";
type Library = { meetings: Meeting[]; tasks: Task[]; events: Event[]; conversation: unknown[]; versions?: Record<string, number>; timezone?: string };
let snapshot: Library = { meetings: [], tasks: [], events: [], conversation: [] };
let versions: Record<string, number> = {};
let queue = Promise.resolve();
let latest = 0;
let timezone = "Asia/Kolkata";
export async function flushServerWrites() { await queue; }
export async function loadServerLibrary<T>(): Promise<T> {
  await queue.catch(() => {});
  const data = await api<Library>("/workspace"); versions = data.versions || {}; snapshot = data; timezone = data.timezone || "Asia/Kolkata";
  return data as T;
}
const instant = (date: string, time = "12:00") => zonedInstant(date, time, currentAccountTimezone() || timezone);
export function saveServerLibrary(value: unknown, audio?: { id: string; parts: Blob[] }) {
  const input = structuredClone(value) as Library;
  const owner = currentAccountId();
  const seq = ++latest;
  const next = queue.catch(() => {}).then(async () => {
    if (!owner || currentAccountId() !== owner) throw new Error("Your account changed. Reload before saving.");
    const changes: { kind: string; operation: string; args: Record<string, unknown> }[] = [];
    for (const [key, kind] of [["meetings", "recording"], ["tasks", "task"], ["events", "event"]] as const) {
      const oldItems = snapshot[key];
      for (const item of input[key]) {
        const previous = oldItems.find(old => old.id === item.id);
        if (JSON.stringify(previous) === JSON.stringify(item)) continue;
        let args: Record<string, unknown>;
        if (kind === "recording") {
          const m = item as Meeting;
          args = { title: m.title, duration_sec: m.minutes * 60, transcript: m.transcript || "", summary: m.summary || "", payload: m, deleted: !!m.deleted };
        } else if (kind === "task") {
          const t = item as Task;
          const linked = snapshot.events.find(e => e.id === t.eventId);
          args = { title: t.title, due_at: t.due ? instant(t.due, linked?.time || "12:00") : null, status: { "To do": "todo", Doing: "in_progress", Done: "done" }[t.status], ...(t.meetingId ? { recording_id: t.meetingId } : {}) };
        } else {
          const e = item as Event; const start = instant(e.date, e.time);
          args = { title: e.title, start_at: start, end_at: new Date(Date.parse(start) + parseInt(e.duration) * 60000).toISOString(), linked_task: true, ...(e.status ? { status: e.status } : {}) };
        }
        changes.push({ kind, operation: previous ? "update" : "create", args: { ...args, id: item.id, ...(previous ? { version: versions[item.id] } : {}) } });
      }
      for (const old of oldItems) if (!input[key].some(item => item.id === old.id)) changes.push({ kind, operation: "delete", args: { id: old.id, version: versions[old.id], ...(kind === "event" ? { linked_task_behavior: "archive" } : {}) } });
    }
    let data: Library | undefined;
    if (changes.length) { data = await api<Library>("/workspace", { changes, expected_user_id: owner }); versions = data.versions || {}; }
    snapshot = input;
    if (audio) {
      for (let i = 0; i < audio.parts.length; i++) {
        const form = new FormData(); form.append("id", audio.id); form.append("part", String(i)); form.append("audio", audio.parts[i], "recording");
        form.append("expected_user_id", String(owner));
        await api("/studio/audio", form);
      }
      data = await api<Library>("/workspace"); versions = data.versions || {};
    }
    if (data && seq === latest) {
      snapshot = data;
      window.dispatchEvent(new CustomEvent("pinpoint-server-workspace", { detail: data }));
    }
  });
  queue = next; return next;
}
export async function loadServerAudio(id: string) {
  const meta = await api<{ parts: { part: number; type: string }[] }>("/studio/audio?id=" + encodeURIComponent(id) + "&manifest=1");
  return Promise.all(meta.parts.map(async part => {
    const response = await fetch("/api/studio/audio?id=" + encodeURIComponent(id) + "&part=" + part.part, { credentials: "same-origin" });
    if (!response.ok) throw new Error("Could not load recording audio."); return response.blob();
  }));
}
