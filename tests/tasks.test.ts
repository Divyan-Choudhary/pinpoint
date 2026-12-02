import { test } from "node:test";
import assert from "node:assert/strict";
import { taskDate, taskMatches } from "../src/utils/tasks.ts";
test("task date normalizes relative inputs and rejects invalid dates", () => {
  assert.equal(taskDate("tomorrow", "2026-12-31"), "2027-01-01");
  assert.equal(taskDate("TODAY", "2026-11-25"), "2026-11-25");
  assert.equal(taskDate("2026-02-30", "2026-11-25"), "");
  assert.equal(taskDate("17:00", "2026-11-25"), "");
});
test("task views distinguish overdue, today, done and search", () => {
  const task = { title: "Send report", due: "2026-11-24", status: "To do" };
  assert.equal(taskMatches(task, "Overdue", "REPORT", "2026-11-25"), true);
  assert.equal(taskMatches(task, "Today", "", "2026-11-25"), false);
  assert.equal(taskMatches({ ...task, status: "Done" }, "Overdue", "", "2026-11-25"), false);
  assert.equal(taskMatches({ ...task, due: "" }, "Overdue", "", "2026-11-25"), false);
  assert.equal(taskMatches(task, "All", "shopping", "2026-11-25"), false);
});
