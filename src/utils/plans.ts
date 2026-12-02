import { validDate, timeMinutes, durationMinutes, overlaps } from "./calendar.ts";

// A single explicitly timed command can be handled without model inference.
export function directSchedule(question: string) {
  const match = /^(?:please )?schedule ([\p{L}\p{M}\d][\p{L}\p{M}\d '-]{0,99}?) on (\d{4}-\d{2}-\d{2}) at (\d{2}:\d{2}) for (\d{1,4}) (?:min|minutes?)\.?$/iu.exec(question.trim());
  if (!match) return null;
  const [, title, date, time, minutes] = match;
  if (/\b(unless|depending|possibly|either|instead|except|but|only|whether|provided|when|or)\b/i.test(title)) return null;
  const plan = { title: title.trim(), date, time, duration: Number(minutes), sourceId: "", quote: question.trim(), needsClarification: false };
  return durationMinutes(minutes) && exactPlan(plan) ? plan : null;
}

export function exactPlan(plan: { date: string; time: string; duration: number; quote: string; needsClarification: boolean }) {
  // Conservative opt-in shortcut. Relative language, inferred durations and
  // negated/hypothetical statements always stay in the review queue.
  return !plan.needsClarification && validDate(plan.date) && timeMinutes(plan.time) !== null &&
    plan.quote.includes(plan.date) && plan.quote.includes(plan.time) &&
    new RegExp("\\b" + plan.duration + "\\s*(?:min|minutes|minute)\\b", "i").test(plan.quote) &&
    !/\b(if|maybe|might|cancel|cancelled|not|don't|never|nahi|nahin|shayad|agar)\b|नहीं|मत|शायद|अगर/i.test(plan.quote);
}
export function planProblem(plan: { title: string; date: string; time: string; duration: string }, events: { title: string; date: string; time: string; duration: string }[]) {
  if (!plan.title.trim()) return "Add a task title.";
  if (!validDate(plan.date) || timeMinutes(plan.time) === null || durationMinutes(plan.duration) === null) return "Confirm a real date, a 24-hour start time and a duration in minutes.";
  const start = new Date(plan.date + "T" + plan.time + ":00");
  if (start.getTime() <= Date.now()) return "Choose a future date and time.";
  if (timeMinutes(plan.time)! + durationMinutes(plan.duration)! > 1440) return "Split overnight tasks into separate days.";
  if (events.some(event => event.title.toLowerCase() === plan.title.trim().toLowerCase() && event.date === plan.date && event.time === plan.time)) return "This task is already scheduled.";
  if (events.some(event => overlaps(event, plan))) return "This time overlaps another event. Choose a free time.";
  return "";
}
