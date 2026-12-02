import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadLibrary, saveLibrary, saveAudio, loadAudio } from "../src/services/local-vault.ts";

test("library and audio survive reads; edits are ordered and payloads are encrypted", async () => {
  assert.equal(await loadLibrary(), undefined);
  const first = { meetings: [{ id: "test", title: "private title", notes: ["private note"] }] };
  await saveLibrary(first);
  await saveAudio("test", [new Blob(["synthetic sound"], { type: "audio/webm" })]);
  assert.deepEqual(await loadLibrary(), first);
  const parts = await loadAudio("test");
  assert.equal(parts[0].type, "audio/webm");
  assert.equal(await parts[0].text(), "synthetic sound");
  await Promise.all([saveLibrary({ revision: 1 }), saveLibrary({ revision: 2 })]);
  assert.deepEqual(await loadLibrary(), { revision: 2 });
  await assert.rejects(loadAudio("missing"), /not found/);
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("pinpoint-local-v1", 1);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const values = await new Promise<unknown[]>((resolve, reject) => {
    const request = db.transaction("vault").objectStore("vault").getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  assert.ok(values.some(value => value instanceof CryptoKey && !value.extractable));
  assert.ok(!JSON.stringify(values).includes("synthetic sound"));
  assert.ok(!JSON.stringify(values).includes("private title"));
  db.close();
});

test("two independent tabs keep separate edits and reject conflicting edits atomically", async () => {
  const openTab = (name: string) => import("../src/services/local-vault.ts?" + name);
  const a = await openTab("tab-a"), b = await openTab("tab-b");
  const empty = { meetings: [], tasks: [], events: [], conversation: [] };
  await a.loadLibrary();
  await a.saveLibrary(empty);
  await Promise.all([a.loadLibrary(), b.loadLibrary()]);
  const first = { ...empty, tasks: [{ id: "a", title: "First" }] };
  const second = { ...empty, tasks: [{ id: "b", title: "Second" }] };
  await Promise.all([a.saveLibrary(first), b.saveLibrary(second)]);
  const both = await a.loadLibrary();
  assert.deepEqual(both.tasks.map((t: {id: string}) => t.id).sort(), ["a", "b"]);
  await b.loadLibrary();
  const change = (title: string) => ({ ...both, tasks: both.tasks.map((t: {id: string}) => t.id === "a" ? {...t,title} : t) });
  await a.saveLibrary(change("Saved by A"));
  await assert.rejects(b.saveLibrary(change("Conflicting B"), { id: "conflict", parts: [new Blob(["audio"])] }), /same item/);
  await assert.rejects(b.loadAudio("conflict"), /not found/);
  assert.deepEqual(await b.loadLibrary(),change("Saved by A"));
});
