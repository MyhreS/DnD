import assert from "node:assert/strict";
import {
  entryText, kindChoices, limits, matchingEntries, validEntry, type EntryText,
} from "../src/features/campaignDesk/journal/lib/entries";
import {
  journalVolumes, JournalFileError, readJournalFile,
} from "../src/features/campaignDesk/journal/lib/files";
import {
  clearCampaignDrafts, hasConflict, journalFor, journalPages,
} from "../src/features/campaignDesk/journal/store/journal";

const sample: EntryText = {
  title: "Bells in the café", kind: "scene", pinned: true,
  notes: "Inside the tower.\n\tPrivate 🗝️", handout: "A single bell rings.",
};
const read = (source: BlobPart, name = "journal.json") =>
  readJournalFile(new File([source], name));
const reject = (source: BlobPart, name?: string) =>
  assert.rejects(read(source, name), JournalFileError);

// Keep the supported types and sizes in step with owner-only Firestore rules.
assert.deepEqual(kindChoices, ["plan", "scene", "npc", "location", "lore", "note"]);
assert.deepEqual(limits, { title: 120, notes: 160000, handout: 2000 });
for (const kind of kindChoices) assert(validEntry({ ...sample, kind }));
for (const field of ["title", "notes", "handout"] as const) {
  assert(validEntry({ ...sample, [field]: "x".repeat(limits[field]) }));
  assert(!validEntry({ ...sample, [field]: "x".repeat(limits[field] + 1) }));
}

// One bad item rejects the whole file. A file can never set record identity,
// owner, dates, arbitrary keys or an object in a text field.
for (const invalid of [
  { title: " " }, { title: "two\nlines" }, { title: null }, { kind: "unknown" },
  { kind: "constructor" }, { kind: "__proto__" }, { notes: {} }, { notes: "\0" },
  { handout: "\uD800" }, { handout: [] }, { pinned: "false" }, { id: "existing" },
  { uid: "another" }, { worldId: "elsewhere" }, { createdAt: 0 }, { updatedAt: 0 },
]) {
  await reject(JSON.stringify([sample, { ...sample, ...invalid }]));
}
for (const source of [
  "", "{", "null", "[]", "[{}]", '{"format":"cs-journal","version":2,"entries":[{}]}',
  '[{"title":"Test","notes":"Plain","__proto__":{"kind":"npc"}}]',
  JSON.stringify(Array(251).fill(sample)), "a".repeat(4 * 1024 * 1024 + 1),
]) await reject(source);
await reject(new Uint8Array([0xc3, 0x28]), "invalid.txt");
await reject("no markup files", "page.html");
await reject(" ", "empty.txt");
await reject("x".repeat(limits.notes + 1), "long.txt");
await reject("text", "x".repeat(limits.title + 1) + ".txt");
const text = "A note\n<b>Literal text</b>";
assert.deepEqual(await read("\uFEFF" + text.replace("\n", "\r\n"), "Opening.TXT"), [
  { title: "Opening", notes: text, kind: "note", handout: "", pinned: false },
]);
assert.deepEqual(await read('[{"title":"  Doors  ","notes":"Private"}]'), [
  { title: "Doors", notes: "Private", kind: "note", handout: "", pinned: false },
]);

// A large export splits both on count and on encoded bytes. Every part must
// be accepted by the same importer, without IDs or timestamps.
const entries = Array.from({ length: 265 }, (_, index) => ({
  ...sample, id: String(index), title: "Page " + index, createdAt: 1, updatedAt: 2,
  notes: index < 250 ? sample.notes : "鐘".repeat(limits.notes),
}));
const volumes = journalVolumes(entries);
assert(volumes.length >= 3);
const restored: EntryText[] = [];
for (const volume of volumes) {
  assert(Buffer.byteLength(volume) <= 4 * 1024 * 1024);
  assert(!/"(id|createdAt|updatedAt)":/.test(volume));
  restored.push(...await read(volume));
}
assert.deepEqual(restored, entries.map(entryText));

