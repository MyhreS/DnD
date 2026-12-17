/**
 * Read-only export of the protected GM workspace so an agent can read it.
 *
 * Rebuilds every release in `privateWorkspaceReleases` (all of them, not only
 * the active one) from its Firestore chunks, checks each file against the
 * manifest's SHA-256, and writes:
 *
 *   <out>/INDEX.md                       overview for agents: releases, active one, diffs
 *   <out>/settings.json                  active release + label (networkSalt omitted)
 *   <out>/reference.json                 live GM edits (privateWorkspaceData/reference)
 *   <out>/grants.json                    role/enabled per grant (no session secrets)
 *   <out>/blobs/<sha256>                 each unique file once
 *   <out>/releases/<release>/manifest.json
 *   <out>/releases/<release>/files/<path> hard links into blobs/
 *   <out>/active -> releases/<active release>
 *
 * It only reads Firestore (get/getAll/listCollections). Passwords, sessions and
 * rate-limit records are never read. The output is private content: it must
 * stay outside this public repository, which the script enforces.
 *
 * Usage:
 *   bun run export:private-workspace -- [--out=<dir>]
 *   (default <dir>: ~/dnd-private-workspace-export/<timestamp>)
 */
import { createHash } from "node:crypto";
import { existsSync, linkSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";

type Entry = { sha256: string; type: string; bytes: number; chunks: number; sourceRelease?: string };
type Manifest = Record<string, Entry>;
type Release = { id: string; created: string; manifest: Manifest };

const repoRoot = resolve(import.meta.dir, "..");
const sha = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
const safePath = (path: string) => /^[a-zA-Z0-9_./-]+$/.test(path) && path.split("/").every((p) => p && !p.startsWith("."));

function outDir(): string {
  const arg = process.argv.slice(2).find((a) => a.startsWith("--out="));
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const out = resolve(arg ? arg.slice("--out=".length) : join(homedir(), "dnd-private-workspace-export", stamp));
  const rel = relative(repoRoot, out);
  if (!rel.startsWith("..") && !rel.startsWith(sep)) throw new Error(`Refusing to write private content inside the repository: ${out}`);
  if (existsSync(out)) throw new Error(`Output directory already exists: ${out}`);
  return out;
}

function diff(previous: Manifest, next: Manifest) {
  const added = Object.keys(next).filter((p) => !(p in previous));
  const removed = Object.keys(previous).filter((p) => !(p in next));
  const changed = Object.keys(next).filter((p) => p in previous && previous[p].sha256 !== next[p].sha256);
  return { added, removed, changed };
}

async function main(): Promise<void> {
  const out = outDir();
  const serviceAccount = process.env.AGENT_TEST_SA;
  if (!serviceAccount) throw new Error("Missing AGENT_TEST_SA. Run this through Doppler.");
  const credentials = JSON.parse(serviceAccount);
  const { cert, getApps, initializeApp } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  const app = getApps()[0] ?? initializeApp({ credential: cert(credentials), projectId: credentials.project_id });
  const db = getFirestore(app);

  const settings = (await db.doc("privateWorkspaceSettings/current").get()).data() ?? {};
  const reference = (await db.doc("privateWorkspaceData/reference").get()).data() ?? null;
  const grants = (await db.collection("privateWorkspaceGrants").get()).docs.map((d) => ({ role: d.get("role"), enabled: d.get("enabled"), email: d.get("email") }));

  const releases: Release[] = [];
  for (const doc of (await db.collection("privateWorkspaceReleases").get()).docs) {
    const raw = doc.get("manifest");
    if (typeof raw !== "string" || sha(raw) !== doc.id) throw new Error(`Release ${doc.id} manifest does not match its id`);
    releases.push({ id: doc.id, created: doc.createTime.toDate().toISOString(), manifest: JSON.parse(raw) as Manifest });
  }
  releases.sort((a, b) => a.created.localeCompare(b.created));

  mkdirSync(join(out, "blobs"), { recursive: true });
  const fetched = new Set<string>();
  let fileCount = 0;
  for (const release of releases) {
    const dir = join(out, "releases", release.id);
    mkdirSync(join(dir, "files"), { recursive: true });
    writeFileSync(join(dir, "manifest.json"), JSON.stringify(release.manifest, null, 2));
    for (const [path, entry] of Object.entries(release.manifest)) {
      if (!safePath(path)) throw new Error(`Unsafe path in release ${release.id}: ${path}`);
      const blob = join(out, "blobs", entry.sha256);
      if (!fetched.has(entry.sha256)) {
        const source = db.doc(`privateWorkspaceReleases/${entry.sourceRelease ?? release.id}`);
        const refs = Array.from({ length: entry.chunks }, (_, i) =>
          source.collection("files").doc(sha(path)).collection("chunks").doc(String(i).padStart(3, "0")));
        const blocks = (await db.getAll(...refs)).map((s) => s.get("bytes"));
        if (!blocks.every(Buffer.isBuffer)) throw new Error(`Missing chunks for ${path} in release ${release.id}`);
        const body = Buffer.concat(blocks);
        if (body.length !== entry.bytes || sha(body) !== entry.sha256) throw new Error(`Checksum mismatch for ${path} in release ${release.id}`);
        writeFileSync(blob, body);
        fetched.add(entry.sha256);
      }
      const target = join(dir, "files", path);
      mkdirSync(dirname(target), { recursive: true });
      linkSync(blob, target);
      fileCount++;
    }
    console.log(`${release.id.slice(0, 12)}  ${Object.keys(release.manifest).length} files`);
  }

  const active = typeof settings.release === "string" ? settings.release : null;
  if (active && releases.some((r) => r.id === active)) symlinkSync(join("releases", active), join(out, "active"));
  writeFileSync(join(out, "settings.json"), JSON.stringify({ enabled: settings.enabled, label: settings.label, origin: settings.origin, release: active }, null, 2));
  writeFileSync(join(out, "reference.json"), JSON.stringify(reference, null, 2));
  writeFileSync(join(out, "grants.json"), JSON.stringify(grants, null, 2));
  writeFileSync(join(out, "INDEX.md"), index(releases, active, reference, settings.label));
  console.log(`Exported ${releases.length} releases, ${fileCount} files (${fetched.size} unique) to ${out}`);
}

function index(releases: Release[], active: string | null, reference: Record<string, unknown> | null, label: unknown): string {
  const lines = [
    `# Protected GM workspace export`,
    ``,
    `Exported ${new Date().toISOString()} (read-only). Workspace label: ${String(label ?? "?")}.`,
    `Private content: keep it out of the public repository.`,
    ``,
    `- \`active/\` is the release GMs currently get (${active ?? "none"}).`,
    `- \`releases/<id>/files/\` holds every file of each release at its served path (\`/app/<path>\`).`,
    `- \`reference.json\` holds the GMs' live edits (revision ${String(reference?.revision ?? 0)}): NPC edits, creature art, custom items. These are made in the app and exist in no release.`,
    `- \`blobs/\` stores each file once; release files are hard links to it.`,
    ``,
    `## Releases (oldest first)`,
    ``,
    `| Release | Created | Files | MB | Added | Removed | Changed |`,
    `|---|---|---|---|---|---|---|`,
  ];
  let previous: Manifest = {};
  const details: string[] = [];
  for (const r of releases) {
    const d = diff(previous, r.manifest);
    const mb = Object.values(r.manifest).reduce((a, e) => a + e.bytes, 0) / 1e6;
    lines.push(`| ${r.id.slice(0, 12)}${r.id === active ? " **(active)**" : ""} | ${r.created} | ${Object.keys(r.manifest).length} | ${mb.toFixed(1)} | ${d.added.length} | ${d.removed.length} | ${d.changed.length} |`);
    details.push(`### ${r.id}`, ``, ...(["added", "removed", "changed"] as const).flatMap((k) => d[k].length ? [`**${k}:** ${d[k].map((p) => `\`${p}\``).join(", ")}`, ``] : []));
    previous = r.manifest;
  }
  lines.push(``, `Diffs compare each release with the one created just before it.`, ``, `## Changes per release`, ``, ...details);
  return lines.join("\n") + "\n";
}

if (import.meta.main) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
