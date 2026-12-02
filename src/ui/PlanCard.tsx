import { useState } from "react";
import { type Plan } from "../services/assistant";
import { useDemo } from "../demo/store";
import { planProblem } from "../utils/plans";
import { Surface, Label, Field, Action } from "./kit";
export function PlanCard({ plan }: { plan: Plan }) {
  const d = useDemo();
  const [title, setTitle] = useState(plan.title);
  const [date, setDate] = useState(plan.date);
  const [time, setTime] = useState(plan.time);
  const [duration, setDuration] = useState(String(plan.duration || 30));
  const [saved, setSaved] = useState(false);
  const proposed = { title, date, time, duration: duration + " min", meetingId: plan.sourceId || undefined };
  const problem = planProblem(proposed, d.events);
  if (saved) return <Surface><Label>Scheduled: {title} · {date} at {time}</Label></Surface>;
  return <Surface>
    <Label bold>Suggested task</Label>
    {!!plan.quote && <Label muted size={12}>Source: “{plan.quote}”</Label>}
    <Field label="Task" value={title} onChange={setTitle} />
    <Field label="Date (YYYY-MM-DD)" value={date} onChange={setDate} />
    <Field label="Start time (HH:MM)" value={time} onChange={setTime} />
    <Field label="Minutes" value={duration} onChange={setDuration} />
    {!!problem && <Label muted size={12}>{problem}</Label>}
    <Action disabled={!!problem || !d.loaded || !!d.storageError} onPress={() => { if (d.schedulePlan(proposed)) setSaved(true); }}>Confirm &amp; schedule task</Action>
  </Surface>;
}
