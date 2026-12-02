"""Stage pinned browser models and runtime for an ordinary static web export."""
import hashlib
from pathlib import Path
import subprocess
import json
import tarfile
import tempfile
from concurrent.futures import ThreadPoolExecutor

ROOT = Path(__file__).resolve().parents[1] / "public/device-ai/v1"
ROOT.mkdir(exist_ok=True, parents=True)

def fetch(url, target, digest=None):
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists() and digest and hashlib.sha256(target.read_bytes()).hexdigest() == digest:
        return
    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as tmp:
        staging = Path(tmp.name)
    try:
        subprocess.run(["curl", "--fail", "--silent", "--show-error", "--location", "--retry", "3",
                        "--connect-timeout", "20", "--max-time", "300", url, "-o", str(staging)], check=True)
        if digest and hashlib.sha256(staging.read_bytes()).hexdigest() != digest:
            raise RuntimeError(f"Wrong SHA-256 for {target.name}")
        staging.chmod(0o644)
        if target.suffix == ".json":
            json.loads(staging.read_text())
        staging.replace(target)
    finally:
        staging.unlink(missing_ok=True)

models = [
    ("whisper-base", "64da57285918e20ea79ea5c88eed7197933abaa8", "3e345e977b55620a37c0c2b2af0644e019afdfad562dcf71eb929bb7274285f9", "a6beb6baabb66f00b6a686d828c95ffca6146d51900cbad0266cad38f64cf861"),
    ("flan-t5-small", "311454e83bc784267fd7eef5940ee854144abbec", "968ce399b8dcdfd4c36833db51e9f78f327f7272ee9e2777fc2b3c8693208e90", "73e2e942503221d7844715a8d824f68d8a2e878483f1c923849c177f0c441df1"),
]
jobs = []
for name, revision, encoder, decoder in models:
    files = {f: None for f in ["config.json", "tokenizer.json", "tokenizer_config.json", "generation_config.json", "README.md"]}
    if name == "whisper-base":
        files["preprocessor_config.json"] = None
    files.update({"onnx/encoder_model_quantized.onnx": encoder, "onnx/decoder_model_merged_quantized.onnx": decoder})
    for filename, digest in files.items():
        target = ROOT / name / filename
        if not digest and target.is_file() and target.stat().st_size:
            continue
        jobs.append((f"https://huggingface.co/Xenova/{name}/resolve/{revision}/{filename}", target, digest))

with ThreadPoolExecutor(max_workers=4) as pool:
    list(pool.map(lambda args: fetch(*args), jobs))

runtime_files = ["dist/transformers.min.js", "dist/ort-wasm-simd.wasm", "dist/ort-wasm.wasm", "LICENSE"]
if not all((ROOT / Path(f).name).exists() for f in runtime_files):
    with tempfile.TemporaryDirectory() as temp:
        archive = Path(temp) / "runtime.tgz"
        fetch("https://registry.npmjs.org/@xenova/transformers/-/transformers-2.17.2.tgz", archive,
              "3961b6bfe33867548e63955e610101c437179d6eac2aaea4ed81b5e6dc4443e5")
        with tarfile.open(archive) as package:
            for member in runtime_files:
                (ROOT / Path(member).name).write_bytes(package.extractfile("package/" + member).read())
print("Static browser models ready.")
