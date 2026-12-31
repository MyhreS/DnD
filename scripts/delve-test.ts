import assert from "node:assert/strict";
import { blank, step, type Piece } from "../src/features/campaignDesk/delves/model";
import { shown, projection } from "../src/features/campaignDesk/delves/visible";
const hunter: Piece = {
  x: 0,
  y: 0,
  id: "a",
  name: "A",
  kind: "hunter",
  angle: 0,
  light: "Bullseye",
  fuel: 6,
  fatigue: 0,
  condition: "",
  range: 5,
};
const enemy: Piece = { ...hunter, kind: "enemy", id: "b", light: "Unlit", x: 2, fuel: 0 };
let p = blank("Test");
p.dark = true;
p.pieces = [hunter, enemy];
assert.equal(shown(p, projection(p)).length, 0);
p.seen = ["0,0", "1,0", "2,0", "7,0"];
assert.equal(shown(p, projection(p)).length, 2);
p.doors = [[1, 1, false, "secret"]];
assert.equal(shown(p, projection(p)).length, 1);
p.doors = [];
hunter.angle = 180;
assert.equal(shown(p, projection(p)).length, 1);
hunter.angle = 0;
p.away = "black";
assert.equal(projection(p).get("7,0"), 0);
p.away = "hide";
assert(!projection(p).has("7,0"));
p.random = 1;
for (let i = 0; i < 6; i++) p = step(p, false, () => 6);
assert.equal(p.pieces[0].fatigue, 1);
assert.equal(p.pieces[0].light, "Unlit");
assert.equal(p.history.filter((s) => s.includes("Wandering")).length, 2);
assert.equal(p.history.filter((s) => s.includes("Encounter")).length, 6);
p = step(p, true);
assert.equal(p.pieces[0].fatigue, 0);
assert(p.history[6].startsWith("✓"));
const mixed = step({
  ...blank("Mixed lighting"),
  pieces: ["Torch", "Fixed", "Unlit", "Hooded"].map((light) => ({
    ...hunter, id: light, name: light, light, fuel: 1,
  })),
}, false);
assert.equal(mixed.history[0], "Explore / Torch · light out / Hooded · light out");
assert.deepEqual(mixed.pieces.map(t => t.light), ["Unlit", "Fixed", "Unlit", "Unlit"]);
assert(!step(mixed, false).history[1].includes("light out"));
console.log("Delve checks passed");

import { fresh } from "../src/features/campaignDesk/delves/records";
{
  const source = blank("Original");
  source.pieces = [hunter, { ...hunter, id: "torch", kind: "light" }];
  source.history = ["Explore"];
  source.seen = ["1,1"];
  const first = fresh(source, "Practice", "original");
  const second = fresh(source, "Session", "original");
  first.pieces.push(hunter);
  first.pieces[0].fuel = 0;
  first.floor["1,1"] = "edited";
  assert.deepEqual(second.pieces, [source.pieces[1]]);
  assert.equal(second.pieces[0].fuel, 6);
  assert.equal(second.floor["1,1"], source.floor["1,1"]);
  assert.deepEqual(second.history, []);
  assert.deepEqual(second.seen, []);
  assert.deepEqual(source.history, ["Explore"]);
  assert.equal(fresh(source, "Copy").record, "map");
  assert.equal(second.record, "delve");
}

import { shelves, purge, editable, readMap, exportMap } from "../src/features/campaignDesk/delves/records";
{
  const archived = {...blank("Vault"), archived:true, pieces:[hunter], seen:["1,2"]};
  const recovered = shelves({upper:archived, lower:{...archived,name:"Crypt"}});
  assert.equal(recovered.maps.length,2);
  assert.equal(recovered.runs.length,0);
  assert.equal(recovered.archive.length,2);
  const entry=recovered.archive[0];
  const map=entry.companion!.plan;
  assert.equal(map.record,"map");
  assert.equal(map.pieces.length,0);
  assert.deepEqual(map.seen,[]);
  assert.equal(entry.plan.pieces.length,1);
  assert.throws(()=>purge(map));
  const run=fresh(map,"Night","upper");
  const separate={upper:map,old:purge(entry.plan),night:run};
  assert.equal(shelves(separate).maps.length,1);
  assert.equal(shelves(separate).archive.length,0);
  const removed=shelves({...separate,night:{...run,archived:true}});
  assert.equal(removed.maps.length,1);
  assert.equal(removed.runs.length,0);
  assert.equal(removed.archive.length,1);
  const withoutMap=shelves({...separate,upper:purge({...map,archived:true})});
  assert.equal(withoutMap.maps.length,0);
  assert.equal(withoutMap.runs.length,1);
  assert.deepEqual(readMap(exportMap(editable(map))).floor,map.floor);
  assert.throws(()=>readMap("{}"));
  assert.equal(shelves({upper:blank("Unused")}).maps[0].companion,undefined);
}

import {undoStretch,lightForecast} from "../src/features/campaignDesk/delves/model";
{
 const original={...blank("Lights"),pieces:[{...hunter,name:"Tobias",light:"Hooded",fuel:3},{...hunter,id:"b",name:"Eve",light:"Unlit",fuel:0}],lightOrders:[{at:1,id:"b",action:"Torch"},{at:2,id:"a",action:"Pause"},{at:5,id:"a",action:"Resume"}]};
 assert.deepEqual(lightForecast(original,10).get(6),["Tobias · Hooded","Eve · Torch"]);
 const one=step(original,false),two=step(one,false);
 assert.equal(two.pieces[0].fuel,2);
 assert.equal(two.pieces[0].light,"Unlit");
 assert.equal(undoStretch(two)!.pieces![0].light,"Hooded");
 assert.deepEqual(undoStretch(two)!.lightOrders,one.lightOrders);
}
