import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
const root = resolve("out");
try { await stat(resolve(root, "index.html")); }
catch { throw new Error("Build the app first with npm run build."); }
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/manifest+json", ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png", ".ico": "image/x-icon" };
const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "127.0.0.1";
createServer(async (request, response) => {
  if (!["GET", "HEAD"].includes(request.method)) { response.writeHead(405, { Allow: "GET, HEAD" }).end(); return; }
  try {
    const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    let file = resolve(root, `.${pathname}`);
    if (file !== root && !file.startsWith(root + sep)) { response.writeHead(403).end(); return; }
    if (pathname.endsWith("/")) file = resolve(file, "index.html");
    try { if (!(await stat(file)).isFile()) throw new Error("not a file"); }
    catch { try { file += ".html"; await stat(file); } catch { const page = await readFile(resolve(root, "404.html")); response.writeHead(404, { "Content-Type": "text/html; charset=utf-8" }).end(request.method === "HEAD" ? undefined : page); return; } }
    const body = await readFile(file);
    response.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-cache" });
    response.end(request.method === "HEAD" ? undefined : body);
  } catch { response.writeHead(400).end("Bad request"); }
}).listen(port, host, () => console.log(`Pocket Plan is running at http://${host}:${port}`));
