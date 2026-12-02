import { test } from "node:test";
import assert from "node:assert/strict";
import { LiveTranscription, livePCMProcessor } from "../src/services/live-transcription.ts";
import { runInNewContext } from "node:vm";

test("audio worklet emits independent 12-second mono chunks without echoing microphone audio", () => {
  const chunks: Float32Array[] = [];
  let Processor: (new () => { process(inputs: Float32Array[][]): boolean }) | undefined;
  runInNewContext(livePCMProcessor, {
    Float32Array,
    AudioWorkletProcessor: class { port = { postMessage: (pcm: Float32Array) => chunks.push(pcm) }; },
    registerProcessor: (name: string, implementation: typeof Processor) => {
      assert.equal(name, "pinpoint-pcm"); Processor = implementation;
    },
  });
  assert.ok(Processor);
  const processor = new Processor();
  const left = new Float32Array(128).fill(0.2);
  const right = new Float32Array(128).fill(0.4);
  for (let frame = 0; frame < 1500; frame++) assert.equal(processor.process([[left, right]]), true);
  assert.equal(chunks.length, 1);
  assert.equal(chunks[0].length, 16000 * 12);
  assert.ok(Math.abs(chunks[0][0] - 0.3) < 0.00001);
  for (let frame = 0; frame < 1500; frame++) processor.process([[new Float32Array(128)]]);
  assert.equal(chunks.length, 2);
  assert.notEqual(chunks[0].buffer, chunks[1].buffer);
  assert.equal(chunks[1][0], 0);
});

test("live draft skips silence, bounds concurrent requests, and cancels without stopping microphone", async () => {
  const oldFetch = globalThis.fetch;
  const originalContext = Object.getOwnPropertyDescriptor(globalThis, "AudioContext");
  const originalNode = Object.getOwnPropertyDescriptor(globalThis, "AudioWorkletNode");
  let closed = 0;
  let disconnected = 0;
  let inference = 0;
  let requestSignal: AbortSignal | undefined;
  let reply: ((response: Response) => void) | undefined;
  const messages: string[] = [];
  const texts: string[] = [];
  const port = { onmessage: null as null | ((event: { data: Float32Array }) => void), close() {} };
  class Context {
    audioWorklet = { addModule: async () => {} };
    destination = {};
    createMediaStreamSource() { return { connect() {}, disconnect() { disconnected++; } }; }
    async resume() {}
    async close() { closed++; }
  }
  class Node {
    port = port;
    connect() {}
    disconnect() { disconnected++; }
  }
  Object.defineProperty(globalThis, "AudioContext", { configurable: true, value: Context });
  Object.defineProperty(globalThis, "AudioWorkletNode", { configurable: true, value: Node });
  globalThis.fetch = async (url, init) => {
    if (String(url).endsWith("/status")) return Response.json({ speech: true });
    inference++;
    requestSignal = init?.signal as AbortSignal;
    assert.ok(String(url).includes("language=hinglish&quality=fast"));
    return new Promise(resolve => { reply = resolve; });
  };
  const engine = new LiveTranscription(text => texts.push(text), status => messages.push(status));
  try {
    await engine.start({} as MediaStream, "hinglish");
    port.onmessage?.({ data: new Float32Array(192000) });
    assert.equal(inference, 0);
    const speech = new Float32Array(192000).fill(0.1);
    port.onmessage?.({ data: speech });
    port.onmessage?.({ data: speech });
    assert.equal(inference, 1);
    assert.ok(messages.some(message => message.includes("skipped")));
    reply?.(Response.json({ text: "आज team meeting है" }));
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(texts, ["आज team meeting है"]);
    port.onmessage?.({ data: speech });
    engine.stop();
    assert.equal(requestSignal?.aborted, true);
    reply?.(Response.json({ text: "must not append after stop" }));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(texts.length, 1);
    assert.equal(closed, 1);
    assert.equal(disconnected, 2);
    assert.equal(port.onmessage, null);
  } finally {
    globalThis.fetch = oldFetch;
    if (originalContext) Object.defineProperty(globalThis, "AudioContext", originalContext); else Reflect.deleteProperty(globalThis, "AudioContext");
    if (originalNode) Object.defineProperty(globalThis, "AudioWorkletNode", originalNode); else Reflect.deleteProperty(globalThis, "AudioWorkletNode");
  }
});
