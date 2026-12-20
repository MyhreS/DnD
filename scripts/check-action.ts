import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { Bone, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, PointLight, Vector3 } from "three";
import { actionClock, duration } from "../src/world/actionClock";
import { actionIcons } from "../src/world/actionIcons";
import { hunterLooks, portraitFrame } from "../src/world/hunterArt";
import clips from "../src/world/motion/actions.json";
import type { buildHunter } from "../src/world/rig";

export function checkPlayback() {
  const clock = actionClock();
  assert(!clock.request(0));
  clock.reset(3);
  assert(!clock.request(-1) && !clock.request(1.5) && !clock.request(3));
  let now = 300;
  assert.equal(clock.age(now), -1);
  now += 1800;
  for (const i of [0, 1, 2, 0]) {
    assert.equal(clock.age(now), 0);
    assert.equal(clock.index, i);
    now += duration * 1000 + 1;
    assert.equal(clock.age(now), -1);
    now += 16000;
  }
  assert(clock.request(2));
  assert.equal(clock.age(now), 0);
  assert.equal(clock.age(now + 1125), 1.125);
  assert(clock.request(2));
  assert.equal(clock.age(now + 1160), 0);
  assert(clock.request(1));
  assert.equal(clock.age(now + 1190), 0);
  assert.equal(clock.index, 1);
  clock.reset();
  assert.equal(clock.age(now + 1220), -1);
  assert.equal(clock.index, 0);
  clock.reset(0);
  assert(!clock.request(0));
  assert.equal(clock.age(now + 100000), -1);
  const mages = hunterLooks.filter(look => look.magic);
  assert.deepEqual(Object.keys(clips).sort(), mages.map(look => look.id).sort());
  const actions = mages.flatMap(look => look.actions!);
  assert.equal(new Set(actions.map(a => a.move)).size, actions.length);
  for (const action of actions) assert(actionIcons[action.icon ?? action.move], action.name + " has no icon");
}

