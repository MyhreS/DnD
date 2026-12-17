/**
 * Serve an exported GM workspace release locally, so it can be opened and
 * screenshotted without the protected login. It never touches Firestore:
 * state comes from the export's reference.json and saves stay in memory.
 *
 * Usage:
 *   bun scripts/view-private-workspace.ts --dir=<export dir> [--release=<id>] [--port=4317]
 *   then open http://localhost:4317/app/  (player display: /app/view/)
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const arg = (name: string) => process.argv.slice(2).find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const dir = arg("dir");
if (!dir) throw new Error("Pass --dir=<export dir> (made by export:private-workspace).");
const root = resolve(dir);
const release = arg("release") ?? JSON.parse(readFileSync(join(root, "settings.json"), "utf8")).release;
const files = join(root, "releases", release, "files");
if (!existsSync(files)) throw new Error(`No release ${release} in ${root}`);
const port = Number(arg("port") ?? 4317);

const saved = JSON.parse(readFileSync(join(root, "reference.json"), "utf8")) ?? {};
let state = { revision: saved.revision ?? 0, state: saved.state ?? null };

// Stands in for the protected runtime: same API, no session or lock.
const runtime = `window.protectedWorkspace={lock:async()=>{},state:{
  read:async()=>(await fetch('/api/state')).json(),
  write:async(data,revision)=>{const r=await fetch('/api/state',{method:'PUT',headers:{'Content-Type':'application/json','If-Match':String(revision)},body:JSON.stringify(data)});if(!r.ok)throw Error(r.status===409?'Reload before saving again.':'Could not save.');return r.json();}}};`;

Bun.serve({
  port,
  async fetch(req) {
    const { pathname } = new URL(req.url);
    if (pathname === "/") return Response.redirect("/app/", 302);
    if (pathname === "/runtime.js") return new Response(runtime, { headers: { "Content-Type": "application/javascript" } });
    if (pathname === "/api/state" && req.method === "GET") return Response.json(state);
    if (pathname === "/api/state" && req.method === "PUT") {
      if (req.headers.get("If-Match") !== String(state.revision)) return new Response("Conflict", { status: 409 });
      state = { revision: state.revision + 1, state: await req.json() };
      return Response.json({ revision: state.revision });
    }
    if (!pathname.startsWith("/app/")) return new Response("Not found", { status: 404 });
    let path = pathname.slice(5);
    if (!path || path.endsWith("/")) path += "index.html";
    if (path.split("/").some((p) => !p || p.startsWith("."))) return new Response("Not found", { status: 404 });
    const file = Bun.file(join(files, path));
    if (!(await file.exists())) return new Response("Not found", { status: 404 });
    if (path.endsWith(".html")) {
      const html = (await file.text()).replace("</head>", '<script src="/runtime.js"></script></head>');
      return new Response(html, { headers: { "Content-Type": "text/html" } });
    }
    return new Response(file);
  },
});
console.log(`GM workspace ${release.slice(0, 12)} on http://localhost:${port}/app/ (saves stay in memory)`);
