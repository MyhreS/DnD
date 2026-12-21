import assert from "node:assert/strict";
import type { CampaignMember } from "../src/api/campaignAccess";
import type { Game, HunterCard } from "../src/types";
import { arrangeHunters, lobbyLooks } from "../src/features/campaignDesk/display/lib/hall";
import { hunterLooks } from "../src/world/hunterArt";

const members = [3, 1, 2, 4].map(i => ({ joinedAt: i, uid: "p" + i, characterId: "c" + i })) as CampaignMember[];
const cards = [
  { ownerUid: "someone-else", id: "c1", appearanceId: "warden" },
  { ownerUid: "p1", id: "c1", classId: "bloodbound", appearanceId: "gravehand", name: "Private name" },
  { ownerUid: "p2", id: "c2", classId: "", sheet: { class: "Bloodbound" } },
  { ownerUid: "p3", id: "c3", classId: "bloodbound", appearanceId: "gravehand" },
  { ownerUid: "p4", id: "c4", classId: "", appearanceId: "/private-path" },
] as HunterCard[];
assert.deepEqual(lobbyLooks(undefined, null, cards), []);
assert.deepEqual(lobbyLooks(undefined, members, cards), ["gravehand", "crimson", "gravehand"]);
assert.deepEqual(lobbyLooks(undefined, members, [cards[0]]), []);
const empty = { participantRoster: [] } as unknown as Game;
assert.deepEqual(lobbyLooks(empty, members, cards), [], "No campaign substitutes for an empty session");
const seats = [
  { ...members[0], role: "dm" },
  { ...members[2], role: "player" },
  { ...members[1], role: "player", characterId: null },
];
assert.deepEqual(lobbyLooks({ participantRoster: seats } as unknown as Game, members, cards), ["crimson"]);

for (const aspect of [320 / 844, 390 / 844, 3 / 4, 1, 4 / 3, 16 / 9, 21 / 9, 32 / 9]) {
  for (let n = 0; n <= 40; n++) {
    const ids = Array.from({ length: n }, (_, i) => hunterLooks[(n + 3 * i) % hunterLooks.length].id);
    const places = arrangeHunters(ids, aspect);
    assert.equal(places.length, n);
    for (const [i, { x, feet, height }] of places.entries()) {
      assert.ok(x > 0 && x < 1);
      assert.equal(feet, places[0].feet, "Every party must be a single line");
      assert.equal(height, places[0].height);
      if (i > 0) assert.ok((x - places[i - 1].x) * aspect > 0.37 * height);
      assert.ok(feet < 1 && feet - height >= 0.16, "Keep the join code clear");
    }
  }
}
const pair = arrangeHunters(["wayfinder", "crimson"], 390 / 844);
assert.ok(pair[1].x - pair[0].x > 0.3, "The two Hunters should stand side by side");
assert.ok(arrangeHunters(["bellknight", "gravehand", "wayfinder", "palesaint"], 16 / 9)[0].height > 0.7);
console.log("Session screen hall passed. Public looks, party changes, legacy sheets and up to 40 seats at eight aspect ratios.");
