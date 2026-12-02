import test from "node:test";
import assert from "node:assert/strict";
import { applyRecordingTitle } from "../src/utils/recording-title.ts";

const base = {
  title: "Recording · 06:25 PM",
  summary: "",
  notes: [],
  date: "2026-11-26",
  transcript: "",
};

test("a stated topic or a concrete deadline beats a generic opening", () => {
  assert.equal(
    applyRecordingTitle({
      ...base,
      transcript:
        "Hello everyone! Today we are going to discuss the Jaipur trip budget. We should call the hotel in the morning.",
    }).title,
    "Jaipur trip budget",
  );
  assert.equal(
    applyRecordingTitle({
      ...base,
      transcript:
        "Today is our team meeting. Please send the project report by Friday. We will review it later.",
    }).title,
    "Project report by Friday",
  );
});
test("Hindi and Hinglish retain the actual names and words", () => {
  assert.equal(
    applyRecordingTitle({
      ...base,
      transcript: "Aaj hum Jaipur trip ke budget ke baare mein baat karenge.",
    }).title,
    "Jaipur trip ke budget",
  );
  assert.equal(
    applyRecordingTitle({
      ...base,
      transcript: "आज हम जयपुर यात्रा के बजट के बारे में बात करेंगे।",
    }).title,
    "जयपुर यात्रा के बजट",
  );
  for (const text of ["जयपुर यात्रा का बजट", "Jaipur trip ka budget"]) {
    assert.equal(
      applyRecordingTitle({ ...base, transcript: "Um, " + text + "!" }).title,
      text,
    );
  }
});
test("notes can name a recording before the transcript and manual names stay fixed", () => {
  const fromNote = applyRecordingTitle({ ...base, notes: ["Cello rehearsal"] });
  assert.equal(fromNote.title, "Cello rehearsal");
  assert.equal(
    applyRecordingTitle({
      ...fromNote,
      transcript: "Sunday string quartet rehearsal.",
    }).title,
    "Sunday string quartet rehearsal",
  );
  for (const manual of [
    { ...base, title: "My diary" },
    { ...base, titleSource: "manual" as const },
  ]) {
    assert.equal(
      applyRecordingTitle({ ...manual, transcript: "The quarterly budget" })
        .title,
      manual.title,
    );
  }
});
test("silence and greeting-only audio keep a neutral timestamp", () => {
  assert.equal(
    applyRecordingTitle({
      ...base,
      transcript: "[Music] Hello everyone. Um. Okay.",
    }).title,
    base.title,
  );
});