// All mutations here use preview memory. No Firebase configuration is needed.
const scope = { uid: "sample-dm", worldId: "first-world", preview: true };
const journal = journalFor(scope);
const state = journal.store.getState;
const pages = () => journalPages(state());
journal.start("npc");
journal.start("plan");
assert.equal(pages().length, 1, "reuse an untouched blank page");
const [blank] = pages();
await journal.save(blank.id);
assert.equal(state().saved.size, 0, "no blank titles");
journal.edit(blank, sample);
journal.start("lore");
assert.equal(pages().length, 2, "another page cannot replace a draft");
await journal.save(blank.id);
assert.equal(state().saved.size, 1);
assert.equal(state().drafts.size, 1);
assert.equal(journalFor({ ...scope }), journal);
for (const change of [{ uid: "other" }, { worldId: "other" }, { preview: false }]) {
  assert.equal(journalPages(journalFor({ ...scope, ...change }).store.getState()).length, 0);
}
assert.equal(pages()[0].id, blank.id, "pinned before unpinned");
for (const query of ["scene CAFE", "🗝️", "single bell", "tower rings"]) {
  assert.deepEqual(matchingEntries(pages(), query).map(entry => entry.id), [blank.id]);
}
const saved = state().saved.get(blank.id)!;
journal.edit(saved, { notes: "Draft" });
await journal.remove(state().drafts.get(blank.id)!.entry);
assert.equal(state().saved.get(blank.id)?.notes, sample.notes, "discard preserves saved notes");

// A simultaneous change on another device must keep both versions.
journal.edit(saved, { notes: "Local edit" });
assert(!hasConflict(state(), blank.id));
journal.store.setState({ saved: new Map([[saved.id, { ...saved, notes: "Newer edit" }]]) });
assert(hasConflict(state(), saved.id));
await journal.save(saved.id);
assert.equal(state().saved.get(saved.id)?.notes, "Newer edit");
const copy = state().saved.get(state().selected!)!;
assert.equal(copy.notes, "Local edit");
assert.notEqual(copy.id, saved.id);
await journal.remove(copy);
await journal.add([sample, sample]);
assert.equal(state().saved.size, 3, "same title imports as a new entry each time");
assert.equal(state().saved.get(saved.id)?.notes, "Newer edit");

journal.start("npc");
assert(state().drafts.size);
clearCampaignDrafts();
assert.equal(pages().length, 0);
assert.notEqual(journalFor(scope), journal);
console.log("Campaign journal files, drafts, conflicts, campaign isolation and sign-out passed.");

import { formatted } from "../src/features/campaignDesk/journal/lib/format";
import { JournalReader } from "../src/features/campaignDesk/journal/components/JournalReader";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
const referenceText = "## First\n| Item | Count |\n|---|---:|\n| Lamp | 12 |\n\n## Next\n**Caution**\n<img src=x>\n- One";
const reading = renderToStaticMarkup(createElement(JournalReader,{notes:referenceText}));
assert(formatted(referenceText));
assert(!formatted("A plain note."));
assert(reading.includes('scope="col"') && reading.includes('scope="row"'));
assert(reading.includes('text-align:right') && reading.includes('<strong>Caution</strong>'));
assert(reading.includes('Jump to section') && !reading.includes('<img'));
assert(!renderToStaticMarkup(createElement(JournalReader,{notes:"|x|y|\n|---|bad|"})).includes('<table'));

// Recovery files preserve IDs for nested chapters and are scoped to one owner and world.
const { readCopy, expiry } = await import("../src/features/campaignDesk/journal/lib/recovery");
const backup = { format:"cs-recovery-1", owner:scope.uid, world:scope.worldId, when:Date.now(),
  pages:[{...sample,id:"parent",createdAt:1,updatedAt:1},{...sample,id:"child",notes:"@parent parent",createdAt:1,updatedAt:2}] };
assert.equal(readCopy(JSON.stringify(backup),scope).pages[1].id,"child");
for(const invalid of [{owner:"foreign"},{world:"foreign"},{pages:[backup.pages[0],backup.pages[0]]},{pages:[{...backup.pages[1],id:"../other"}]}]){
  assert.throws(()=>readCopy(JSON.stringify({...backup,...invalid}),scope));
}
assert.equal(expiry("bin:1:id"),30*86400000);
assert.equal(expiry("point:1"),7*86400000);
assert.equal(expiry("week:1"),183*86400000);
