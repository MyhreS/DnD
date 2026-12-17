import { createHash } from "node:crypto";
import type { DocumentReference } from "firebase-admin/firestore";
import { db, type Settings } from "./auth";
import { tokenHash, privatePath } from "./policy";

type Resource = { sha256: string; type: string; bytes: number; chunks: number; sourceRelease?: string };
export type Manifest = Record<string, Resource>;
const MIME = new Set(["text/html", "text/css", "text/javascript", "application/javascript", "application/json", "application/pdf", "image/png", "image/jpeg", "image/webp", "image/svg+xml", "image/x-icon", "font/woff2"]);
const digest = /^[a-f0-9]{64}$/;

export function parseManifest(text: unknown, release: string): Manifest {
  if (typeof text !== "string" || text.length > 512 * 1024 || tokenHash(text) !== release) throw new Error("Unavailable");
  const manifest = JSON.parse(text);
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) throw new Error("Unavailable");
  return manifest;
}

export function entryAt(manifest: Manifest, path: string) {
  const entry = Object.hasOwn(manifest, path) ? manifest[path] : null;
  if (!entry || !MIME.has(entry.type) || !Number.isInteger(entry.bytes) || entry.bytes <= 0 || entry.bytes > 24 * 1024 * 1024
    || typeof entry.sha256 !== "string" || !digest.test(entry.sha256) || !Number.isInteger(entry.chunks)
    || entry.chunks < 1 || entry.chunks > 40 || privatePath("/app/" + path) !== path
    || (entry.sourceRelease !== undefined && (typeof entry.sourceRelease !== "string" || !digest.test(entry.sourceRelease)))) {
    throw new Error("Unavailable");
  }
  return entry;
}

export function releaseRoot(release: string) {
  if (!digest.test(release)) throw new Error("Unavailable");
  return db().collection("privateWorkspaceReleases").doc(release);
}

export function fileChunks(root: DocumentReference, path: string, entry: Resource) {
  const directory = root.collection("files").doc(tokenHash(path)).collection("chunks");
  return Array.from({ length: entry.chunks }, (_, i) => directory.doc(String(i).padStart(3, "0")));
}

/** Always verify the complete bytes, including files reused from another release. */
export async function verifiedPayload(root: DocumentReference, path: string, entry: Resource) {
  const snapshots = await db().getAll(...fileChunks(root, path, entry));
  const blocks = snapshots.map(s => s.get("bytes"));
  if (!blocks.every(Buffer.isBuffer)) throw new Error("Unavailable");
  const hash = createHash("sha256");
  let length = 0;
  for (const block of blocks) { length += block.length; hash.update(block); }
  if (length !== entry.bytes || hash.digest("hex") !== entry.sha256) throw new Error("Unavailable");
  return blocks as Buffer[];
}

export async function resource(config: Settings, rawPath: string) {
  const path = privatePath(rawPath);
  if (!path) throw new Error("Unavailable");
  const root = releaseRoot(config.release);
  const manifest = parseManifest((await root.get()).get("manifest"), config.release);
  const entry = entryAt(manifest, path);
  // Only the pinned manifest can choose a prior release.
  const source = entry.sourceRelease ? releaseRoot(entry.sourceRelease) : root;
  const body = Buffer.concat(await verifiedPayload(source, path, entry));
  return { type: entry.type, body: entry.type === "text/html" ? Buffer.from(body.toString().replace("</head>", '<script src="/runtime.js"></script></head>')) : body };
}
