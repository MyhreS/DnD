import type { EncounterPlan } from "../../battles/lib/encounters";
import { kinds, newestFirst, type JournalEntry } from "../../journal/lib/entries";
import { mediaDetails } from "../../media/lib/mediaFiles";
import type { CampaignMedia } from "../../types";
import type { Material } from "./materials";

export type Written = Extract<Material, { title: string }>;
export const sourceNames = { media: "Media", entry: "Journal", encounter: "Encounters" };
export type Source = keyof typeof sourceNames;

export interface Resource {
  item: Material;
  title: string;
  caption: string;
  detail: string;
  notes?: string;
  handout?: string;
  file?: CampaignMedia;
  entry?: JournalEntry;
  plan?: EncounterPlan;
  missing?: boolean;
}

export const itemKey = (item: Material) => item.kind + "/" + item.id;

export function resources(files: CampaignMedia[] | null, saved: Map<string, JournalEntry>, plans: EncounterPlan[] | null) {
  const all = new Map<string, Resource>();
  function add(row: Resource) {
    all.set(itemKey(row.item), row);
  }
  for (const file of files ?? []) add({
    item: { kind: "media", id: file.id }, title: file.title,
    caption: file.kind === "pdf" ? "PDF · GM only" : file.kind[0].toUpperCase() + file.kind.slice(1), file,
    detail: [file.folder, mediaDetails(file)].filter(Boolean).join(" · "),
  });
  for (const entry of [...saved.values()].sort(newestFirst)) add({
    item: { kind: "entry", id: entry.id }, title: entry.title, caption: kinds[entry.kind].name, entry,
    notes: entry.notes, handout: entry.handout, detail: entry.handout.trim() ? "Journal · Player handout" : "Journal · GM only",
  });
  for (const plan of plans ?? []) add({
    item: { kind: "encounter", id: plan.id }, title: plan.title, caption: "Encounter", plan,
    detail: plan.slots.length === 1 ? "1 enemy" : plan.slots.length + " enemies", notes: plan.notes,
  });
  return all;
}

export function resource(item: Material, all: Map<string, Resource>, loading: boolean): Resource {
  if ("title" in item) return {
    ...item, item, caption: item.kind === "artifact" ? "Artifact" : "Note",
    detail: item.handout.trim() ? "Player handout" : "GM only",
  };
  return all.get(itemKey(item)) ?? {
    item, caption: sourceNames[item.kind], title: loading ? "Loading…" : "Unavailable",
    detail: loading ? "" : "Check the campaign library or remove this shortcut.", missing: true,
  };
}
