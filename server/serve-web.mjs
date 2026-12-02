import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { basename, extname, join, normalize, resolve, sep } from "node:path";

const root = resolve("dist");
const port = Number(process.env.PINPOINT_PORT || 8081);
const types = { ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8", ".ico": "image/x-icon", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ttf": "font/ttf", ".wasm": "application/wasm", ".xml": "application/xml; charset=utf-8" };

if (!existsSync(root)) throw new Error("No web export found. Run npm run export first.");
const index = join(root, "index.html");
const server = createServer((req, res) => {
  const pathname = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`).pathname;
  const candidate = resolve(root, "." + normalize(decodeURIComponent(pathname)));
  const insideRoot = candidate === root || candidate.startsWith(root + sep);
  if (pathname.startsWith("/device-ai/") && !(insideRoot && existsSync(candidate) && statSync(candidate).isFile())) {
    res.writeHead(404); res.end(); return;
  }
  const file = insideRoot && existsSync(candidate) && statSync(candidate).isFile() ? candidate : index;
  res.writeHead(200, {
    "Content-Length": statSync(file).size,
    "Content-Type": types[extname(file)] || "application/octet-stream",
    "Cache-Control": ["index.html", "worker.js", "model-cache.js"].includes(basename(file)) ? "no-cache" : "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  });
  createReadStream(file).pipe(res);
});
server.listen(port, "127.0.0.1", () => console.log(`Pinpoint production preview: http://127.0.0.1:${port}`));
