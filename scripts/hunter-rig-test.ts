import { traceWindowShadow } from "./trace-window";
import { tileSize, columns, rows, tileCount, shadowFloor, windowLight } from "../src/world/windowShadow";
import sharp from "sharp";
import assert from "node:assert/strict";
import { Texture, Vector2, Vector3 } from "three";
import { buildHunter } from "../src/world/rig";
import { checkSpell } from "./check-spell";
import { checkActions, checkPlayback } from "./check-action";
import { checkIdle } from "./check-idle";
import { CLASSES } from "../src/data/classes";
import { portraitLook } from "../src/features/hunter/lib/papersheet";
import { characterSheetUpdate } from "../src/features/hunter/lib/sheetPersistence";
import { wardrobe, baseFigure, hunterArt, hunterAtlas, hunterLook, hunterLooks as appearances, portraitFrame } from "../src/world/hunterArt";

checkPlayback();
const defaults = ["brute", "wayfinder", "stalker", "deepcaller", "crimson", "stalker-watch"];
assert.equal(new Set(appearances.map(look => look.id)).size, appearances.length, "Duplicate costume id");
assert.equal(new Set(appearances.map(look => look.name)).size, appearances.length, "Duplicate costume name");
for (const klass of CLASSES) {
  const current = hunterLook(klass.id);
  assert(current && defaults.includes(current.id), "Unexpected default for " + klass.id);
  assert.equal(portraitLook({ classId: "", sheet: { class: klass.title } }), current);
  assert.equal(portraitLook({ classId: klass.id, appearanceId: "unknown" }), current);
  assert.equal(hunterLook(klass.id, null), current);
  assert(appearances.some(look => look.id === klass.id), "An original figure went missing");
}
assert.equal(hunterArt("../other"), undefined);
assert.equal(hunterAtlas("constructor"), undefined);
assert.equal(hunterLook("unknown"), undefined);
const bloodbound = ["gravehand", "palesaint", "greyfang", "redtusk"];
for (const id of bloodbound) {
  assert.equal(hunterLook("scout", id)?.classId, "bloodbound");
  assert.equal(portraitLook({ classId: "warden", appearanceId: id })?.id, hunterLook("bloodbound",id)?.id);
}
const magic = appearances.filter(look => look.magic).map(look => look.id);
assert(magic.includes("stormbinder") && magic.includes("cinder"));
for (const appearanceId of [...bloodbound, ...magic, null]) {
  assert.deepEqual(characterSheetUpdate({ hpCur: "11" }, [], {}, { appearanceId }, undefined, 7),
    { appearanceId, updatedAt: 7 }, "An appearance-only patch changed the sheet");
}

