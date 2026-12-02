import { test } from "node:test";
import assert from "node:assert/strict";
import { LocalRecorder } from "../src/services/local-recorder.ts";
import { seal, unseal } from "../src/services/local-vault.ts";

test("AES-GCM round trip, unique IVs and tamper detection", async () => {
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  const bytes = new TextEncoder().encode("private audio fixture").buffer;
  const a = await seal(bytes, key);
  const b = await seal(bytes, key);
  assert.notDeepEqual(a.iv, b.iv);
  assert.deepEqual(await unseal(a, key), bytes);
  new Uint8Array(a.data)[0] ^= 1;
  await assert.rejects(unseal(a, key));
});

test("mobile-compatible recorder prefers a format the browser advertises", async () => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const originalRecorder = Object.getOwnPropertyDescriptor(globalThis, "MediaRecorder");
  const types: string[] = [];
  class Recorder {
    static isTypeSupported(type: string) { return type === "audio/mp4"; }
    mimeType = "audio/mp4";
    state = "inactive";
    ondataavailable?: (event: { data: Blob }) => void;
    onstop?: () => void;
    start() { this.state = "recording"; }
    stop() { this.state = "inactive"; this.ondataavailable?.({ data: new Blob(["audio"]) }); this.onstop?.(); }
    constructor(_stream: unknown, options?: { mimeType?: string }) { if (options?.mimeType) types.push(options.mimeType); }
  }
  Object.defineProperty(globalThis, "MediaRecorder", { configurable: true, value: Recorder });
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [], getAudioTracks: () => [] }) } } });
  try {
    const recorder = new LocalRecorder();
    await recorder.resume();
    await recorder.finish();
    assert.deepEqual(types, ["audio/mp4"]);
  } finally {
    if (originalNavigator) Object.defineProperty(globalThis, "navigator", originalNavigator);
    if (originalRecorder) Object.defineProperty(globalThis, "MediaRecorder", originalRecorder);
    else Reflect.deleteProperty(globalThis, "MediaRecorder");
  }
});

test("capture releases microphone on pause, resumes in a new part, and discards", async () => {
  let stopped = 0;
  let requested = 0;
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const previousRecorder = Object.getOwnPropertyDescriptor(globalThis, "MediaRecorder");
  class Recorder {
    static isTypeSupported() { return true; }
    mimeType = "audio/webm";
    state = "inactive";
    ondataavailable?: (e: { data: Blob }) => void;
    onstop?: () => void;
    start() { this.state = "recording"; }
    stop() {
      this.state = "inactive";
      setTimeout(() => {
        this.ondataavailable?.({ data: new Blob(["synthetic audio"]) });
        this.onstop?.();
      }, 1);
    }
  }
  Object.defineProperty(globalThis, "MediaRecorder", { configurable: true, value: Recorder });
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { mediaDevices: {
    getUserMedia: async () => {
      requested++;
      const track = { onended: null, stop: () => stopped++ };
      return { getTracks: () => [track], getAudioTracks: () => [track] };
    },
  } } });
  try {
    const capture = new LocalRecorder();
    await capture.resume();
    await capture.pause();
    assert.equal(stopped, 1);
    await capture.resume();
    const interruption = capture.pause();
    const parts = await capture.finish();
    assert.equal(parts.length, 2);
    await interruption;
    assert.equal(requested, 2);
    assert.equal(stopped, 2);
    assert.equal(parts.length, 2);
    assert.equal(await parts[0].text(), "synthetic audio");
    await capture.discard();
    assert.equal((await capture.finish()).length, 0);
  } finally {
    if (previousNavigator) Object.defineProperty(globalThis, "navigator", previousNavigator);
    if (previousRecorder) Object.defineProperty(globalThis, "MediaRecorder", previousRecorder);
    else Reflect.deleteProperty(globalThis, "MediaRecorder");
  }
});
