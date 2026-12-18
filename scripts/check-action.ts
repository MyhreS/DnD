import assert from "node:assert/strict";
import { InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, OrthographicCamera, Vector3 } from "three";
import { actionClock, duration } from "../src/world/actionClock";
import { actionFrame } from "../src/world/actionFrame";
import { actionIcons } from "../src/world/actionIcons";
import { hunterLooks, portraitFrame } from "../src/world/hunterArt";
import { weapon } from "../src/world/moves/armoury";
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
  const actions = hunterLooks.flatMap(look => look.actions);
  assert.equal(new Set(actions.map(a => a.move)).size, actions.length);
  for (const action of actions) assert(actionIcons[action.icon ?? action.move], action.name + " has no icon");
}

export function checkActions(look: typeof hunterLooks[number], rig: ReturnType<typeof buildHunter>) {
  const { id, actions } = look;
  const { mesh } = rig;
  assert.equal(actions.length, 3);
  assert.equal(new Set(actions.map(a => a.name)).size, 3);
  const light = mesh.getObjectByName(look.magic ? "Spell light" : "Action light");
  assert(light instanceof Mesh && light.geometry instanceof InstancedBufferGeometry);
  const { geometry } = light;
  const { start, finish, tint } = geometry.attributes;
  const camera = new OrthographicCamera();
  const frame = actionFrame(camera);
  const { full } = portraitFrame(id);
  frame.size(256, 610, .5, 536.8, 256*full);
  const p = new Vector3(), inverse = new Matrix4(), angles = [0, 1.14, Math.PI/2, -1.14];
  const sample = (index: number, age: number) => {
    rig.animate(5.4, 1, age, index);
    mesh.updateMatrixWorld(true);
    inverse.copy(mesh.matrixWorld).invert();
  };
  const bones = mesh.skeleton.bones;
  const pose = () => bones.flatMap(b => b.matrix.elements);
  const propsInUse = () => mesh.children.filter(c => c.visible && c instanceof Mesh && c !== light);
  const visible = () => propsInUse().map(c => ({
    name: c.name,
    matrix: c.matrix.toArray(),
    parts: c instanceof InstancedMesh ? c.instanceMatrix.array.slice(0, c.count * 16) : undefined,
  }));
  sample(0, -1);
  const rest = pose(), idle = geometry.instanceCount;
  if (!look.magic) assert.equal(idle, 0);
  // Start with the axe, opposite to the idle sequence. Check the actual
  // geometry, since a new pose can still be holding the previous weapon.
  if (id === "ironwright") {
    for (const move of ["molten", "sparks", "molten"]) {
      sample(actions.findIndex(a => a.move === move), duration / 2);
      const props = propsInUse();
      assert.equal(props.length, 1);
      const held = props[0];
      assert(held instanceof Mesh);
      const expected = weapon(move);
      assert.deepEqual(held.geometry.attributes.position.array, expected.attributes.position.array,
        move + " held the wrong weapon");
      expected.dispose();
    }
  }
  const peaks = [];
  for (const [i, { name, move }] of actions.entries()) {
    let max = idle;
    for (let step=0; step<=24; step++) {
      const elapsed = step * duration / 24;
      sample(i,elapsed);
      const n = geometry.instanceCount;
      max = Math.max(max,n);
      assert(n < start.count, name + " overflowed the particle budget");
      if (elapsed >= 1.69 && elapsed <= 2.81) assert(n > idle || visible().length, name + " ended early");
      for (let k=0; k<n; k++) for (const attr of [start,finish,tint]) {
        p.fromBufferAttribute(attr,k);
        assert(Number.isFinite(p.lengthSq()) && attr.getW(k) > 0, name + " has an invalid light stroke");
      }
      for (const child of mesh.children) {
        if (child instanceof InstancedMesh && child.visible) {
          assert(child.count <= child.instanceMatrix.count, name + " too many instances");
          for (let j=0; j<child.count*16; j++) assert(Number.isFinite(child.instanceMatrix.array[j]), name + " invalid pose");
        }
      }
      if (elapsed < .9 || elapsed > 3.55) continue;
      for (const a of angles) {
        frame.compose(move,elapsed,a);
        for (const bone of bones) {
          p.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(inverse);
          const x = (p.x*Math.cos(a) + p.z*Math.sin(a)) * .00225;
          assert(x > camera.left && x < camera.right, name + " clips " + bone.name + " at " + a);
        }
      }
    }
    assert(max > idle, name + " lacks a visible effect");
    sample(i,duration/2);
    const peak = pose();
    assert.notDeepEqual(peak,rest,name + " is motionless");
    for (const other of peaks) assert.notDeepEqual(peak,other,name + " duplicates another pose");
    peaks.push(peak);
    const props = visible();
    // Switch mid-gesture, then replay at a fixed time. No old weapon,
    // summoned creature or lingering transform should survive the switch.
    const next = (i + 1) % actions.length;
    sample(next, 1.6);
    const first = visible();
    sample(next, 1.6);
    assert.deepEqual(visible(), first, actions[next].name + " changed on an identical frame");
    sample(i,duration/2);
    assert.deepEqual(visible(),props,name + " left another action visible");
    assert.deepEqual(pose(),peak,name + " drifted on replay");
    sample(i,-1);
    assert.deepEqual(visible(),[],name + " left a prop behind");
    assert.equal(geometry.instanceCount,idle);
    assert.deepEqual(pose(),rest,name + " never returned to rest");
  }
}
