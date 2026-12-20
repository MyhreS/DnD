/**
 * Beta V4.0 stored-character migration (docs/rules/CHANGES-V4.0.md §7).
 *
 * What V4.0 changes in a stored `/characters` document:
 *   - The Deepcaller Strains column (core-rulebook.txt [page 70]) rose at every
 *     level. `sheet.strainMax` is a stored copy of the derived allowance.
 *     `sheet.strainCur` is raised by the increase only when it sat exactly at
 *     the old allowance (a full pool), the stored allowance still shows the old
 *     value (so the doc has not been migrated or re-saved), and the player has
 *     not pinned it by hand.
 *   - Feature and armor text changed (Braced Mind, Frenzied But Sane, the
 *     Blood-Slick Coat …). `sheet.features1` and `sheet.special` are stored
 *     copies of derived text; they are refreshed unless the player pinned them.
 *     A pinned text only has the exact old Blood-Slick sentence replaced.
 *
 * Idempotent: a second run plans no changes. Rite, Whisper, feat and item ids
 * are unchanged in V4.0, so no choice needs remapping.
 *
 * CLI (dry run is the default and never writes):
 *   bun run migrate:v4-characters
 *   bun run migrate:v4-characters -- --apply --backup=<export.json>
 * Emulator: set FIRESTORE_EMULATOR_HOST (and GCLOUD_PROJECT); no credentials
 * are read, and `--seed=<export.json>` loads the export first.
 */
import { readFileSync } from "node:fs";
import type { HunterCard } from "../src/types";
import { getClass } from "../src/data/classes";
import { normalizeCard } from "../src/lib/character";
import { automationFor } from "../src/features/hunter/lib/characterAutomation";
import { assertBackupCovers } from "./migrate-stored-characters";

type Raw = Record<string, unknown>;

/** Beta V3 Deepcaller Strains column, levels 1–20, before V4.0 changed it. */
export const V3_STRAINS = [2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 5, 5, 5, 5] as const;

const REFRESHED_KEYS = ["strainMax", "features1", "special"] as const;

const OLD_BLOOD_SLICK = "Blood-Slick Coat. The first time you're hit by a melee attack after rolling initiative, reduce the damage by your Proficiency Bonus.";
const NEW_BLOOD_SLICK = "Blood-Slick Coat. The first time in each combat that a melee attack hits you, reduce its damage by your Proficiency Bonus.";

export interface V4Change { field: string; before: string; after: string; reason: string }
export interface V4Plan { id: string; name: string; classId: string; level: number; changes: V4Change[]; notes: string[]; patch: Record<string, string> }

function v4Strains(level: number): number | null {
  const row = getClass("deepcaller")?.progression.find((entry) => entry.level === level);
  const value = Number(row?.extras.Strains);
  return Number.isFinite(value) ? value : null;
}

/** Pure: everything the migration would change in one stored document. */
export function planV4(id: string, data: Raw): V4Plan {
  const level = typeof data.level === "number" ? data.level : 1;
  const classId = typeof data.classId === "string" ? data.classId : "";
  const sheet = (data.sheet && typeof data.sheet === "object" ? data.sheet : {}) as Record<string, unknown>;
  const automation = (data.sheetAutomation ?? {}) as { manualOverrides?: unknown };
  const manual = new Set(Array.isArray(automation.manualOverrides) ? automation.manualOverrides.map(String) : []);
  const plan: V4Plan = { id, name: String(data.name ?? ""), classId, level, changes: [], notes: [], patch: {} };
  const change = (field: string, before: string, after: string, reason: string) => {
    plan.changes.push({ field, before, after, reason });
    plan.patch[`sheet.${field}`] = after;
  };

  // Strains: decided against the stored values before any refresh below.
  if (classId === "deepcaller") {
    const oldMax = V3_STRAINS[level - 1];
    const newMax = v4Strains(level);
    const storedMax = sheet.strainMax == null ? null : Number(sheet.strainMax);
    const cur = sheet.strainCur == null || sheet.strainCur === "" ? null : Number(sheet.strainCur);
    if (oldMax != null && newMax != null && newMax !== oldMax) {
      if (cur == null) plan.notes.push(`strainCur unset: it already defaults to the new allowance of ${newMax}`);
      else if (manual.has("strainCur")) plan.notes.push(`strainCur ${cur} was set by hand; left as it is (new allowance ${newMax})`);
      else if (cur === oldMax && storedMax === oldMax) change("strainCur", String(cur), String(cur + newMax - oldMax), `full pool under the old allowance ${oldMax}; raised to the V4.0 allowance ${newMax}`);
      else if (storedMax === oldMax) plan.notes.push(`strainCur ${cur} is not a full pool (old allowance ${oldMax}); left as it is, a rest refills it to ${newMax}`);
    }
  }

  const derived = automationFor(normalizeCard(data as unknown as HunterCard)).fields;
  for (const key of REFRESHED_KEYS) {
    if (!(key in sheet)) continue;
    const before = String(sheet[key] ?? "");
    if (manual.has(key)) {
      if (before.includes(OLD_BLOOD_SLICK)) change(key, before, before.replace(OLD_BLOOD_SLICK, NEW_BLOOD_SLICK), "pinned by the player: only the V3 Blood-Slick Coat sentence is replaced");
      continue;
    }
    const after = derived[key];
    if (after == null || String(after) === before) continue;
    change(key, before, String(after), "stored copy of derived text refreshed for V4.0");
  }
  return plan;
}