for (const { id, classId } of appearances) {
  assert(CLASSES.some(klass => klass.id === classId), "Unknown class for " + id);
  const resolved=hunterLook(classId,id)!;
  assert(wardrobe.includes(resolved));
  assert.equal(hunterArt(id), "/world/" + resolved.id + ".webp");
  assert.equal(hunterAtlas(id), "/world/hunters/" + resolved.id + ".webp");
  const portrait = await sharp("public/world/"+id+".webp").metadata();
  assert(portrait.hasAlpha && portrait.width === portrait.height && (portrait.width ?? 0) >= 1000, id + " invalid portrait");
  if (id === "palesaint") {
    const corner = await sharp("public/world/"+id+".webp")
      .extract({ left: 720, top: 920, width: 120, height: 104 })
      .extractChannel("alpha").raw().toBuffer();
    assert(!corner.some(a => a > 64), "Profile boot leaked into the Pale Saint portrait");
  }
  const rig = buildHunter(id, new Texture());
  const { mesh } = rig;
  const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
  const bones = mesh.skeleton.bones;
  const sheet = await sharp(`public/world/hunters/${id}.webp`).metadata();
  assert(sheet.hasAlpha && (sheet.width ?? 0) >= 1500 && (sheet.height ?? 0) >= 1000, id + " missing costume views");
  const baked = await sharp(`public/world/hunters/${id}-shadow.webp`)
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.equal(baked.info.width, columns * tileSize);
  assert.equal(baked.info.height, rows * tileSize);
  assert.equal(baked.info.channels, 1);

  const floor = shadowFloor();
  const { shadowOffset, position: ground } = floor.geometry.attributes;
  const head = mesh.skeleton.getBoneByName("Head")!;
  // Isolate one bone before the idle animation starts. Convert the inverse
  // UV lookup back to a displacement in metres on the XZ plane.
  const headShift = () => {
    floor.update(mesh);
    const peak = new Vector2();
    const delta = new Vector2();
    for (let i = 0; i < shadowOffset.count; i++) {
      delta.set(-shadowOffset.getX(i), shadowOffset.getY(i)).multiplyScalar(floor.geometry.parameters.width);
      if (Math.hypot(ground.getX(i), ground.getY(i)) < 1.5)
        assert(delta.length() < 1e-6, id + " head motion shifted the lower shadow");
      if (delta.lengthSq() > peak.lengthSq()) peak.copy(delta);
    }
    return peak;
  };

  // The last tile interpolates back to the first. Check a fresh trace
  // at both ends of that seam and at a side view against the shipped file.
  for (const step of [0, tileCount / 4, tileCount - 1]) {
    mesh.rotation.y = (step * Math.PI * 2) / tileCount;
    const shadow = traceWindowShadow(mesh);
    const x = (step % columns) * tileSize,
      y = Math.floor(step / columns) * tileSize;
    let delta = 0;
    for (let row = 0; row < tileSize; row++)
      for (let col = 0; col < tileSize; col++) {
        const stored = baked.data[(row + y) * baked.info.width + x + col];
        const ray = shadow.image.data![4 * (row * tileSize + col) + 3];
        delta += Math.abs(stored - ray);
      }
    assert(delta / tileSize ** 2 < 0.05, id + " stale shadow tile " + step);
    shadow.dispose();

    assert(headShift().length() < 1e-6, id + " turning displaced the bind pose");
    const yaw = mesh.rotation.y;
    const height = head.getWorldPosition(new Vector3()).y;
    const magnification = windowLight[1] / (windowLight[1] - height);
    head.position.x += 10;
    const expected = new Vector2(Math.cos(yaw), -Math.sin(yaw)).multiplyScalar(10 * mesh.scale.x * magnification);
    assert(headShift().distanceTo(expected) < 0.003, id + " incorrectly scaled or rotated head shadow");
    head.position.x -= 10;
    head.position.y += 10;
    const lift = headShift();
    assert(lift.x > 0 && lift.y > 0, id + " raising the head should project away from the window");
    head.position.y -= 10;
  }
  mesh.rotation.y = 0;
  const { projections, liningUV, facet } = mesh.geometry.attributes;
  // Bounds of the crescent and ruby in the profile paintings. Profile
  // samples on either shoulder must use the lining or miss the clasp.
  const clasp = id === "greyfang" ? [691, 704, 181, 198] : id === "redtusk" ? [645, 658, 201, 218] : null;
  assert.equal(liningUV.itemSize, 2);
  assert.equal(liningUV.count, position.count);
  assert.equal(projections.count, position.count);
  assert(position.count >= 18000, id + " low-detail geometry");
  const used = new Set<number>();
  const rest: Vector3[] = [];
  mesh.updateMatrixWorld(true);
  for (let i = 0; i < position.count; i++) {
    assert(liningUV.getX(i) >= 0 && liningUV.getX(i) <= 1, id + " lining outside texture sheet");
    assert(liningUV.getY(i) >= 0 && liningUV.getY(i) <= 1, id + " invalid cuff blend");
    if (clasp && Math.abs(position.getX(i)) > 40 && facet.getW(i) < 1) {
      const [left, right, top, bottom] = clasp;
      const x = projections.getY(i) * sheet.width!;
      const y = (1 - projections.getW(i)) * sheet.height!;
      assert(x < left || x > right || y < top || y > bottom, id + " clasp repeated on shoulder");
    }
    let total = 0;
    for (let j = 0; j < 4; j++) {
      const uv = projections.getComponent(i, j);
      assert(uv >= 0 && uv <= 1, id + " outside texture sheet");
      const weight = skinWeight.getComponent(i, j);
      const index = skinIndex.getComponent(i, j);
      assert(weight >= 0 && bones[index]);
      if (weight > 0) used.add(index);
      total += weight;
    }
    assert(Math.abs(total - 1) < 1e-5);
    rest.push(mesh.getVertexPosition(i, new Vector3()));
  }
  assert.equal(rig.soles.length, 2);
  assert(Math.abs(Math.min(...rest.map((v) => v.y))) < 1e-6, id + " must touch the floor");
  for (const sole of rig.soles) {
    const points = rest.filter((v) => Math.abs(v.y) < 1e-6 && Math.sign(v.x) === Math.sign(sole.x));
    assert(points.length >= 32, id + " missing sole");
    for (const v of points) {
      const radius = Math.hypot((v.x - sole.x) / sole.width, (v.z - sole.z) / sole.length);
      assert(Math.abs(radius - 0.5) < 1e-5, id + " contact shadow misaligned");
    }
  }
  assert.equal(used.size, bones.length);
  assert(bones.length >= 54);
  assert.equal(new Set(bones.map((b) => b.name)).size, bones.length);
  if (magic.includes(id)) checkSpell(id, rig);
  else assert(!mesh.getObjectByName("Spell light"), id + " gained spell effects");
  checkActions(appearances.find(a=>a.id===id)!,rig);
  if (id === "gravehand" || id === "palesaint") {
    const bone = (name: string) => {
      const found = mesh.skeleton.getBoneByName(name);
      assert(found, id + " missing " + name);
      return found;
    };
    const hands = id === "gravehand" ? ["LeftHand"] : ["LeftHand", "RightHand", "LowerLeftHand", "LowerRightHand"];
    for (const hand of hands) {
      for (let i = 0; i < 5; i++) {
        const finger = bone(hand + "Finger" + i);
        const tip = bone(hand + "Tip" + i);
        assert.equal(finger.parent, bone(hand));
        assert.equal(tip.parent?.parent, finger);
        assert(tip.position.length() > 1, tip.name + " shares its knuckle pivot");
      }
    }
    if (id === "gravehand") {
      assert(bone("UpperLid").rotation.x === 0, "The still portrait keeps the eye open");
      assert.equal(bone("ShoulderEye").parent, bone("ShoulderSocket"));
      for (const t of [0, 1.4, 3.75, 5.6]) {
        rig.animate(t);
        for (const strand of ["Ichor0", "Ichor5", "ClawDrip1", "ClawDrip3"]) {
          const top = bone(strand).getWorldPosition(new Vector3());
          const bead = bone(strand + "Bead").getWorldPosition(new Vector3());
          assert(bead.y < top.y && Math.hypot(bead.x - top.x, bead.z - top.z) < 1e-6, strand + " lost vertical");
        }
      }
    } else {
      // The outside of the bent knee doubles back before reaching the
      // ankle. Check the actual skinned limb, excluding the hanging claws.
      const shin = bones.indexOf(bone("LeftShin"));
      const extent = (height: number) => {
        const points = rest.filter((v, i) => Math.abs(v.y - height) < 8 &&
          (skinIndex.getX(i) === shin || skinIndex.getY(i) === shin));
        assert(points.length, "Missing crooked leg section");
        return Math.max(...points.map(v => v.x));
      };
      assert(extent(365) - extent(295) > 55 && extent(235) - extent(295) > 24, "Lost the double bend");
    }
    // With an orthographic camera the greatest possible horizontal reach
    // through a full turn is the distance to the vertical rotation axis.
    const point = new Vector3();
    const maxReach = 490 / portraitFrame(id).full;
    for (const t of [0, 1.5, 3.25, 5, 7.75, 9.5]) {
      rig.animate(t);
      mesh.updateMatrixWorld(true);
      for (let i = 0; i < position.count; i++) {
        mesh.getVertexPosition(i, point);
        assert(Math.hypot(point.x, point.z) < maxReach, id + " gets clipped when turned");
      }
    }
  }
  checkIdle(id, rig);
  rig.animate(1);
  mesh.updateMatrixWorld(true);
  let moving = 0;
  rest.forEach((v, i) => {
    const distance = v.distanceTo(mesh.getVertexPosition(i, new Vector3()));
    assert(Number.isFinite(distance));
    if (v.y < 4) assert(distance < 0.001, id + " feet slipped");
    if (distance > 0.01) moving++;
  });
  assert(moving > rest.length / 2, id + " lost idle motion");
  console.log(id, bones.length, "joints,", position.count, "weighted vertices");
  const shadow = traceWindowShadow(mesh);
  const alpha = shadow.image.data!.filter((_, i) => i % 4 === 3);
  assert(alpha.some((a) => a > 150) && alpha.some((a) => a > 0 && a < 150), id + " missing core or penumbra");
  const size = shadow.image.width;
  for (const sole of rig.soles) {
    const x = Math.floor(((3 + sole.x * mesh.scale.x) * size) / 6);
    const y = Math.floor(((3 - sole.z * mesh.scale.x) * size) / 6);
    assert(alpha[y * size + x] > 150, id + " missing contact");
  }
  mesh.rotation.y = 1.25;
  const turned = traceWindowShadow(mesh);
  assert.notDeepEqual(shadow.image.data, turned.image.data);
  // At the last-to-first tile blend, returning to the reduced-motion pose
  // should reproduce the same field even after a whole revolution.
  mesh.rotation.y = -Math.PI / tileCount;
  rig.animate(0);
  floor.update(mesh);
  const still = shadowOffset.array.slice();
  rig.animate(2.93);
  floor.update(mesh);
  assert(shadowOffset.array.some((v, i) => Math.abs(v - still[i]) > 0.001), id + " shadow lost idle motion");
  mesh.rotation.y += 2 * Math.PI;
  rig.animate(0);
  floor.update(mesh);
  assert(shadowOffset.array.every((v, i) => Math.abs(v - still[i]) < 1e-7), id + " shadow drift at turn seam");
  floor.geometry.dispose();
  turned.dispose();
  shadow.dispose();
  rig.dispose();
  assert(mesh.children.every(child => child.type === "Bone"),
    id + " left an effect attached after a figure change");
}

assert.equal(new Set(wardrobe.map(x=>x.id)).size,43);
assert.equal(new Set(wardrobe.map(x=>x.name)).size,43);
assert.equal(wardrobe.length,43);
for(const look of wardrobe){
  assert.equal(hunterLook("warden",look.id)?.id,look.id);
  assert.equal(hunterArt(look.id),"/world/"+look.id+".webp");
  assert.equal(hunterAtlas(look.id),"/world/hunters/"+look.id+".webp");
  for(const url of [hunterArt(look.id),hunterAtlas(look.id),"/world/hunters/"+baseFigure(look.id)+"-shadow.webp"]){
    const meta=await sharp("public"+url).metadata();
    assert(meta.width && meta.height);
  }
  const rig=buildHunter(look.id,new Texture());
  assert(rig.mesh.geometry.attributes.position.count>1000);
  rig.dispose();
}
assert.equal(hunterLook("warden","bellknight")?.id,"stalker-watch");
assert.equal(hunterArt("warden-watch"),"/world/stalker-watch.webp");
