import { validDate } from "./calendar.ts";
export function taskDate(value: string, today: string) {
  const input = value.trim();
  if (input.toLowerCase() === "today") return today;
  if (input.toLowerCase() === "tomorrow") {
    const date = new Date(today + "T12:00:00Z");
    date.setUTCDate(date.getUTCDate() + 1);
    return date.toISOString().slice(0, 10);
  }
  return validDate(input) ? input : "";
}
export function taskMatches(task: { title: string; due: string; status: string; suggested?: boolean }, filter: string, query: string, today: string) {
  if (!task.title.toLowerCase().includes(query.toLowerCase())) return false;
  if (filter === "Suggested") return !!task.suggested;
  if (task.suggested) return false;
  if (filter === "All") return true;
  if (filter === "Done") return task.status === "Done";
  if (task.status === "Done") return false;
  const date = taskDate(task.due, today);
  return filter === "Today" ? date === today : filter === "Overdue" ? !!date && date < today : true;
}