/** Show the stretch where two texts first differ, so long derived texts read. */
function brief(value: string, other: string): string {
  const flat = value.replace(/\s+/g, " ");
  const against = other.replace(/\s+/g, " ");
  let start = 0;
  while (start < flat.length && flat[start] === against[start]) start += 1;
  const from = Math.max(0, start - 30);
  const piece = flat.slice(from, from + 110);
  return `${from > 0 ? "…" : ""}${piece}${from + 110 < flat.length ? "…" : ""}`;
}

export function renderV4Report(plans: V4Plan[], apply: boolean): string {
  const lines = [`Beta V4.0 character migration — ${apply ? "APPLY" : "dry run"} — ${plans.length} character(s)`];
  for (const plan of plans) {
    if (!plan.changes.length && !plan.notes.length) continue;
    lines.push(`\n${plan.id} · ${plan.name || "(unnamed)"} · ${plan.classId || "no class"} ${plan.level}`);
    for (const item of plan.changes) lines.push(`  ${item.field}:\n    before: ${brief(item.before, item.after)}\n    after:  ${brief(item.after, item.before)}\n    (${item.reason})`);
    for (const note of plan.notes) lines.push(`  note: ${note}`);
  }
  const writes = plans.filter((plan) => plan.changes.length).length;
  lines.push(`\n${writes} character(s) to write, ${plans.length - writes} unchanged.`);
  return lines.join("\n");
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const apply = argv.includes("--apply");
  const backupPath = argv.find((arg) => arg.startsWith("--backup="))?.slice("--backup=".length) ?? null;
  const seedPath = argv.find((arg) => arg.startsWith("--seed="))?.slice("--seed=".length) ?? null;
  const emulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

  const { cert, getApps, initializeApp } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  let app;
  if (emulator) {
    app = getApps()[0] ?? initializeApp({ projectId: process.env.GCLOUD_PROJECT ?? "demo-dnd" });
  } else {
    if (seedPath) throw new Error("--seed is only allowed against the Firestore emulator.");
    const serviceAccount = process.env.AGENT_TEST_SA;
    if (!serviceAccount) throw new Error("Missing AGENT_TEST_SA. Run this migration through Doppler.");
    const credentials = JSON.parse(serviceAccount);
    app = getApps()[0] ?? initializeApp({ credential: cert(credentials), projectId: credentials.project_id });
  }
  const db = getFirestore(app);

  if (seedPath) {
    const rows = JSON.parse(readFileSync(seedPath, "utf8")) as Array<Raw & { id: string }>;
    for (const { id, ...rest } of rows) await db.collection("characters").doc(id).set(rest);
    console.log(`Seeded ${rows.length} character(s) into the emulator from ${seedPath}.`);
  }

  const snapshot = await db.collection("characters").get();
  const plans = snapshot.docs.map((doc) => planV4(doc.id, doc.data() as Raw));
  console.log(renderV4Report(plans, apply));
  if (!apply) {
    console.log("\nDry run — nothing written. Re-run with --apply --backup=<export.json> to write.");
    return;
  }
  const writable = plans.filter((plan) => plan.changes.length);
  if (!emulator) assertBackupCovers(backupPath, writable.map((plan) => plan.id));
  for (const plan of writable) await db.collection("characters").doc(plan.id).update(plan.patch);
  console.log(`Applied the V4.0 migration to ${writable.length} character(s).`);
}

if (import.meta.main) await main();
