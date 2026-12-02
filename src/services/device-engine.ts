import { supportsLocalAI } from "../utils/deployment.ts";
import { serverMode } from "./server-api.ts";
export type Pack = "speech" | "assistant";

export function usesDeviceAI() {
  if (serverMode) return false;
  return (
    typeof window !== "undefined" &&
    !!window.location &&
    !(
      supportsLocalAI(window.location.hostname) &&
      window.location.port === "8081" &&
      window.location.protocol === "http:"
    )
  );
}

const key = (pack: Pack) => "pinpoint-device-v1-" + pack;
const temporaryGrants = new Set<Pack>();
export function packEnabled(pack: Pack) {
  try {
    return (
      temporaryGrants.has(pack) ||
      window.localStorage.getItem(key(pack)) === "yes"
    );
  } catch {
    return temporaryGrants.has(pack);
  }
}

let worker: Worker | undefined;
let loaded: Pack | undefined;
let activeJob: Promise<void> | undefined;
function waitForJob(job: Promise<void>, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const cancel = () => reject(new Error("Cancelled."));
    if (signal?.aborted) return cancel();
    signal?.addEventListener("abort", cancel, { once: true });
    void job.then(() => {
      signal?.removeEventListener("abort", cancel);
      resolve();
    });
  });
}
let idle: ReturnType<typeof setTimeout> | undefined;
function release() {
  clearTimeout(idle);
  worker?.terminate();
  worker = undefined;
  loaded = undefined;
}

type Job = {
  op: "prepare" | "infer";
  prompt?: string;
  pcm?: Float32Array;
  language?: string;
  translate?: boolean;
};
export async function deviceJob(
  pack: Pack,
  job: Job,
  signal?: AbortSignal,
  onProgress?: (value: string) => void,
): Promise<string> {
  if (!window.isSecureContext)
    throw new Error("Open Pinpoint at its HTTPS address. A phone cannot use your laptop's localhost address.");
  if (!globalThis.Worker || !globalThis.WebAssembly)
    throw new Error("This browser cannot run the on-device AI. Use the latest Safari or Chrome.");
  if (signal?.aborted) throw new Error("Cancelled.");
  while (activeJob) {
    onProgress?.("Waiting for the current on-device job…");
    await waitForJob(activeJob, signal);
    if (signal?.aborted) throw new Error("Cancelled.");
  }
  if (job.op !== "prepare" && !packEnabled(pack))
    throw new Error("Enable the " + pack + " download on this device first.");
  clearTimeout(idle);
  if (loaded !== pack) release();
  const engine = (worker ??= new Worker("/device-ai/worker.js", {
    type: "module",
  }));
  loaded = pack;
  let unlock!: () => void;
  activeJob = new Promise<void>((resolve) => {
    unlock = resolve;
  });
  try {
    return await new Promise<string>((resolve, reject) => {
      const fail = (message: string) => {
        release();
        reject(new Error(message));
      };
      const cancel = () => fail("Cancelled.");
      const timeout = setTimeout(() => {
        finish();
        fail("Processing took too long. Try a shorter recording or question.");
      }, 600000);
      const finish = () => {
        clearTimeout(timeout);
        signal?.removeEventListener("abort", abort);
      };
      const abort = () => {
        finish();
        cancel();
      };
      engine.onerror = () => {
        finish();
        fail(
          "The browser could not start the AI worker. Check your connection and available memory.",
        );
      };
      engine.onmessage = ({ data }) => {
        if (data.progress) {
          onProgress?.(data.progress);
          return;
        }
        finish();
        if (data.error) {
          const detail = /memory|allocation|out of/i.test(data.error)
            ? "This phone ran out of memory while loading the model. Close other tabs and try again."
            : "On-device AI could not finish. " + data.error;
          fail(detail);
        }
        else resolve(data.result);
      };
      signal?.addEventListener("abort", abort, { once: true });
      try {
        engine.postMessage(
          { pack, ...job },
          job.pcm ? [job.pcm.buffer as ArrayBuffer] : [],
        );
      } catch {
        finish();
        fail("Could not send this recording to the device worker.");
      }
    });
  } finally {
    activeJob = undefined;
    unlock();
    if (worker) idle = setTimeout(release, 45000);
  }
}

export async function enablePack(
  pack: Pack,
  signal: AbortSignal,
  update: (value: string) => void,
) {
  await deviceJob(pack, { op: "prepare" }, signal, update);
  temporaryGrants.add(pack);
  try {
    window.localStorage.setItem(key(pack), "yes");
  } catch {
    /* This tab can still use the model. */
  }
  window.dispatchEvent(new Event("pinpoint-device-pack"));
}
