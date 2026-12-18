import { readFile } from "node:fs/promises";
import { title, journal, bestiary, plans, library } from "./adventure.mjs";

// Keep the first scene and the short training encounter at the top of their
// lists, even if the whole adventure is inserted by a single write batch.
export async function adventureRecords(nextId, time) {
  const entries = journal.map((entry, i) => ({
    id: nextId(), data: { ...entry, createdAt: time(i), updatedAt: time(i) },
  }));
  const enemies = bestiary.map((enemy, i) => ({
    id: nextId(), data: { ...enemy, createdAt: time(i), updatedAt: time(i) },
  }));
  const ids = new Map(enemies.map(item => [item.data.name, item.id]));
  const encounters = plans.map(({ title, foes, notes }, i) => {
    const slots = foes.map(name => {
      const enemyId = ids.get(name);
      if (!enemyId) throw new Error("Missing opponent: " + name);
      return { enemyId, targetId: null };
    });
    return { id: nextId(), data: { title, notes, slots, revision: 1, updatedAt: time(i) } };
  });
  const media = await Promise.all(library.map(async ([title, folder, contentType, file], i) => {
    const bytes = await readFile(new URL(file, import.meta.url));
    const kind = contentType === "application/pdf" ? "pdf" : contentType.split("/")[0];
    return { id: nextId(), bytes, data: { title, folder, contentType, kind, size: bytes.length, createdAt: time(i) } };
  }));
  return { world: { name: title, createdAt: time(0) }, collections: { entries, enemies, encounters, media } };
}
