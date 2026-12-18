import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { requireEmulators } from "../preview-fixture.mjs";
import { adventureRecords } from "./records.mjs";

export const seats = [
  { role: "DM", uid: "arena-dm", name: "Martin Vale", port: 5461 },
  { role: "Hunter", uid: "arena-hunter", name: "Hugo Ash", port: 5462 },
];

export async function seed(admin) {
  const project = requireEmulators();
  if (admin.options.projectId !== project || process.env.FIREBASE_STORAGE_EMULATOR_HOST !== "127.0.0.1:9199") {
    throw new Error("The arena requires the local demo project and Storage emulator.");
  }
  const db = getFirestore(admin);
  const batch = db.batch();
  for (const { uid, name } of seats) {
    const email = uid + "@example.test";
    await getAuth(admin).createUser({ uid, email, displayName: name, emailVerified: true });
    const [firstName, lastName] = name.split(" ");
    batch.create(db.doc("users/" + uid), { uid, email, firstName, lastName });
  }
  const owner = seats[1];
  const abilities = { str: 12, dex: 15, con: 13, int: 10, wis: 12, cha: 8 };
  const now = Date.now();
  const hunter = {
    id: "arena-silas", name: "Silas Reed", ownerUid: owner.uid, ownerName: owner.name,
    ownerEmail: owner.uid + "@example.test", campaignId: null, classId: "scout", appearanceId: "wayfinder",
    subclassId: "marksman", backgroundId: "grave-tender", level: 3, lastSeenLevel: 3,
    abilities, baseAbilities: abilities, feats: ["Tough"],
    skillProficiencies: ["Stealth", "Survival", "Investigation", "Grit", "Perception"],
    mainArmorId: "hunter-leather-coat", addonArmorIds: ["leather-pauldron-right", "leather-vambrace-right"],
    studdedAddonIds: ["leather-pauldron-right"], extraArmorIds: ["cavalier-hat"],
    currentHp: 22, sanity: 9, madness: 4, insight: 60, favors: 1,
    coins: 25, preparedWhispers: [], equippedStorageIds: ["bandolier"],
    inventory: [
      { itemId: "hunter-rifle", qty: 1 }, { itemId: "rope", qty: 1 }, { itemId: "lantern", qty: 1 },
      { itemId: "blood-vial", qty: 3, purity: "stirred" }, { itemId: "tool-belt", qty: 1 },
    ],
    sheet: {
      name: "Silas Reed", class: "Scout", subclass: "Marksman", level: "3", background: "Grave Tender",
      initiative: "+2", hpCur: "22", hpMax: "31", ac: "15", pageNotes: "I saw the ferry return empty.",
    },
    createdAt: now, updatedAt: now,
  };
  batch.create(db.doc("characters/" + hunter.id), hunter);
  const worlds = db.collection("users/" + seats[0].uid + "/worlds");
  const campaign = worlds.doc();
  const { world, collections } = await adventureRecords(() => worlds.doc().id, i => Timestamp.fromMillis(now - i));
  batch.create(campaign, world);
  const bucket = getStorage(admin).bucket();
  for (const [name, records] of Object.entries(collections)) {
    for (const { id, data, bytes } of records) {
      const ref = campaign.collection(name).doc(id);
      if (bytes) {
        await bucket.file(ref.path).save(bytes, {
          resumable: false,
          metadata: { contentType: data.contentType, cacheControl: "private, no-store" },
        });
      }
      batch.create(ref, data);
    }
  }
  await batch.commit();
}
