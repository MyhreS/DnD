import type { Response } from "express";
import type { Request } from "firebase-functions/v2/https";
import { db, type Settings } from "./auth";
import { book, campaign, checkOwner, edition, policy, requireOwner, type Owner } from "./campaign";
import { campaignState, copyStep } from "./copy";
import { companionPage, companionScript } from "./companionPage";
import { campaignBackdrop } from "./entry";
import { entryAt, parseManifest, verifiedPayload } from "./files";
import { privatePath } from "./policy";
import { bookAttempt } from "./limits";
import { prepareLibrary } from "./prepare";
import { runtime } from "./runtime";
import { imagePaths, validReference } from "./state";

const unavailable = () => new Error("Unavailable");

// Preserve the original app and its independent write target. Relative imports
// resolve under the new base. Absolute app paths in trusted source files and
// image references in the saved state stay in the copied edition too.
const scopeCode = (source: string) => source
  .replaceAll("/app/", "/book/")
  .replaceAll("/api/state", "/api/book/state")
  .replaceAll("/api/session", "/api/book/session")
  .replaceAll("/runtime.js", "/api/book/runtime");

async function reference(req: Request, res: Response, owner: Owner) {
  const record = campaignState();
  if (req.method === "GET") {
    const data = (await record.get()).data();
    if (!data || !Number.isSafeInteger(data.revision) || (data.state !== null && !validReference(data.state))) throw unavailable();
    res.json({ revision: data.revision, state: imagePaths(data.state, "app", "book") });
    return;
  }
  if (req.method !== "PUT" || !req.is("application/json") || req.get("X-Workspace-Action") !== "save" ||
    req.rawBody.length > 1024 * 1024 || JSON.stringify(req.body).length > 256 * 1024) throw unavailable();
  const expected = req.get("If-Match");
  const state = imagePaths(req.body, "book", "app");
  if (!validReference(state) || !expected || !/^\d+$/.test(expected) || !Number.isSafeInteger(Number(expected) + 1)) throw unavailable();
  const saved = await db().runTransaction(async tx => {
    await checkOwner(tx, owner);
    const [current, binding, setup] = await Promise.all([tx.get(record), tx.get(book()), tx.get(policy())]);
    if (binding.get("ready") !== true || binding.get("uid") !== owner.token.uid || setup.get("enabled") !== true) throw unavailable();
    if (current.get("revision") !== Number(expected)) return false;
    tx.update(record, { state, revision: Number(expected) + 1 });
    return true;
  });
  if (!saved) res.status(409).type("text/plain").send("Reload before saving.");
  else res.json({ revision: Number(expected) + 1 });
}

async function serveFile(req: Request, res: Response, identity: Owner, worldId: string) {
  const path = privatePath("/app/" + req.path.slice("/book/".length));
  if (!path) throw unavailable();
  const binding = await book().get();
  const release = binding.get("release");
  if (binding.get("uid") !== identity.token.uid || binding.get("ready") !== true || binding.get("worldId") !== worldId ||
    typeof release !== "string" || !/^[a-f0-9]{64}$/.test(release)) throw unavailable();
  const target = edition(identity.token.uid, worldId, release);
  const manifest = parseManifest((await target.get()).get("manifest"), release);
  const entry = entryAt(manifest, path);
  const bytes = Buffer.concat(await verifiedPayload(target, path, entry));
  let body = bytes;
  if (entry.type.startsWith("text/") || ["application/json", "application/javascript", "image/svg+xml"].includes(entry.type)) {
    let text = scopeCode(bytes.toString());
    if (entry.type === "text/html") {
      if (!/<\/head\s*>/i.test(text)) throw unavailable();
      text = text.replace(/<\/head\s*>/i, '<script src="/api/book/runtime"></script></head>');
    }
    body = Buffer.from(text);
  }
  res.type(entry.type).send(req.method === "HEAD" ? "" : body);
}

export async function companion(req: Request, res: Response, config: Settings, identity: Owner) {
  requireOwner(identity);
  // Limit the copied tools' network requests to their own resources, state
  // and the shared lock. Even a dynamically composed old save URL is blocked.
  res.set("Content-Security-Policy", [
    "default-src " + config.origin + "/book/",
    "script-src " + config.origin + "/book/ " + config.origin + "/api/book/",
    "style-src " + config.origin + "/book/ 'unsafe-inline'",
    "img-src " + config.origin + "/book/ " + config.origin + "/api/book/art data: blob:",
    "connect-src " + config.origin + "/book/ " + config.origin + "/api/book/ " + config.origin + "/api/lock",
    "frame-ancestors 'none'", "base-uri 'none'", "form-action 'none'",
  ].join("; "));
  if (req.method === "POST" || req.method === "PUT") await bookAttempt(config, identity.token.uid, req);
  if (req.path === "/api/book/prepare" && req.method === "POST") {
    if (req.get("X-Workspace-Action") !== "prepare" || !req.is("application/json") ||
      req.rawBody.length !== 2 || req.rawBody.toString() !== "{}") throw unavailable();
    res.json(await copyStep(identity, config, req.get("Cookie")));
    return;
  }
  const target = await campaign(identity);
  if (req.method === "GET") {
    if (req.path === "/continue") { res.type("html").send(companionPage(target.title, target.ready)); return; }
    if (req.path === "/api/book/art") { res.type("image/webp").send(await campaignBackdrop()); return; }
    if (req.path === "/api/book/runtime") { res.type("application/javascript").send(scopeCode(runtime)); return; }
    if (req.path === "/api/book/page") { res.type("application/javascript").send(prepareLibrary + companionScript); return; }
    if (req.path === "/api/book/session") { res.json({ ok: true }); return; }
  }
  if (!target.ready) throw unavailable();
  if (req.path === "/api/book/state") return reference(req, res, identity);
  if (req.path.startsWith("/book/") && ["GET", "HEAD"].includes(req.method)) return serveFile(req, res, identity, target.id);
  throw unavailable();
}
