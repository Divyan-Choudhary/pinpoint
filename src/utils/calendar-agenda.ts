import type { Event, Task } from "../demo/store";
import { taskDate } from "./tasks.ts";

export type Day = { events: Event[]; tasks: Task[] };
export function groupSchedule(events: Event[], tasks: Task[], now: string) {
  const days = new Map<string, Day>();
  const get = (iso: string) => {
    if (!days.has(iso)) days.set(iso, { events: [], tasks: [] });
    return days.get(iso)!;
  };
  const paired = new Set<string>();
  for (const event of events) {
    get(event.date).events.push(event);
    paired.add(event.date + "/" + (event.taskId || event.id.replace(/^event-/, "task-")));
  }
  for (const task of tasks) {
    const due = taskDate(task.due, now);
    if (
      !due ||
      task.suggested ||
      task.status === "Done" ||
      paired.has(due + "/" + task.id)
    )
      continue;
    get(due).tasks.push(task);
  }
  for (const day of days.values())
    day.events.sort((a, b) => a.time.localeCompare(b.time));
  return days;
}
