import { mergeLibrary } from "../utils/merge-library.ts";
import { serverMode } from "./server-api.ts";
import { loadServerLibrary, saveServerLibrary, loadServerAudio } from "./server-vault.ts";
// Encryption protects stored payloads, not an unlocked browser profile or same-origin scripts.
type Sealed = { iv: Uint8Array<ArrayBuffer>; data: ArrayBuffer };
let connection: Promise<IDBDatabase> | undefined;
function database() {
  if (!connection) connection = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined" || !globalThis.crypto?.subtle) {
      reject(new Error("Local storage needs a supported browser on localhost or HTTPS.")); return;
    }
    const request = indexedDB.open("pinpoint-local-v1", 1);
    request.onupgradeneeded = () => { request.result.createObjectStore("vault"); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return connection;
}
async function read<T>(id: string): Promise<T | undefined> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const request = db.transaction("vault").objectStore("vault").get(id);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function write(id: string, value: unknown) {
  const db = await database();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("vault", "readwrite");
    tx.objectStore("vault").put(value, id);
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error("Storage failed"));
  });
}
let keyPromise: Promise<CryptoKey> | undefined;
function key() {
  return keyPromise ??= (async () => {
    const existing = await read<CryptoKey>("key");
    if (existing) return existing;
    const created = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    // A second tab can finish key generation while the first tab is still opening.
    const db = await database();
    return new Promise<CryptoKey>((resolve, reject) => {
      const tx = db.transaction("vault", "readwrite");
      const store = tx.objectStore("vault");
      const request = store.get("key");
      let winner = created;
      request.onsuccess = () => {
        if (request.result) winner = request.result;
        else store.add(created, "key");
      };
      tx.oncomplete = () => resolve(winner);
      tx.onabort = () => reject(tx.error);
    });
  })();
}
export async function seal(data: ArrayBuffer, encryptionKey: CryptoKey): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv, data: await crypto.subtle.encrypt({ name: "AES-GCM", iv }, encryptionKey, data) };
}
export async function unseal(value: Sealed, encryptionKey: CryptoKey) {
  return crypto.subtle.decrypt({ name: "AES-GCM", iv: value.iv }, encryptionKey, value.data);
}
type SavedLibrary = Sealed & { revision?: string };
type AudioPart = { type: string; payload: Sealed };
type PendingAudio = { id: string; parts: Blob[] };
let localSnapshot = "{}";
let seenRevision: string | undefined;
let diskHasOtherEdits = false;

async function decode(saved: SavedLibrary | undefined, encryptionKey: CryptoKey) {
  return saved ? new TextDecoder().decode(await unseal(saved, encryptionKey)) : "{}";
}

export async function loadLibrary<T>(): Promise<T | undefined> {
  if (serverMode) return loadServerLibrary<T>();
  const saved = await read<SavedLibrary>("library");
  localSnapshot = await decode(saved, await key());
  seenRevision = saved?.revision;
  diskHasOtherEdits = false;
  return saved ? JSON.parse(localSnapshot) : undefined;
}

async function encryptParts(parts: Blob[], encryptionKey: CryptoKey) {
  const sealed: AudioPart[] = [];
  for (const part of parts) {
    sealed.push({ type: part.type, payload: await seal(await part.arrayBuffer(), encryptionKey) });
  }
  return sealed;
}

async function commit(expected: string | undefined, library: SavedLibrary, audio?: { id: string; parts: AudioPart[] }) {
  const db = await database();
  return new Promise<boolean>((resolve, reject) => {
    const tx = db.transaction("vault", "readwrite");
    const store = tx.objectStore("vault");
    const current = store.get("library-revision");
    let written = false;
    current.onsuccess = () => {
      if (current.result !== expected) return;
      store.put(library, "library");
      store.put(library.revision, "library-revision");
      if (audio) store.put(audio.parts, "audio:" + audio.id);
      written = true;
    };
    tx.oncomplete = () => resolve(written);
    tx.onabort = () => reject(tx.error);
  });
}

let queue = Promise.resolve();
export function saveLibrary(value: unknown, audio?: PendingAudio) {
  if (serverMode) return saveServerLibrary(value, audio);
  const snapshot = JSON.stringify(value);
  const next = queue.catch(() => {}).then(async () => {
    if (snapshot === localSnapshot && !audio) return;
    const encryptionKey = await key();
    const sealedAudio = audio && { id: audio.id, parts: await encryptParts(audio.parts, encryptionKey) };
    let expected = seenRevision;
    let merge = diskHasOtherEdits;
    for (let attempt = 0; attempt < 12; attempt++) {
      let output = snapshot;
      if (merge) {
        const saved = await read<SavedLibrary>("library");
        expected = saved?.revision;
        output = JSON.stringify(mergeLibrary(JSON.parse(localSnapshot), JSON.parse(snapshot), JSON.parse(await decode(saved, encryptionKey))));
      }
      const revision = crypto.randomUUID();
      const encrypted = await seal(new TextEncoder().encode(output).buffer, encryptionKey);
      if (await commit(expected, { ...encrypted, revision }, sealedAudio)) {
        localSnapshot = snapshot;
        seenRevision = revision;
        diskHasOtherEdits = output !== snapshot;
        return;
      }
      merge = true;
    }
    throw new Error("The library is busy in another tab. Try saving again.");
  });
  queue = next;
  return next;
}
export async function saveAudio(id: string, parts: Blob[]) {
  await write("audio:" + id, await encryptParts(parts, await key()));
}
export async function loadAudio(id: string) {
  if (serverMode) return loadServerAudio(id);
  const saved = await read<{ type: string; payload: Sealed }[]>(`audio:${id}`);
  if (!saved) throw new Error("Audio was not found in this browser.");
  const encryptionKey = await key();
  return Promise.all(saved.map(async part => new Blob([await unseal(part.payload, encryptionKey)], { type: part.type })));
}
