import React, { createContext, useContext, useEffect, useRef, useState } from "react";

import { usePackReady } from "../services/use-device-pack";
import { LocalRecorder } from "../services/local-recorder";
import { LiveTranscription } from "../services/live-transcription";
import { transcribe } from "../services/transcribe";
import { romanize } from "../services/romanize";
import { loadLibrary, saveLibrary } from "../services/local-vault";
import { applyRecordingTitle } from "../utils/recording-title";
import { emptyAudioSummary } from "../utils/assistant-context";
import { planProblem } from "../utils/plans";
import type { Answer } from "../services/assistant";
import { serverMode, currentAccountTimezone } from "../services/server-api";
import { loadServerLibrary } from "../services/server-vault";
export type ConversationTurn = Answer & { q: string; scope?: string };

export type Meeting = {
  id: string;
  title: string;
  titleSource?: "auto" | "manual";
  tag: string;
  minutes: number;
  summary: string;
  people: string;
  date: string;
  pinned?: boolean;
  deleted?: boolean;
  notes: string[];
  bookmarks?: number[];
  hasAudio?: boolean;
  createdAt?: string;
  transcript?: string;
  transcriptLanguage?: string;
  transcriptDraft?: boolean;
  transcriptOriginal?: string;
  englishTranslation?: string;
  transcriptionState?: "queued" | "working" | "done" | "error";
  transcriptionError?: string;
};
export type Task = {
  id: string;
  title: string;
  owner: string;
  due: string;
  status: "To do" | "Doing" | "Done";
  meetingId?: string;
  suggested?: boolean;
  eventId?: string;
};
export type Event = {
  id: string;
  title: string;
  date: string;
  time: string;
  duration: string;
  meetingId?: string;
  taskId?: string;
  status?: "scheduled" | "done" | "cancelled";
};
export const today = () => new Date().toLocaleDateString("en-CA", serverMode ? { timeZone: currentAccountTimezone() } : undefined);
function changeRecording(record: Meeting, changes: Partial<Meeting>): Meeting {
  const next = { ...record, ...changes };
  if (changes.title !== undefined) return { ...next, titleSource: "manual" };
  return "transcript" in changes || "summary" in changes || "notes" in changes ? applyRecordingTitle(next) : next;
}

