import * as T from "three";
import { ease, envelope } from "../magic/gesture";
import type { Radiance } from "../magic/radiance";
import type { raptor } from "../magic/raptor";
import { brass, carving, gilt, leather, steel, type Equipment } from "./carving";
import type { Pose } from "./pose";
import { gold, motes, spray } from "./trails";

const p = new T.Vector3(), q = new T.Vector3(), nock = new T.Vector3(), aim = new T.Vector3();
const forward = new T.Vector3(1, 0, 0);

function recurve() {
  const c = carving();
  c.shaft(9, -38, 38, leather);
  for (const s of [-1,1]) {
    c.cord([[0, s*34, 0], [9, s*92, 0], [-9, s*146, 0], [-42, s*182, 0], [-40, s*211, 0]], 8, 0x874021);
    c.cord([[1, s*31, 7], [9, s*92, 7], [-9, s*146, 7], [-42, s*182, 7], [-40, s*211, 7]], 2.5, gilt);
    c.bead(-40, s*211, 0, 9, brass);
    c.bead(0, s*39, 0, 13, brass);
    c.panel([[0,32*s], [28,90*s], [5,71*s]], gilt, 5);
  }
  return c.finish();
}

function arrow() {
  const c = carving();
  c.add(new T.CylinderGeometry(3.8, 3.8, 297, 8).rotateZ(Math.PI/2), 0xd39753, 148);
  c.panel([[286,0],[278,13],[326,0],[278,-13]], steel, 5);
  for (const s of [-1,1]) {
    c.panel([[6,0],[1,s*15],[41,s*12],[66,0]], 0xdeb773, 3);
    c.panel([[7,0],[17,s*13],[26,s*13],[20,0]], 0x8c2923, 2, 3);
  }
  return c.finish();
}

// The bow follows the forward hand. Its two string segments meet at the
// drawing hand until release. An arrow leaves along that same 3D line.
export function archery(kit: Equipment, fx: Radiance, actor: Pose, move: string, age: number) {
  const size = envelope(age, .24, .84, 3.34, 4.06);
  const fire = move === "loose" ? ease(age, 2.27, 2.74) : 0;
  const draw = envelope(age, .42, 1.23, 3.06, 3.77) * (1 - ease(fire, 0, .34));
  const { right, left } = actor;
  const bow = kit.show("Recurve", recurve, left, size);
  bow.rotation.z = move === "draw" ? -.24 * draw : .13 * draw;
  bow.rotation.y = -.62;
  nock.set(-42 * size, 0, 0).applyQuaternion(bow.quaternion).add(left).lerp(right, draw);
  for (const s of [-1,1]) {
    p.set(-40, s*211, 0).multiplyScalar(size).applyQuaternion(bow.quaternion).add(left);
    fx.thread(p, nock, 3.3, 0xffebd1, .69 * size);
  }
  aim.subVectors(left, right).normalize();
  p.copy(right).addScaledVector(aim, fire * 695);
  const shaft = kit.show("Arrow", arrow, p, draw + fire * (1 - draw));
  shaft.scale.multiplyScalar(1 - ease(fire, .7, 1));
  shaft.visible = shaft.scale.x > .003;
  shaft.quaternion.setFromUnitVectors(forward, aim);
  q.copy(p).addScaledVector(aim, 315);
  fx.star(q, 58, gold, draw * .89);
  fx.thread(p, q, 6, 0xffd470, .22 * draw + .64 * fire * (1 - fire));
  if (fire) {
    fx.thread(left, q, 12, gold, (1 - fire) * .52, 3);
    spray(fx, left, age - 2.26, gold, .84, 163);
  }
}

export function flight(companion: ReturnType<typeof raptor>, fx: Radiance, actor: Pose,
  move: string, t: number, age: number) {
  const { bird } = companion;
  const raven = move === "raven", returning = move === "falcon";
  const size = envelope(age, .3, .93, 3.46, 4.15);
  const approach = 1 - ease(age, .42, 1.92);
  const takeoff = ease(age, 1.61, 3.68);
  const u = raven ? ease(age, .4, 4.08) : returning ? approach : takeoff;
  const flutter = raven ? 1 : ease(u, 0, .18);
  const beat = .5 * Math.sin(7.8*t) + .5;
  companion.fly(t, (.78 + .16 * flutter) * size, flutter);
  if (!bird.visible) return;
  bird.position.copy(actor.left);
  bird.position.y += 46 + 4 * Math.sin(3*t);
  if (raven) {
    const a = Math.PI * (1.31 * u - .17);
    bird.position.set(185*Math.cos(a), 647 + 92*Math.sin(a) - 27*beat, 224 + 141*Math.sin(a));
    bird.rotation.set(.16 + .24 * beat, -.43 - .24 * Math.sin(a), -.25 * Math.cos(a));
  } else {
    bird.position.x -= (returning ? 325 : 317) * u;
    bird.position.y += u * (returning ? 164 : 219) - (returning ? 147 : 201) * Math.sin(u * Math.PI) - 29 * flutter * beat;
    bird.position.z += 69 * Math.sin(u * Math.PI) + (returning ? -113 : 98) * u;
    bird.rotation.set(.11 + flutter * (.08 + .21 * beat), -.86 + (returning ? 1.28 : .43) * flutter,
      .26 * Math.sin(u * Math.PI) + .09 * Math.sin(t*3) * (1 - flutter));
  }
  const colour = raven ? 0xb5cdff : gold;
  p.copy(bird.position);
  p.y -= 21;
  fx.glow(p, 138, colour, .19 * size);
  motes(fx, p, t, 116, 151, colour, size * (.39 + .45 * flutter), 18);
  if (!returning) spray(fx, actor.left, age - 1.67, colour, .88, 228, 23);
}
