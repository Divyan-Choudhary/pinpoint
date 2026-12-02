// Loaded as a module worker only after the visitor requests on-device inference.
import { modelCache } from "./model-cache.js";
import { env, pipeline } from "./v1/transformers.min.js";

const assets = new URL("./v1/", self.location.href).href;
env.allowRemoteModels = false;
env.localModelPath = assets;
env.useBrowserCache = false;
env.useCustomCache = true;
env.customCache = modelCache(assets);
env.backends.onnx.wasm.wasmPaths = assets;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;

let model;
let activePack;

self.onmessage = async ({ data }) => {
  try {
    if (!model || activePack !== data.pack) {
      self.postMessage({progress: "Loading model files on this device…"});
      const speech = data.pack === "speech";
      model = await pipeline(
        speech ? "automatic-speech-recognition" : "text2text-generation",
        speech ? "whisper-base" : "flan-t5-small",
        { quantized: true },
      );
      activePack = data.pack;
    }
    if (data.op === "prepare") {
      self.postMessage({ result: "ready" });
    } else if (data.pack === "speech") {
      const result = await model(data.pcm, {
        task: data.translate ? "translate" : "transcribe",
        language: data.language || null,
        chunk_length_s: 25,
        stride_length_s: 4,
        do_sample: false,
      });
      self.postMessage({ result: result.text.trim() });
    } else {
      const [result] = await model(data.prompt, {
        max_new_tokens: 80,
        do_sample: false,
        num_beams: 1,
      });
      self.postMessage({ result: result.generated_text.trim() });
    }
  } catch (error) {
    self.postMessage({
      error:
        error instanceof Error ? error.message : "Device inference failed.",
    });
  }
};