const seedMeetings: Meeting[] = [];
const seedTasks: Task[] = [];
function useDemoState() {
  const capture = useRef<LocalRecorder | null>(null);
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [meetings, setMeetings] = useState(seedMeetings);
  const [tasks, setTasks] = useState(seedTasks);
  const [events, setEvents] = useState<Event[]>([]);
  const currentEvents = useRef(events);
  useEffect(() => { currentEvents.current = events; }, [events]);
  const [conversation, setConversation] = useState<ConversationTurn[]>([]);
  useEffect(() => {
    if (!serverMode) return;
    const apply = (event: globalThis.Event) => {
      const data = (event as CustomEvent).detail;
      setMeetings(data.meetings); setTasks(data.tasks); setEvents(data.events);
      currentEvents.current = data.events;
    };
    window.addEventListener("pinpoint-server-workspace", apply);
    return () => window.removeEventListener("pinpoint-server-workspace", apply);
  }, []);
  const [recording, setRecording] = useState<"idle" | "listening" | "paused">(
    "idle",
  );
  useEffect(() => {
    if (recording !== "listening" || typeof document === "undefined" || !navigator.wakeLock) return;
    let active = true;
    let requesting = false;
    let lock: WakeLockSentinel | undefined;
    const keepAwake = async () => {
      if (!active || requesting || document.visibilityState !== "visible" || (lock && !lock.released)) return;
      requesting = true;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (active) lock = next;
        else await next.release();
      } catch { /* The browser can decline during power saving. Capture continues. */ }
      finally { requesting = false; }
    };
    void keepAwake();
    document.addEventListener("visibilitychange", keepAwake);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", keepAwake);
      void lock?.release().catch(() => {});
    };
  }, [recording]);
  const [seconds, setSeconds] = useState(0);
  const [recordTitle, setRecordTitle] = useState("");
  const [recordOptions, setRecordOptions] = useState({
    template: "General",
    participants: "",
    language: "Auto",
    saveAudio: true,
  });
  const [bookmarks, setBookmarks] = useState<number[]>([]);
  const [liveNotes, setLiveNotes] = useState<string[]>([]);
  const [liveEnabled, setLiveEnabled] = useState(false);
  const [liveLanguage, setLiveLanguage] = useState("Hinglish");
  const [liveText, setLiveText] = useState("");
  const liveTextRef = useRef("");
  const liveEngine = useRef<LiveTranscription | null>(null);
  const [liveStatus, setLiveStatus] = useState("");
  const [transcriptionProgress, setTranscriptionProgress] = useState("");
  const speechReady = usePackReady("speech");
  const nextTranscription = loaded && speechReady ? (meetings.find(m => !m.deleted && m.transcriptionState === "working") || meetings.find(m => !m.deleted && m.transcriptionState === "queued")) : undefined;
  const transcriptionId = nextTranscription?.id;
  const transcriptionLanguage = nextTranscription?.transcriptLanguage || "Auto";
  useEffect(() => {
    if (!transcriptionId) return;
    const request = new AbortController();
    const update = (changes: Partial<Meeting>) => {
      if (!request.signal.aborted) setMeetings(current => current.map(m => m.id === transcriptionId ? changeRecording(m, changes) : m));
    };
    const run = async () => {
      update({ transcriptionState: "working", transcriptionError: undefined });
      setTranscriptionProgress("Preparing your transcript…");
      try {
        const language = transcriptionLanguage === "English" ? "en" : transcriptionLanguage === "Hindi" ? "hi" : "auto";
        const text = await transcribe(transcriptionId, language, setTranscriptionProgress, request.signal, "fast");
        if (!text.trim()) throw new Error("No clear speech detected. Your audio is safe; try the full model or select the spoken language.");
        update({ transcript: text, transcriptOriginal: undefined, englishTranslation: undefined, transcriptDraft: false });
        const converted = await romanize(text, setTranscriptionProgress, request.signal);
        update({ transcript: converted, transcriptOriginal: text, transcriptionState: "done" });
      } catch (error) {
        update({ transcriptionState: "error", transcriptionError: error instanceof Error ? error.message : "Transcription failed. Your audio is safe." });
      } finally { if (!request.signal.aborted) setTranscriptionProgress(""); }
    };
    void run();
    return () => request.abort();
  }, [transcriptionId, transcriptionLanguage]);
  useEffect(() => {
    if (!liveEnabled || recording !== "listening" || !capture.current?.activeStream) return;
    let active = true;
    const engine = new LiveTranscription(text => {
      if (!active) return;
      liveTextRef.current = [liveTextRef.current, text].filter(Boolean).join("\n");
      setLiveText(liveTextRef.current);
    }, text => { if (active) setLiveStatus(text); });
    liveEngine.current = engine;
    setLiveStatus("Connecting local live transcription…");
    void engine.start(capture.current.activeStream, liveLanguage === "English" ? "en" : liveLanguage === "Hindi" ? "hi" : "hinglish")
      .catch(error => { if (active) setLiveStatus((error instanceof Error ? error.message : "Live text unavailable.") + " Audio recording continues."); engine.stop(); });
    return () => { active = false; engine.stop(); if (liveEngine.current === engine) liveEngine.current = null; };
  }, [liveEnabled, recording, liveLanguage]);
  const [toast, setToast] = useState<{
    text: string;
    undo?: () => void;
  } | null>(null);
  const notify = (text: string, undo?: () => void) => setToast({ text, undo });
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (recording !== "listening") return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);
  useEffect(() => {
    loadLibrary<{ meetings: Meeting[]; tasks: Task[]; events: Event[]; conversation?: ConversationTurn[] }>()
      .then(saved => {
        if (saved) { setMeetings(saved.meetings.map(m => {
          const record = m.summary === emptyAudioSummary ? { ...m, summary: "" } : m;
          return record.titleSource || record.deleted ? record : applyRecordingTitle(record);
        })); setTasks(saved.tasks); setEvents(saved.events); setConversation(saved.conversation || []); }
        setLoaded(true);
      }).catch(() => setStorageError("Could not open local storage. Recording is disabled to protect your data. Reload to retry."));
    return () => { void capture.current?.discard(); };
  }, []);
  useEffect(() => {
    if (!loaded) return;
    saveLibrary({ meetings, tasks, events, conversation }).then(() => setStorageError(""))
      .catch(error => setStorageError(error instanceof Error && error.message.includes("tab") ? error.message : "Changes could not be saved. Keep this tab open and free browser storage, then try again."));
  }, [loaded, meetings, tasks, events, conversation]);
  useEffect(() => {
    if (typeof window === "undefined" || (recording === "idle" && !storageError && !transcriptionId)) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [recording, storageError, transcriptionId]);
  const run = async <T,>(operation: () => Promise<T>): Promise<T | undefined> => {
    if (locked.current) return;
    locked.current = true; setBusy(true);
    try { return await operation(); }
    catch (error) { notify(error instanceof Error ? error.message : "Something went wrong. Please try again."); }
    finally { locked.current = false; setBusy(false); }
  };
  return {
    busy, loaded, storageError,
    refreshServer: async () => {
      if (!serverMode) return;
      const data = await loadServerLibrary<{ meetings: Meeting[]; tasks: Task[]; events: Event[] }>();
      setMeetings(data.meetings); setTasks(data.tasks); setEvents(data.events); currentEvents.current = data.events;
    },
    meetings,
    tasks,
    events,
    recording,
    seconds,
    recordTitle,
    bookmarks,
    liveNotes,
    liveEnabled, setLiveEnabled, liveLanguage, setLiveLanguage, liveText, liveStatus,
    transcriptionProgress,
    toast,
    setToast,
    notify,
    conversation,
    addConversation: (turn: ConversationTurn) => setConversation(current => [...current, turn].slice(-20)),
    clearConversation: (scope?: string) => setConversation(current => current.filter(turn => turn.scope !== scope)),
    scheduleBatch: (plans: { title: string; date: string; time: string; duration: string; meetingId?: string }[]) => {
      if (!loaded || storageError) return [];
      const nextEvents = [...currentEvents.current];
      const addedTasks: Task[] = [];
      const accepted: number[] = [];
      plans.forEach((plan, index) => {
        if (planProblem(plan, nextEvents)) return;
        const id = crypto.randomUUID();
        nextEvents.push({ ...plan, id: "event-" + id });
        if (!serverMode) addedTasks.push({ id: "task-" + id, title: plan.title, owner: "You", due: plan.date, status: "To do", meetingId: plan.meetingId });
        accepted.push(index);
      });
      if (accepted.length) {
        currentEvents.current = nextEvents;
        setEvents(nextEvents);
        setTasks(current => [...current, ...addedTasks]);
        notify(accepted.length === 1 ? "Task scheduled. View it in Calendar." : accepted.length + " tasks scheduled. View them in Calendar.");
      }
      return accepted;
    },
    schedulePlan: (plan: { title: string; date: string; time: string; duration: string; meetingId?: string }) => {
      const problem = planProblem(plan, currentEvents.current);
      if (problem) { notify(problem); return false; }
      const id = crypto.randomUUID();
      if (!serverMode) setTasks(current => [...current, { id: "task-" + id, title: plan.title, owner: "You", due: plan.date, status: "To do", meetingId: plan.meetingId }]);
      const nextEvents = [...currentEvents.current, { ...plan, id: "event-" + id }];
      currentEvents.current = nextEvents;
      setEvents(nextEvents);
      notify("Task added and time scheduled");
      return true;
    },
    start: async (
      title: string,
      options: {
        template: string;
        participants: string;
        language: string;
        saveAudio: boolean;
      },
    ) => run(async () => {
      if (!loaded || storageError) throw new Error("Local storage is not ready. Please reload and try again.");
      const recorder = new LocalRecorder();
      await recorder.resume();
      capture.current = recorder;
      recorder.onInterrupted = () => {
        void recorder.pause();
        setRecording("paused");
        notify("Microphone interrupted. Resume when you are ready.");
      };
      setRecordTitle(title);
      setRecordOptions(options);
      setSeconds(0);
      setBookmarks([]);
      setLiveNotes([]);
      setLiveEnabled(false);
      liveTextRef.current = "";
      setLiveText(""); setLiveStatus("");
      setRecording("listening");
      return true;
    }),
    pause: () => run(async () => {
      if (recording === "paused") { await capture.current?.resume(); setRecording("listening"); }
      else { await capture.current?.pause(); setRecording("paused"); }
    }),
    bookmark: () => {
      setBookmarks((b) => [...b, seconds]);
      notify("Moment bookmarked");
    },
    addLiveNote: (note: string) => setLiveNotes((n) => [...n, note]),
    stop: () => run(async () => {
      liveEngine.current?.stop();
      const parts = await capture.current?.finish();
      setRecording("paused");
      if (!parts?.some(part => part.size)) throw new Error("No audio captured. Resume and try again.");
      const id = `meeting-${crypto.randomUUID()}`;
      const entry = applyRecordingTitle<Meeting>({
        id, title: recordTitle || "Recording · " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        titleSource: recordTitle ? "manual" : "auto", tag: recordOptions.template,
        minutes: Math.max(1, Math.ceil(seconds / 60)), people: "You", date: today(),
        createdAt: new Date().toISOString(), hasAudio: true,
        summary: "",
        notes: liveNotes, bookmarks,
        transcript: liveTextRef.current || undefined,
        transcriptLanguage: recordOptions.language || "Auto",
        transcriptDraft: !!liveTextRef.current,
        transcriptionState: "queued",
      });
      await saveLibrary({ meetings: [entry, ...meetings], tasks, events, conversation }, { id, parts });
      if (!serverMode) setMeetings(current => [entry, ...current]);
      capture.current = null;
      setRecording("idle");
      return id;
    }),
    discard: () => run(async () => {
      liveEngine.current?.stop();
      await capture.current?.discard();
      capture.current = null;
      setRecording("idle");
      setSeconds(0);
      return true;
    }),
    toggleTask: (id: string) => {
      const previous = tasks.find((t) => t.id === id);
      if (!previous) return;
      setTasks((ts) =>
        ts.map((t) =>
          t.id === id
            ? { ...t, status: t.status === "Done" ? "To do" : "Done" }
            : t,
        ),
      );
      notify(
        previous.status === "Done" ? "Task reopened" : "Task completed",
        () => setTasks((ts) => ts.map((t) => (t.id === id ? previous : t))),
      );
    },
    moveTask: (id: string, status: Task["status"]) =>
      setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, status } : t))),
    updateTask: (id: string, changes: Partial<Task>) => {
      setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, ...changes } : t)));
      notify("Task updated");
    },
    addTask: (task: Omit<Task, "id">) => {
      setTasks((ts) => [...ts, { ...task, id: `task-${crypto.randomUUID()}` }]);
      notify("Task added");
    },
    removeTask: (id: string) => {
      const removed = tasks.find((t) => t.id === id);
      setTasks((ts) => ts.filter((t) => t.id !== id));
      notify(
        "Task removed",
        () => removed && setTasks((ts) => [...ts, removed]),
      );
    },
    review: (id: string, accept: boolean) => {
      setTasks((ts) =>
        accept
          ? ts.map((t) => (t.id === id ? { ...t, suggested: false } : t))
          : ts.filter((t) => t.id !== id),
      );
      notify(accept ? "Suggestion added to tasks" : "Suggestion dismissed");
    },
    updateEvent: (id: string, changes: Partial<Event>) => {
      setEvents((es) =>
        es.map((e) => (e.id === id ? { ...e, ...changes } : e)),
      );
      notify("Event updated");
    },
    addEvent: (event: Omit<Event, "id">) => {
      setEvents((es) => [...es, { ...event, id: `event-${crypto.randomUUID()}` }]);
      notify("Event added");
    },
    removeEvent: (id: string) => {
      const removed = events.find((e) => e.id === id);
      setEvents((es) => es.filter((e) => e.id !== id));
      notify(
        "Event removed",
        () => removed && setEvents((es) => [...es, removed]),
      );
    },
    pin: (id: string) =>
      setMeetings((ms) =>
        ms.map((m) => (m.id === id ? { ...m, pinned: !m.pinned } : m)),
      ),
    deleteMeetings: (ids: string[]) => {
      setMeetings((ms) =>
        ms.map((m) => (ids.includes(m.id) ? { ...m, deleted: true } : m)),
      );
      notify(`${ids.length} ${ids.length === 1 ? "recording" : "recordings"} moved to Recently deleted`, () =>
        setMeetings((ms) =>
          ms.map((m) => (ids.includes(m.id) ? { ...m, deleted: false } : m)),
        ),
      );
    },
    deleteMeeting: (id: string) => {
      setMeetings((ms) =>
        ms.map((m) => (m.id === id ? { ...m, deleted: true } : m)),
      );
      notify("Moved to Recently deleted", () =>
        setMeetings((ms) =>
          ms.map((m) => (m.id === id ? { ...m, deleted: false } : m)),
        ),
      );
    },
    restore: (id: string) =>
      setMeetings((ms) =>
        ms.map((m) => (m.id === id ? { ...m, deleted: false } : m)),
      ),
    updateMeeting: (id: string, changes: Partial<Meeting>) =>
      setMeetings((ms) =>
        ms.map((m) => (m.id === id ? changeRecording(m, changes) : m)),
      ),
  };
}
const DemoContext = createContext<ReturnType<typeof useDemoState> | null>(null);
export function DemoProvider({ children }: { children: React.ReactNode }) {
  const value = useDemoState();
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}
export function useDemo() {
  const value = useContext(DemoContext);
  if (!value) throw new Error("DemoProvider required");
  return value;
}
export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