export function checkActions(look: typeof hunterLooks[number], rig: ReturnType<typeof buildHunter>) {
  const { id, actions } = look;
  const { mesh } = rig;
  const light = mesh.getObjectByName("Spell light");
  if (!look.magic) {
    assert(!actions, id + " should have no actions");
    assert(!light);
    const pose = () => {
      mesh.updateMatrixWorld(true);
      return mesh.skeleton.bones.flatMap(b => b.matrixWorld.elements);
    };
    for (const age of [-1, 0, .7, 2.25, 4.5, 21]) {
      rig.animate(6 + age);
      const idle = pose();
      for (const slot of [0, 1, 2]) {
        rig.animate(6 + age, age, slot);
        assert.deepEqual(pose(), idle, id + " responded to a mage action");
        mesh.traverse(child => assert(child === mesh || child instanceof Bone, id + " attached an unexpected model"));
      }
    }
    rig.animate(0);
    return;
  }
  assert(actions && actions.length === 3);
  assert.equal(new Set(actions.map(a => a.name)).size, 3);
  assert(light instanceof Mesh && light.geometry instanceof InstancedBufferGeometry);
  const geometry = light.geometry as InstancedBufferGeometry;
  // No animation may attach a second model to a hand, any other joint,
  // or the character root. Only these specific spells add visible effects.
  const spells: Record<string, string[]> = {
    stormbinder: ["Engraved seal", "Summoning circle"],
    cinder: ["Phoenix"],
    moonveil: ["Engraved seal", "Eclipse", "Lunar orbit", "Moon phases", "Summoning circle"],
    mothwitch: ["Luna moths"],
    frostthorn: ["Frost crystals"],
    bonecaller: ["Wandering souls", "Summoning circle"],
  };
  const allowed = new Set(["Spell light", ...spells[id]]);
  const entry = clips[id as keyof typeof clips];
  assert(existsSync(new URL(`../art-src/motion/figures/${id}.blend`, import.meta.url)), id + " has no editable scene");
  assert.deepEqual(Object.keys(entry).sort(), actions.map(a => a.move).sort());
  const radius = 500 / portraitFrame(id).full;
  const p = new Vector3(), inverse = new Matrix4();
  const sample = (index: number, age: number) => {
    rig.animate(5.4, age, index);
    mesh.updateMatrixWorld(true);
    inverse.copy(mesh.matrixWorld).invert();
    mesh.traverse(child => {
      if (child === mesh || child instanceof Bone || child instanceof PointLight) return;
      assert(child instanceof Mesh && allowed.has(child.name), id + " attached an unexpected model " + child.name);
      if (child instanceof InstancedMesh && child.visible) {
        assert(child.count <= child.instanceMatrix.count, id + " too many instances");
        for (let i=0; i<child.count*16; i++) assert(Number.isFinite(child.instanceMatrix.array[i]));
      }
    });
  };
  const bones = mesh.skeleton.bones;
  const pose = () => [...bones.flatMap(b => b.matrix.elements.map(n => n === 0 ? 0 : n)), ...(mesh.morphTargetInfluences ?? [])];
  const point = (joint: string) => new Vector3()
    .setFromMatrixPosition(mesh.skeleton.getBoneByName(joint)!.matrixWorld).applyMatrix4(inverse);
  const visible = () => mesh.children.filter(c => c.visible && c instanceof Mesh && c !== light)
    .map(c => ({
      name: c.name, matrix: c.matrix.toArray(),
      parts: c instanceof InstancedMesh ? c.instanceMatrix.array.slice(0, c.count * 16) : undefined,
    }));
  sample(0, -1);
  const rest = pose(), idle = geometry.instanceCount;
  const ankles = ["LeftFoot", "RightFoot"].map(point);
  const peaks: number[][] = [];
  for (const [i, { name }] of actions.entries()) {
    let max = idle;
    for (let step=0; step<=36; step++) {
      const age = step * duration / 36;
      sample(i,age);
      const held = age >= 1.69 && age <= 2.81;
      const { start, finish, tint } = geometry.attributes;
      const n = geometry.instanceCount;
      max = Math.max(max,n);
      assert(n < start.count, name + " overflowed the particle budget");
      if (held) assert(n > idle || visible().length, name + " ended early");
      for (let k=0; k<n; k++) for (const attr of [start,finish,tint]) {
        p.fromBufferAttribute(attr,k);
        assert(Number.isFinite(p.lengthSq()) && attr.getW(k) > 0, name + " invalid light stroke");
      }
      for (const [j, joint] of ["LeftFoot", "RightFoot"].entries()) {
        assert(point(joint).distanceTo(ankles[j]) < .001, name + " shifted a foot");
      }
      for (const bone of bones) {
        const pos = point(bone.name);
        assert(Math.hypot(pos.x, pos.z) < radius, name + " clips " + bone.name + " when turned");
      }
    }
    assert(max > idle, name + " lacks a visible spell");
    sample(i,duration/2);
    const peak = pose();
    assert.notDeepEqual(peak,rest,name + " is motionless");
    assert(peak.every(Number.isFinite),name + " contains an invalid transform");
    for (const other of peaks) assert.notDeepEqual(peak,other,name + " duplicates another pose");
    peaks.push(peak);
    const effects = visible(), next = (i+1) % actions.length;
    sample(next, 1.6);
    const first = visible(), firstPose = pose();
    sample(next, 1.6);
    assert.deepEqual(visible(),first,actions[next].name + " changed on an identical frame");
    assert.deepEqual(pose(),firstPose,actions[next].name + " drifted on an identical frame");
    sample(i,duration/2);
    assert.deepEqual(visible(),effects,name + " left an effect active");
    assert.deepEqual(pose(),peak,name + " drifted on replay");
    sample(i,-1);
    assert.deepEqual(visible(),[],name + " left an effect behind");
    assert.equal(geometry.instanceCount,idle);
    assert.deepEqual(pose(),rest,name + " never returned to rest");
  }
}
