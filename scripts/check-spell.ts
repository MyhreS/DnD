import assert from "node:assert/strict";
import { InstancedBufferGeometry, InstancedMesh, Mesh, Vector3 } from "three";
import type { buildHunter } from "../src/world/rig";
import { duration } from "../src/world/actionClock";
import { spellPhase } from "../src/world/magic/gesture";
import { portraitFrame } from "../src/world/hunterArt";

export function checkSpell(id: string, rig: ReturnType<typeof buildHunter>) {
  const { mesh } = rig;
  const light = mesh.getObjectByName("Spell light");
  assert(light instanceof Mesh && light.geometry instanceof InstancedBufferGeometry);
  const { geometry } = light;
  const summons: Record<string, string> = {
    stormbinder: "Engraved seal", cinder: "Phoenix",
    mothwitch: "Luna moths", moonveil: "Eclipse", frostthorn: "Frost crystals", bonecaller: "Wandering souls",
  };
  const summoned = summons[id];
  const object = summoned ? mesh.getObjectByName(summoned) : null;
  if (summoned) assert(object && !object.visible, id + " summoned before casting");
  const palm = mesh.skeleton.getBoneByName("RightHand")!;
  const point = new Vector3();
  const tick = (age = -1) => {
    rig.animate(5.78, 1, age);
    mesh.updateMatrixWorld(true);
    return mesh.worldToLocal(palm.getWorldPosition(new Vector3()));
  };
  const rest = tick();
  const idle = geometry.instanceCount;
  assert(idle > 0, id + " no idle magic");
  const bind = mesh.skeleton.bones.map(bone => bone.matrixWorld.clone());
  let peak = 0, reach = 0;
  let previousPhase = -1;
  for (let step = 0; step <= 48; step++) {
    const version = object instanceof InstancedMesh ? object.instanceMatrix.version : 0;
    const elapsed = step * duration / 48;
    const wrist = tick(elapsed);
    const phase = spellPhase(elapsed);
    assert(phase > previousPhase, id + " stalled or reversed in the held pose");
    previousPhase = phase;
    if (elapsed >= 1.65 && elapsed <= 2.85) {
      assert(object?.visible, id + " ended its spell early");
      assert(wrist.y - rest.y > 120, id + " dropped the casting hand early");
    }
    if (object instanceof InstancedMesh && object.visible) {
      assert(object.instanceMatrix.version > version, id + " summon froze on its first frame");
      assert(object.count > 0 && object.count <= object.instanceMatrix.count, id + " invalid summon count");
    }
    reach = Math.max(reach, wrist.y - rest.y);
    const n = geometry.instanceCount;
    peak = Math.max(peak, n);
    const { start, finish, tint } = geometry.attributes;
    assert(n > 0 && n < start.count, id + " overflowed particle budget");
    for (let i = 0; i < n; i++) {
      for (const data of [start, finish, tint]) {
        point.fromBufferAttribute(data, i);
        assert(Number.isFinite(point.lengthSq()) && data.getW(i) > 0, id + " invalid light segment");
      }
    }
    const limit = 500 / portraitFrame(id).full;
    for (const bone of mesh.skeleton.bones) {
      mesh.worldToLocal(bone.getWorldPosition(point));
      assert(Math.hypot(point.x, point.z) < limit, id + " clips " + bone.name);
    }
    if (step % 6 === 0) {
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, point);
        assert(Math.hypot(point.x, point.z) < limit, id + " leaves the frame when turned");
        assert(point.y >= -.05, id + " sank below the floor");
      }
    }
  }
  assert(reach > 180 && peak > idle, id + " missing the raised hand or release");
  tick();
  if (summoned) assert(!object?.visible, id + " summon was left behind");
  mesh.skeleton.bones.forEach((bone, i) => assert(bone.matrixWorld.equals(bind[i]), id + " drifted on " + bone.name));
  assert.equal(geometry.instanceCount, idle);
  assert.equal(tick(duration + 1).distanceTo(rest), 0, id + " stuck casting");
}
