import { deviceJob } from "./device-engine.ts";
import { directSchedule } from "../utils/plans.ts";
import { taskDate } from "../utils/tasks.ts";
import type { Answer } from "./assistant.ts";

import type { Event, Task } from "../demo/store";
import { groupSchedule } from "../utils/calendar-agenda.ts";

type Source = { id: string; title: string; text: string };
type Workspace = {
  question: string;
  today: string;
  records: Source[];
  recordingOnly?: boolean;
  tasks: Task[];
  calendar: Event[];
};

export function workspaceAnswer(input: Workspace): Answer | undefined {
  const reply = (answer: string): Answer => ({
    answer,
    sources: [],
    plans: [],
  });
  const plan = directSchedule(input.question);
  if (plan)
    return {
      ...reply("Review this time before adding it to your calendar."),
      plans: [plan],
    };
  if (
    input.recordingOnly &&
    /(?:find|extract|list|identify|what).*?(?:tasks?|commitments?|action items?)/i.test(
      input.question,
    )
  ) {
    const plans: Answer["plans"] = [];
    for (const record of input.records) {
      const sentences = record.text.match(/[^.!?।\n]+[.!?।]?/gu) || [];
      for (const sentence of sentences) {
        const quote = sentence.trim();
        if (quote.length < 8 || quote.length > 240 || quote.endsWith("?"))
          continue;
        if (
          /\b(?:if|maybe|might|cancel(?:led)?|never|not|no longer|don['’]t|nahi+n?|mat|shayad|agar)\b|नहीं|मत |शायद|अगर/iu.test(
            quote,
          )
        )
          continue;
        if (
          !/\b(?:please (?:send|review|call|email|book|finish|share)|(?:I|we)(?:['’]ll| will| need to| have to)|(?:karna|bhejna|dena|lena|banana) (?:hai|hoga)|(?:karunga|karungi|karenge|bhejunga))\b|(?:करना|भेजना|देना) है|करूंगा|करेंगे/iu.test(
            quote,
          )
        )
          continue;
        if (plans.some((p) => p.quote === quote)) continue;
        plans.push({
          title: quote.replace(/[.!।]$/, ""),
          quote,
          sourceId: record.id,
          date: "",
          time: "",
          duration: 30,
          needsClarification: true,
        });
        if (plans.length === 4) break;
      }
      if (plans.length === 4) break;
    }
    return {
      answer: plans.length
        ? "I found these possible commitments. Choose a date and time for any you want to schedule."
        : "I could not identify a clear commitment in the saved passage.",
      sources: [...new Set(plans.map((p) => p.sourceId))],
      plans,
    };
  }
  if (input.recordingOnly) return;
  const q = input.question
    .trim()
    .toLowerCase()
    .replace(/[?.!]+$/, "");
  const agenda =
    /^(?:what(?:'s| is) (?:on )?my (?:agenda|calendar|schedule)(?: for)?|show (?:me )?(?:my |the )?(?:calendar|agenda)(?: for)?|what do i have planned for|what(?:'s| is) planned for) (today|tomorrow|\d{4}-\d{2}-\d{2})$/.exec(
      q,
    );
  if (agenda) {
    const date = taskDate(agenda[1], input.today);
    if (!date) return reply("Choose a valid calendar date.");
    const day = groupSchedule(input.calendar, input.tasks, input.today).get(
      date,
    );
    const lines = day
      ? [
          ...day.events.map((e) => e.time + " · " + e.title),
          ...day.tasks.map((t) => "Due · " + t.title),
        ]
      : [];
    return reply(
      lines.length
        ? lines.join("\n")
        : "Your calendar is clear for " + date + ".",
    );
  }
  if (
    /^(?:what are|list|show)(?: me)? my (?:open )?tasks(?: for (?:today|tomorrow))?$/.test(
      q,
    )
  ) {
    const due = / for (today|tomorrow)$/.exec(q);
    const tasks = input.tasks.filter(
      (t) =>
        !t.suggested &&
        t.status !== "Done" &&
        (!due ||
          taskDate(t.due, input.today) === taskDate(due[1], input.today)),
    );
    return reply(
      tasks.length
        ? tasks
            .map((t) => "• " + t.title + (t.due ? " · " + t.due : ""))
            .join("\n")
        : "No open tasks match this view.",
    );
  }
}

export async function deviceAnswer(
  input: Workspace,
  signal?: AbortSignal,
): Promise<Answer> {
  const quick = workspaceAnswer(input);
  if (quick) return quick;
  const records = input.records.slice(0, 3);
  if (input.recordingOnly && !records.length)
    return {
      answer:
        "This recording needs a transcript or a note before I can answer from it.",
      sources: [],
      plans: [],
    };
  const question = input.question.trim().slice(0, 350);
  // Leave room within the model's short context window for both question and answer.
  const passages = records.map((r) =>
    r.text.trim().slice(0, Math.floor(1050 / records.length)),
  );
  const prompt = passages.length
    ? "Answer the question using the passage. Passage: " +
      passages.join("\n") +
      "\nQuestion: " +
      question
    : "Answer this question briefly: " + question;
  const answer = await deviceJob("assistant", { op: "infer", prompt }, signal);
  if (!answer.trim())
    throw new Error("The model returned no answer. Try a shorter question.");
  if (!records.length)
    return { answer: "From the compact model, without a saved source:\n\n" + answer, sources: [], plans: [] };
  const index = passages.findIndex((s) =>
    s.toLowerCase().includes(answer.trim().toLowerCase()),
  );
  if (index >= 0) return { answer, sources: [records[index].id], plans: [] };
  return {
    answer:
      "I could not verify a direct answer. The closest saved passage is:\n\n“" +
      passages[0] +
      "”",
    sources: [records[0].id],
    plans: [],
  };
}
