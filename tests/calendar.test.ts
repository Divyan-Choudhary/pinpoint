import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  validDate,
  timeMinutes,
  durationMinutes,
  overlaps,
} from "../src/utils/calendar.ts";
test("dates reject rollover and permit leap days", () => {
  assert.equal(validDate("2026-02-30"), false);
  assert.equal(validDate("2024-02-29"), true);
  assert.equal(validDate("2026-02-29"), false);
});
test("clock and duration reject invalid inputs", () => {
  assert.equal(timeMinutes("24:00"), null);
  assert.equal(timeMinutes("17:30"), 1050);
  assert.equal(durationMinutes("30 min"), 30);
  assert.equal(durationMinutes("-3"), null);
});
test("overlap catches partial overlaps but permits adjacent events", () => {
  const event = { date: "2026-11-24", time: "17:00", duration: "30 min" };
  assert.equal(overlaps(event, { ...event, time: "17:15" }), true);
  assert.equal(overlaps(event, { ...event, time: "17:30" }), false);
  assert.equal(overlaps(event, { ...event, date: "2026-11-25" }), false);
});
