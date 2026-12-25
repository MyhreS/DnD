export const limits = { title: 120, notes: 160_000, handout: 2_000 };

export const kinds = {
  plan: {
    name: "Planning",
    group: "Planning",
    hint: "Prepare a session",
    prompt: "Where does the session open? List the turning points, loose ends and possible endings…",
  },
  scene: {
    name: "Campaign",
    group: "Campaign",
    hint: "Set the stage for an encounter",
    prompt: "What do the hunters notice first? Who is here, what’s at stake, and what could go wrong?",
  },
  npc: {
    name: "NPC",
    group: "NPCs",
    hint: "Remember a face and a motive",
    prompt: "Voice, mannerisms, allies and enemies. What do they want? What won’t they tell the hunters?",
  },
  location: {
    name: "Location",
    group: "Locations",
    hint: "Map a place and its secrets",
    prompt: "Landmarks, sounds, ways in and out. What’s hidden here, and who might find it?",
  },
  lore: {
    name: "Lore",
    group: "Lore",
    hint: "Record a rumour or a legend",
    prompt: "What’s the story? Who believes it? Leave a clue to what really happened…",
  },
  note: {
    name: "Note",
    group: "Notes",
    hint: "Jot down a clue or a reminder",
    prompt: "Keep your own notes here. Use the handout for anything you want the players to see.",
  },
};
export type EntryKind = keyof typeof kinds;
export const kindChoices = Object.keys(kinds) as EntryKind[];

export interface EntryText {
  title: string;
  kind: EntryKind;
  notes: string;
  handout: string;
  pinned: boolean;
}

export interface JournalEntry extends EntryText {
  id: string;
  createdAt: number;
  updatedAt: number;
}

// Explicitly project the five editable fields. File input never chooses a path,
// a document ID, timestamps or any other Firestore fields.
export function entryText({ title, kind, notes, handout, pinned }: EntryText): EntryText {
  return { title: title.trim(), kind, notes, handout, pinned };
}

export function sameEntry(a: EntryText, b: EntryText) {
  return a.title === b.title && a.kind === b.kind && a.notes === b.notes &&
    a.handout === b.handout && a.pinned === b.pinned;
}

// Keep tabs and line breaks but reject binary controls and lone surrogates.
function plain(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length <= max &&
    !/[\uD800-\uDFFF]|(?![\t\n\r])\p{Cc}/u.test(value);
}

export function validEntry(value: unknown): value is EntryText {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Partial<EntryText>;
  return plain(item.title, limits.title) && !!item.title.trim() && !/[\t\r\n]/.test(item.title) &&
    typeof item.kind === "string" && Object.hasOwn(kinds, item.kind) &&
    plain(item.notes, limits.notes) && plain(item.handout, limits.handout) &&
    typeof item.pinned === "boolean";
}

export function newestFirst(a: JournalEntry, b: JournalEntry) {
  return Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt ||
    a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
}

function fold(value: string) {
  return value.normalize("NFD").toLowerCase().replace(/\p{M}/gu, "");
}

export function matchingEntries(entries: JournalEntry[], search: string) {
  const terms = fold(search.trim()).split(/\s+/);
  if (!terms[0]) return entries;
  return entries.filter(entry => {
    const text = fold([entry.title, entry.kind, entry.notes, entry.handout].join("\n"));
    return terms.every(term => text.includes(term));
  });
}
