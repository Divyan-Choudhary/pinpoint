"""Complete the Expo export for static hosts, optionally creating an upload archive."""
import argparse
from pathlib import Path
import os
import tempfile
import zipfile

parser = argparse.ArgumentParser()
parser.add_argument("--zip", type=Path, dest="archive")
args = parser.parse_args()
project = Path(__file__).resolve().parents[1]
dist = project / "dist"
app = project / "src/app"
shell = (dist / "index.html").read_bytes()
# Directory indexes let a plain file server handle direct links and refreshes.
for screen in app.rglob("*.tsx"):
    if screen.stem.startswith("_"):
        continue
    parts = [part for part in screen.relative_to(app).with_suffix("").parts
             if not part.startswith("(")]
    if parts[-1] == "index":
        parts.pop()
    if parts:
        directory = dist.joinpath(*parts)
        directory.mkdir(parents=True, exist_ok=True)
        (directory / "index.html").write_bytes(shell)

if args.archive:
    archive = args.archive.resolve()
    if archive.is_relative_to(dist):
        parser.error("Place the archive outside dist.")
    archive.parent.mkdir(parents=True, exist_ok=True)
    files = {p.relative_to(dist).as_posix(): p for p in dist.rglob("*") if p.is_file()}
    for required in [".htaccess", "meeting/index.html", "device-ai/worker.js",
                     "device-ai/v1/ort-wasm.wasm", "device-ai/v1/transformers.min.js"]:
        if required not in files:
            raise ValueError(f"Incomplete static build: missing {required}")
    with tempfile.NamedTemporaryFile(dir=archive.parent, delete=False) as tmp:
        staging = Path(tmp.name)
    try:
        with zipfile.ZipFile(staging, "w", zipfile.ZIP_DEFLATED) as output:
            for name, source in sorted(files.items()):
                output.write(source, name)
        with zipfile.ZipFile(staging) as output:
            if set(output.namelist()) != set(files) or output.testzip():
                raise ValueError("Archive verification failed")
        staging.chmod(0o644)
        os.replace(staging, archive)
        print(f"Verified {len(files)} files in {archive}")
    finally:
        staging.unlink(missing_ok=True)
