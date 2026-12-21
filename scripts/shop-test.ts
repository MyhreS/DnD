import assert from "node:assert/strict";
import {
  MAX_SHOP_LINES,
  catalogPrice,
  emptyShop,
  lineItem,
  matchesShopRequest,
  nextLineId,
  normalizeShopState,
  parsePriceInput,
  patchLine,
  removeLine,
  searchCatalog,
  shopSummary,
  stockCatalogItem,
  stockCustomItem,
} from "../src/features/play/lib/shop";
import { ITEM_BY_ID } from "../src/data/items";
import type { ShopLine } from "../src/types";

// The session shop lives on the game document (like game.combat). These are the
// pure rules behind the DM's stock list and the big-screen board.

// --- An empty shop is closed and stocks nothing ---
assert.deepEqual(emptyShop(), { open: false, lines: [] });
assert.equal(shopSummary(undefined), "0 items stocked");
assert.equal(shopSummary({ open: true, lines: [{ id: "line-1", name: "Rope", priceGp: 2 }] }), "1 item stocked");

// --- Stocking a catalog item prefills the catalogue's own price ---
const dagger = ITEM_BY_ID["dagger"];
let lines = stockCatalogItem([], dagger);
assert.equal(lines.length, 1);
assert.equal(lines[0].itemId, "dagger");
assert.equal(lines[0].name, "Dagger");
assert.equal(lines[0].priceGp, 5, "catalog price should prefill");
assert.equal(lines[0].id, "line-1");

// "Varies" items (Book, Map) start at 0 so the DM must type a price.
assert.equal(ITEM_BY_ID["book"].priceGp, "varies");
assert.equal(catalogPrice(ITEM_BY_ID["book"]), 0);

// --- Ids stay unique and stable as lines come and go ---
lines = stockCatalogItem(lines, ITEM_BY_ID["rope"] ?? ITEM_BY_ID["backpack"]);
assert.equal(lines[1].id, "line-2");
lines = removeLine(lines, "line-1");
assert.equal(nextLineId(lines), "line-3", "ids never reuse a removed line's id");

// --- The DM overrides prices; a custom line has no itemId ---
lines = stockCustomItem(lines, "  Whispering Locket  ", 420);
const custom = lines[lines.length - 1];
assert.equal(custom.name, "Whispering Locket", "custom names are trimmed");
assert.equal(custom.itemId, undefined);
assert.equal(lineItem(custom), undefined);
assert.equal(lineItem(lines[0])?.id, lines[0].itemId);

lines = patchLine(lines, custom.id, { priceGp: 99.5, note: " last one " });
const patched = lines.find((line) => line.id === custom.id)!;
assert.equal(patched.priceGp, 99.5);
assert.equal(patched.note, "last one");
// Clearing the note removes the key entirely — Firestore rejects undefined.
lines = patchLine(lines, custom.id, { note: "" });
assert.ok(!("note" in lines.find((line) => line.id === custom.id)!), "a blank note is dropped");

// Blank/junk custom entries are refused; blank prices read as 0.
assert.equal(stockCustomItem(lines, "   ", 5).length, lines.length);
assert.equal(parsePriceInput(""), 0);
assert.equal(parsePriceInput("12"), 12);
assert.equal(parsePriceInput("12,5"), 12.5, "a comma decimal is accepted");
assert.equal(parsePriceInput("-4"), 0, "negative prices clamp to 0");
assert.equal(parsePriceInput("7.129"), 7.13);

// --- The board stays readable: the stock list is capped ---
let many: ShopLine[] = [];
for (let i = 0; i < MAX_SHOP_LINES + 5; i += 1) many = stockCustomItem(many, `Item ${i}`, 1);
assert.equal(many.length, MAX_SHOP_LINES);
assert.equal(stockCatalogItem(many, dagger).length, MAX_SHOP_LINES);

// --- Catalog search: matches name or category, hides what is already stocked ---
const hits = searchCatalog("dagger", new Set());
assert.ok(hits.some((item) => item.id === "dagger"));
assert.ok(!searchCatalog("dagger", new Set(["dagger"])).some((item) => item.id === "dagger"));
assert.ok(searchCatalog("", new Set()).length > 0, "an empty query still lists the catalogue");
assert.ok(searchCatalog("armor", new Set()).every((item) => `${item.name} ${item.category}`.toLowerCase().includes("armor")));

// --- Untrusted / legacy documents are bounded ---
assert.equal(normalizeShopState(undefined), undefined);
assert.equal(normalizeShopState("nonsense"), undefined);
const normalized = normalizeShopState({
  open: "yes",
  name: "  The Grey Market  ",
  lines: [
    { id: "line-1", itemId: "dagger", name: "Dagger", priceGp: -3 },
    { id: "line-2", name: "", priceGp: 5 },        // nameless — dropped
    { name: "No id", priceGp: 5 },                  // id-less — dropped
    { id: "line-3", name: "Oddity", priceGp: "cheap", note: "   " },
    "junk",
  ],
})!;
assert.equal(normalized.open, false, "only a literal true opens a shop");
assert.equal(normalized.name, "The Grey Market");
assert.equal(normalized.lines.length, 2);
assert.equal(normalized.lines[0].priceGp, 0, "negative prices clamp");
assert.equal(normalized.lines[1].priceGp, 0, "non-numeric prices clamp");
assert.ok(!("note" in normalized.lines[1]), "a whitespace note is dropped");
assert.equal(normalizeShopState({ open: true, lines: [] })!.name, undefined);
assert.equal(normalizeShopState({ lines: Array.from({ length: 80 }, (_, i) => ({ id: `line-${i + 1}`, name: "x", priceGp: 1 })) })!.lines.length, MAX_SHOP_LINES);

