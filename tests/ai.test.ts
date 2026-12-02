import { test } from "node:test";
import assert from "node:assert/strict";
import { wav16 } from "../src/utils/wav.ts";
import { planProblem, exactPlan, directSchedule } from "../src/utils/plans.ts";
import { emptyAudioSummary, selectContext } from "../src/utils/assistant-context.ts";
test("assistant retrieves old matching text and excludes deleted recordings", () => {
  const base = {title: "Note", date:"2026-11-25", summary:"", notes:[]};
  const records = Array.from({length:12}, (_,i) => ({...base,id:String(i),transcript:"Unrelated content"}));
  records[11].transcript = "We decided the project codename is Peacock.";
  const result = selectContext(records, "What is the Peacock project?");
  assert.equal(result[0].id, "11");
  assert.equal(selectContext([{...records[11],deleted:true}], "Peacock").length, 0);
  assert.ok(result.reduce((sum,r)=>sum+r.text.length,0) <= 8000);
});
test("WAV is mono 16 kHz PCM with clipping and a correct header", () => {
  const wav = wav16(new Float32Array([-2, 0, 2]));
  const v = new DataView(wav);
  assert.equal(new TextDecoder().decode(wav.slice(0, 4)), "RIFF");
  assert.equal(v.getUint32(24, true), 16000);
  assert.equal(v.getUint16(22, true), 1);
  assert.equal(v.getUint32(40, true), 6);
  assert.equal(v.getInt16(44, true), -32768);
  assert.equal(v.getInt16(48, true), 32767);
});
test("plans reject invalid, past, duplicate, conflicting and overnight entries", () => {
  const plan = {title: "Review", date:"2099-02-01", time:"15:00", duration:"30 min"};
  assert.equal(planProblem(plan, []), "");
  assert.match(planProblem({...plan,date:"2099-02-30"}, []), /real date/);
  assert.match(planProblem({...plan,date:"2000-01-01"}, []), /future/);
  assert.match(planProblem(plan, [plan]), /already/);
  assert.match(planProblem(plan, [{...plan,title:"Other"}]), /overlaps/);
  assert.match(planProblem({...plan,time:"23:50"}, []), /overnight/);
});
test("automatic scheduling requires exact supported evidence and excludes ambiguity", () => {
  const plan = {date:"2099-02-01",time:"15:00",duration:30,quote:"Review on 2099-02-01 at 15:00 for 30 minutes.",needsClarification:false};
  assert.equal(exactPlan(plan), true);
  assert.equal(exactPlan({...plan,quote:"Kal review karna hai"}), false);
  assert.equal(exactPlan({...plan,quote:"Maybe " + plan.quote}), false);
  assert.equal(exactPlan({...plan,needsClarification:true}), false);
});
test("direct scheduling accepts a single fully specified command and leaves uncertainty for review", () => {
  const request = "Schedule studio review on 2099-02-01 at 15:00 for 30 minutes.";
  const plan = directSchedule(request);
  assert.equal(plan?.title, "studio review");
  assert.equal(plan?.duration, 30);
  assert.equal(plan?.quote, request);
  for (const ambiguous of ["Maybe " + request, "Don't " + request, request + " Unless busy.", request.replace("review", "review if free"), request.replace("2099-02-01", "tomorrow"), request.replace("30 minutes", "0 minutes")]) {
    assert.equal(directSchedule(ambiguous), null);
  }
});

test("a late deadline survives the compact model's passage budget", () => {
  const transcript = "The report is open. " + "We discussed the budget. ".repeat(140)
    + "The Lotus report deadline is Friday.";
  const records = [{ id: "a", title: "Studio", date: "2026-11-26", transcript, summary: "", notes: [] }];
  const [passage] = selectContext(records, "When is the Lotus report deadline?");
  assert.match(passage.text.slice(0, 350), /Lotus report deadline is Friday/);
  assert.ok(transcript.includes(passage.text));
  assert.deepEqual(selectContext([{ ...records[0], transcript: "", summary: emptyAudioSummary }], "audio"), []);
});
