import { test } from "node:test";
import assert from "node:assert/strict";
import { workspaceAnswer } from "../src/services/device-answer.ts";
import { romanHindi } from "../src/utils/roman-hindi.ts";

const input = {
  question: "",
  today: "2026-12-31",
  tasks: [],
  calendar: [],
  records: [],
};

test("static assistant looks up tomorrow across years and preserves recording scope", () => {
  const query = {
    ...input,
    question: "What do I have planned for tomorrow?",
    calendar: [
      {
        id: "event-1",
        duration: "30 min",
        title: "Review",
        date: "2027-01-01",
        time: "13:00",
      },
    ],
  };
  assert.match(workspaceAnswer(query)!.answer, /13:00 · Review/);
  assert.equal(workspaceAnswer({ ...query, recordingOnly: true }), undefined);
});

test("a mixed-language recording yields source quotes for optional scheduling", () => {
  const text =
    "Kal report bhejna hai. Maybe we will cancel the trip. Please send the slides.";
  const result = workspaceAnswer({
    ...input,
    question: "Find my tasks and calendar commitments in this recording.",
    recordingOnly: true,
    records: [{ id: "a", title: "Journal", text }],
  })!;
  assert.deepEqual(result.sources, ["a"]);
  assert.deepEqual(
    result.plans.map((p) => p.quote),
    ["Kal report bhejna hai.", "Please send the slides."],
  );
  assert.ok(
    result.plans.every(
      (p) =>
        text.includes(p.quote) && p.needsClarification && !p.date && !p.time,
    ),
  );
});

test("browser romanization retains Latin words, numeric values and negation", () => {
  assert.equal(
    romanHindi("आज team को ३ बजे मत भेजना।"),
    "aaj team ko 3 baje mat bhejnaa.",
  );
});

test("the selected-day answer includes unscheduled due tasks once", () => {
  const task = {
    id: "task-a",
    title: "Call the studio",
    owner: "Me",
    due: "2027-01-01",
    status: "To do" as const,
  };
  const result = workspaceAnswer({
    ...input,
    question: "What is on my calendar for 2027-01-01?",
    tasks: [
      task,
      { ...task, id: "task-b", title: "Pack notes" },
      { ...task, id: "task-c", status: "Done" },
    ],
    calendar: [
      {
        id: "event-a",
        title: task.title,
        date: task.due,
        time: "10:00",
        duration: "30 min",
      },
    ],
  });
  assert.equal(result?.answer, "10:00 · Call the studio\nDue · Pack notes");
});
