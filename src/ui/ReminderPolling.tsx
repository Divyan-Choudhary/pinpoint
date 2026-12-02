import { useEffect, useRef } from "react";
import { api, serverMode } from "../services/server-api";
import { useDemo } from "../demo/store";
export function ReminderPolling() {
  const d = useDemo(); const notify = useRef(d.notify); const seen = useRef(new Set<string>());
  useEffect(() => { notify.current = d.notify; }, [d.notify]);
  useEffect(() => {
    if (!serverMode) return;
    let active = true;
    const poll = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const data = await api<{ items: { id: string; title: string; start_at: string }[] }>("/reminders");
        if (!active) return;
        for (const event of data.items) {
          const token = event.id + event.start_at;
          if (seen.current.has(token)) continue;
          seen.current.add(token); notify.current("Coming up: " + event.title);
          break;
        }
      } catch { /* Connection failures remain visible through normal workspace requests. */ }
    };
    void poll(); const timer = setInterval(() => void poll(), 60000);
    return () => { active = false; clearInterval(timer); };
  }, []);
  return null;
}
