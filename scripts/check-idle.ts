import assert from "node:assert/strict";
import { Vector3 } from "three";
import { idleClock } from "../src/world/motion/idle";
import type { buildHunter } from "../src/world/rig";

// Local transforms distinguish a moving joint from one merely carried by
// the torso. Measure foot contact instead in world space, through a turn.
export function checkIdle(id: string, rig: ReturnType<typeof buildHunter>) {
  const { mesh } = rig;
  const joint = (name: string) => {
    const bone = mesh.skeleton.getBoneByName(name);
    assert(bone, id + " missing " + name);
    return bone;
  };
  const hip = joint("Hips"), chest = joint("Chest"), head = joint("Head");
  const left = joint("LeftShin"), right = joint("RightShin");
  const hem = joint("Hem");
  const fingers = mesh.skeleton.bones.filter(b => /^(Left|Right)(Hand)?Finger1$/.test(b.name));
  assert.equal(fingers.length, 2);
  const moving = ["LeftClavicle", "LeftUpperArm", "LeftForearm", "LeftHand", "Train", "Hem",
    "LeftShin", "RightShin", "LeftFoot", "RightFoot",
    ...mesh.skeleton.bones.map(b => b.name).filter(name =>
      /Braid|Plait|Curl|Hair|Forelock|Hood|Scarf|Plume|Capelet|VeilHem|Sash/.test(name))];
  const bones = moving.map(joint);
  const sample = (seconds: number, clock?: ReturnType<typeof idleClock>) => {
    rig.animate(seconds, -1, 0, clock);
    mesh.updateMatrixWorld(true);
  };
  const pose = () => mesh.skeleton.bones.flatMap(b => b.matrix.elements);
  mesh.rotation.y = 1.3;
  sample(0);
  const still = pose();
  const planted = ["LeftFoot", "LeftToe", "RightFoot", "RightToe"].map(name => {
    const bone = joint(name);
    return { bone, position: new Vector3().setFromMatrixPosition(bone.matrixWorld) };
  });
  const point = new Vector3();
  const first = idleClock("first/" + id), other = idleClock("second/" + id);
  sample(1, first);
  const initial = pose();
  const rotations = bones.map(b => b.quaternion.clone());
  const moved = new Set<string>();
  const flexes: number[] = [];
  let curled = false;
  let rise = 0, fall = 0, lean = 0, glance = 0;
  for (let i = 1; i <= 180; i++) {
    sample(0.25 * i, first);
    rise = Math.max(rise, chest.position.y - 103);
    fall = Math.min(fall, chest.position.y - 103);
    lean = Math.max(lean, Math.abs(hip.position.x));
    glance = Math.max(glance, Math.abs(head.rotation.y));
    assert((right.rotation.x - left.rotation.x) * hip.position.x >= 0, id + " flexed the loaded knee");
    assert(Math.abs(hem.rotation.z) <= 0.026, id + " hem swept too far");
    const flex = fingers.some(b => Math.abs(b.rotation.z) > (b.name.includes("Hand") ? 0.017 : 0.075));
    if (flex && !curled) flexes.push(i * 0.25);
    curled = flex;
    for (const { bone, position } of planted) {
      point.setFromMatrixPosition(bone.matrixWorld);
      assert(point.distanceTo(position) < 1e-7, id + " slipped at " + bone.name);
    }
    bones.forEach((bone, j) => {
      if (bone.quaternion.angleTo(rotations[j]) > 0.003) moved.add(bone.name);
    });
  }
  assert(rise > 1.7 && rise <= 1.81 && fall < -1.7 && fall >= -1.81, id + " lost gentle breathing");
  assert(lean > 5 && lean < 8, id + " weight transfer outside the stance");
  assert(glance > 0.045 && glance < 0.12, id + " missing or excessive glance");
  assert(flexes.length >= 2, id + " fingers never settled into a second flex");
  for (let i = 1; i < flexes.length; i++) {
    const gap = flexes[i] - flexes[i - 1];
    assert(gap >= 10 && gap <= 20, id + " hand flex timing out of range");
  }
  for (const name of moving) assert(moved.has(name), id + " frozen " + name);
  sample(1, other);
  assert.notDeepEqual(pose(), initial, id + " different hunters moved in sync");
  sample(1, idleClock("first/" + id));
  assert.deepEqual(pose(), initial, id + " idle drifted on replay");
  sample(0, other);
  assert.deepEqual(pose(), still, id + " reduced motion left a joint posed");
  mesh.rotation.y = 0;
}
