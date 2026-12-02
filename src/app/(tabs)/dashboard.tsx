import { router } from "expo-router";
import { useDemo, today } from "../../demo/store";
import { groupSchedule } from "../../utils/calendar-agenda";
import { Action, Label, Page, Surface } from "../../ui/kit";
export default function Dashboard() {
  const d = useDemo(); const date = today(); const day = groupSchedule(d.events, d.tasks, date).get(date);
  const open = d.tasks.filter(t => !t.suggested && t.status !== "Done");
  return <Page title="Dashboard">
    <Surface><Label size={24} bold>Your day, in one place.</Label><Label muted>{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</Label><Action onPress={() => router.push("/ai")}>Plan with Pinpoint</Action></Surface>
    <Surface><Label bold>Today</Label>{!day?.events.length && !day?.tasks.length ? <Label muted>No commitments for today.</Label> : <>{day?.events.map(event => <Action key={event.id} secondary onPress={() => router.push({ pathname: "/event", params: { id: event.id } })}>{event.time + " · " + event.title}</Action>)}{day?.tasks.map(task => <Action key={task.id} secondary onPress={() => router.push({ pathname: "/task", params: { id: task.id } })}>{"Due today · " + task.title}</Action>)}</>}<Action quiet onPress={() => router.push("/calendar")}>Open calendar</Action></Surface>
    <Surface><Label bold>{open.length} open {open.length === 1 ? "task" : "tasks"}</Label>{open.slice(0, 4).map(task => <Action key={task.id} quiet onPress={() => router.push({ pathname: "/task", params: { id: task.id } })}>{task.title}</Action>)}<Action secondary onPress={() => router.push("/tasks")}>View tasks</Action></Surface>
    <Surface><Label bold>Keep a thought</Label><Label muted>Your recordings, transcripts and notes live in Studio.</Label><Action secondary onPress={() => router.push("/")}>Open Studio</Action></Surface>
  </Page>;
}
