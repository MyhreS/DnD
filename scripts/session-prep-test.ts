import assert from "node:assert/strict";
import { fitsPrepDocument, prepLimits, readMaterials, type Material } from "../src/features/campaignDesk/prep/lib/materials";

const artifact = {
  kind: "artifact" as const, id: "silver-locket", title: "Silver locket",
  notes: "Secret 🔑\nThe locket opens at dusk.", handout: "A portrait shines inside.",
};
const list: Material[] = [
  { kind: "media", id: "gate" },
  { kind: "entry", id: "gate" },
  artifact,
  { kind: "note", id: "watch", title: "At sunset", notes: "Ring the bells", handout: "" },
  { kind: "encounter", id: "last-watch" },
];
assert.deepEqual(readMaterials([]), []);
assert.deepEqual(readMaterials(list), list);
assert.deepEqual(readMaterials([...list].reverse()), [...list].reverse());
assert.deepEqual(readMaterials([{ ...list[0], title: "Library title", notes: "Do not copy" }]), [list[0]]);
assert.deepEqual(readMaterials([{ ...artifact, title: " Silver locket  ", dmUid: "someone" }]), [artifact]);
for (const row of list) assert.equal(readMaterials([...list, { ...row }]), null);

assert.deepEqual(prepLimits, { items: 100, title: 120, notes: 8000, handout: 2000 });
const full = Array.from({ length: prepLimits.items }, (_, i) => ({ kind: "entry", id: "entry_" + i }));
assert.deepEqual(readMaterials(full), full);
assert.equal(readMaterials([...full, artifact]), null);
const longNotes = full.map(({ id }) => ({
  ...artifact, id, title: "x".repeat(120), notes: "x".repeat(8000), handout: "x".repeat(2000),
}));
assert(fitsPrepDocument(longNotes));
assert(!fitsPrepDocument(longNotes.map(row => ({ ...row, notes: "雪".repeat(8000) }))));
for (const field of ["title", "notes", "handout"] as const) {
  const limit = prepLimits[field];
  assert(readMaterials([{ ...artifact, [field]: "x".repeat(limit) }]));
  for (const value of [null, 1, true, {}, "x".repeat(limit + 1), "\0", "\uD800"]) {
    assert.equal(readMaterials([{ ...artifact, [field]: value }]), null);
  }
}
for (const invalid of [
  { title: "  " }, { title: "two\nlines" }, { kind: "unknown" }, { kind: "__proto__" },
  { id: "." }, { id: "a/b" }, { id: [] }, { id: "" }, { id: "x".repeat(129) },
]) assert.equal(readMaterials([{ ...artifact, ...invalid }]), null);
for (const invalid of [null, {}, ["entry"], [undefined], [artifact, null], [{ id: "x", kind: "note" }]]) {
  assert.equal(readMaterials(invalid), null);
}
console.log("Session prep order, references, private notes, handouts and limits passed.");
