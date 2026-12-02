import { test } from "node:test";
import assert from "node:assert/strict";
import { localRequest } from "../src/services/assistant.ts";

test("brief busy response is retried when switching from live to saved transcription", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => ++calls === 1 ? Response.json({ error: "Busy" }, { status: 409 }) : Response.json({ text: "Ready" });
  try {
    const result = await localRequest("/transcribe?language=auto", new Uint8Array(44), "audio/wav", new AbortController().signal);
    assert.equal(result.text, "Ready");
    assert.equal(calls, 2);
  } finally { globalThis.fetch = original; }
});

test("cancelling while waiting for a busy service prevents another request", async () => {
  const original = globalThis.fetch;
  const controller = new AbortController();
  let calls = 0;
  globalThis.fetch = async () => { calls++; controller.abort(); return Response.json({ error: "Busy" }, { status: 409 }); };
  try {
    await assert.rejects(localRequest("/transcribe", "", "audio/wav", controller.signal), /Cancelled/);
    assert.equal(calls, 1);
  } finally { globalThis.fetch = original; }
});