const quote = { lineId: "line-1", lineName: "Rope", itemId: "rope", priceGp: 3.5, note: "Tarred" };
const rope = { id: "line-1", name: "Rope", itemId: "rope", priceGp: 3.5, note: "Tarred" };
assert.equal(matchesShopRequest(rope, quote), true);
for (const edit of [{ id: "line-2" }, { name: "Cord" }, { note: "" }, { priceGp: 4 }, { itemId: "belt" }]) {
  assert.equal(matchesShopRequest({ ...rope, ...edit }, quote), false);
}

console.log(`shop ok — ${MAX_SHOP_LINES}-line cap, catalog prefill, price overrides, custom wares`);

import { offer, tileSize } from "../src/features/campaignDesk/display/lib/offers";
const listing = offer({ id:"demo",name:"Sample",category:"Tools",type:"",weight:"1 lb.",carry:"Significant",
  aliases:"",price:"Buy 20 GP · Sell 10 GP",facts:[],rules:["hidden"],notes:["hidden"],source:"hidden",images:["art","other"] });
if (JSON.stringify(listing) !== JSON.stringify({name:"Sample",weight:"1 lb.",carry:"Significant",cost:"20 GP",art:"art"})) throw Error("Private details in offer");
for (const [w,h] of [[1920,1080],[390,800]]) {
  let last = Math.min(w,h);
  for (let n=1;n<=350;n++) {
    const size = tileSize(n,w,h);
    if (size>last || Math.floor(w/size)*Math.floor(h/size)<n) throw Error("Shop tiles overflow");
    last=size;
  }
}

import { readGold, adjustGold } from "../src/features/play/lib/shopPrices";
assert.equal(readGold("3,000 GP"), 3000);
assert.equal(readGold("12,50"), 12.5);
assert.equal(readGold("0"), 0);
for (const raw of ["Ask", "", "-1", "1.235", "100001"]) assert.equal(readGold(raw), undefined);
assert.equal(adjustGold(15, -50), 7.5);
assert.equal(adjustGold(15, 100), 30);
assert.equal(adjustGold(1.01, 50), 1.52);
assert.equal(adjustGold(100, -100), 0);
assert.equal(adjustGold(12, 12.5), 13.5);

// One shop: the Controls picker's wares, drafts and session-screen tiles.
{
  const { shopWares, draftFromShop, stockWare, customWare, shopFromDraft, shopOffers } = await import("../src/features/campaignDesk/display/lib/shopWares");
  const ref = (id: string, name: string, price: string) => ({ id, name, category: "Gear", type: "", aliases: "", price,
    weight: "2 lb", carry: "Significant", facts: [] as [string, string][], rules: [], notes: [], source: "", images: ["art-" + id] });
  const wares = shopWares([ref("r1", "rope", "Buy 3 GP"), ref("r2", "Gilded Lantern", "Ask")]);
  const rope = wares.find(w => w.name === "rope")!;
  assert.equal(rope.itemId, "rope", "A reference ware the app knows keeps its catalogue id");
  assert.equal(rope.listGp, 3, "The reference list price wins");
  assert.equal(rope.art, "art-r1");
  const lantern = wares.find(w => w.name === "Gilded Lantern")!;
  assert.equal(lantern.itemId, undefined);
  assert.equal(lantern.listGp, undefined);
  let draft = stockWare(stockWare([], rope), lantern);
  assert.equal(stockWare(draft, rope).length, 2, "A ware is stocked once");
  assert.equal(shopFromDraft(draft, ""), null, "An unpriced ware blocks opening");
  draft = draft.map(line => line.key === lantern.key ? { ...line, price: "12" } : line);
  const shop = shopFromDraft(draft, " Grey Market ")!;
  assert.deepEqual(shop, { open: true, name: "Grey Market", lines: [
    { id: "line-1", itemId: "rope", name: "rope", priceGp: 3 }, { id: "line-2", name: "Gilded Lantern", priceGp: 12 }] });
  assert.deepEqual(draftFromShop(shop, wares).map(line => line.price), ["", "12"], "Only changed prices show as typed");
  assert.deepEqual(shopOffers(shop, wares)[0], { name: "rope", cost: "3 GP", weight: "2 lb", carry: "Significant", art: "art-r1" });
  assert.deepEqual(shopOffers({ ...shop, open: false }, wares), [], "A closed shop leaves the screen");
  assert.equal(customWare("  Bone Charm ").name, "Bone Charm");
}
