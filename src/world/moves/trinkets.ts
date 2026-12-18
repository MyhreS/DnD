import * as T from "three";
import { ease, envelope } from "../magic/gesture";
import type { Radiance } from "../magic/radiance";
import { carving, type Equipment } from "./carving";
import type { Pose } from "./pose";
import { compass, crescent, crown, fanSlat, flower, needle, spyglass, stem } from "./regalia";
import { blood, circle, frost, gold, motes, spray, tau } from "./trails";

const p = new T.Vector3(), q = new T.Vector3(), centre = new T.Vector3();
const part = new T.Object3D();

function petal() {
  const c = carving();
  c.add(new T.SphereGeometry(1,8,5).scale(8,14,3), 0xf92e4d);
  return c.finish();
}

function petals(kit: Equipment, t: number, strength: number) {
  const petals = kit.batch("Rose petals", petal, 47);
  for (let i = 0; i < 47; i++) {
    const u = (t*.35 + i*.416) % 1, a = i*2.4 + t*.83;
    const r = 173 + 67 * Math.sin(8*u + i);
    part.position.set(r * Math.cos(a), 1050 * (1-u), r * Math.sin(a));
    // The fan ribs reuse this transform with a different rotation order.
    part.rotation.set(6*a, 3*t + 4*i, 3*a, "XYZ");
    part.scale.setScalar(strength * (1.1 - .29 * Math.cos(i)) * Math.sin(Math.PI*u));
    part.updateMatrix();
    petals.setMatrixAt(petals.count++, part.matrix);
  }
}

export function insignia(kit: Equipment, fx: Radiance, actor: Pose, move: string, t: number, age: number) {
  const { right, left, sight } = actor;
  const power = envelope(age, .39, 1.09, 3.08, 4.18);
  const bloom = envelope(age, .81, 1.75, 2.81, 3.74);
  if (!power) return;
  if (move === "scout") {
    const glass = kit.show("Spyglass", spyglass, sight, power);
    p.subVectors(right, sight).normalize();
    glass.quaternion.setFromUnitVectors(glass.up, p);
    p.multiplyScalar(156 * power).add(sight);
    fx.glow(p, 52, frost, power * .67);
    fx.star(p, 41, gold, .73 * power);
    return;
  }
  if (move === "north" || move === "tide") {
    const moon = move === "tide";
    const colour = moon ? frost : gold;
    if (moon) centre.lerpVectors(right, left, .5);
    else centre.copy(right);
    centre.y += (moon ? -59 : 46) + 13 * Math.sin(3*t);
    centre.z += 78;
    if (moon) kit.show("Crescent", crescent, centre, power).rotation.z = .39 - .43 * Math.sin(t * 2.2);
    else {
      kit.show("Compass", compass, centre, power).rotation.z = Math.sin(t*1.4) * .18;
      p.copy(centre);
      p.z += 21;
      kit.show("Magnetic needle", needle, p, power).rotation.z =
        -.43 + Math.sin(8 * age) * 5 * (1 - ease(age, .59, 2.76));
    }
    circle(fx, centre, 97, .31, colour, bloom * .7);
    motes(fx, centre, t, 81, 115, colour, bloom);
    fx.glow(centre, 173, colour, power * .45);
    return;
  }
  if (move === "rose" || move === "thorns" || move === "fan" || move === "courtesy") petals(kit, t, power);
  if (move === "rose") {
    const branch = kit.show("Rose stem", stem, right, power);
    branch.rotation.z = .31 * Math.cos(t*1.7);
    centre.set(0, 99 * power, 0).applyQuaternion(branch.quaternion).add(right);
    kit.show("Damask rose", () => flower(false), centre, bloom * 1.12).rotation.set(1.15, t*.66, -.17);
    fx.glow(centre, 139, blood, .64 * bloom);
    motes(fx, centre, t, 65, 129, gold, bloom, 14);
  } else if (move === "fan") {
    const ribs = kit.batch("Garnet fan", fanSlat, 13);
    const flick = ease(age, .88, 1.2) * (1 - ease(age, 3.15, 3.46));
    const angle = .42 + .23 * Math.sin(age * 4.6) * bloom;
    for (let i = -6; i <= 6; i++) {
      part.position.copy(right);
      part.position.z += 8 + i * 1.2;
      part.rotation.set(.23, -.23 + .21*Math.sin(6*age), angle + i*flick*.219, "YXZ");
      part.scale.setScalar(power);
      part.updateMatrix();
      ribs.setMatrixAt(ribs.count++, part.matrix);
      p.set(0, 166, 6).applyMatrix4(part.matrix);
      fx.star(p, 36, gold, flick * (.59 + .4*Math.cos(4*t + i)));
    }
    spray(fx, right, age-1.01, gold, bloom);
  } else if (move === "thorns" || move === "halo") {
    const bone = move === "halo", hue = bone ? gold : blood;
    centre.set(0, (bone ? 893 : 984) + 17 * Math.sin(t*3), bone ? -104 : 15);
    const diadem = kit.show("Diadem " + move, () => crown(move), centre, power);
    if (bone) diadem.rotation.z = t * .38;
    else diadem.rotation.y = t * 1.3;
    circle(fx, centre, bone ? 201 : 125, bone ? .05 : 1.34, hue, bloom * .59);
    fx.glow(centre, 268, hue, bloom * .69);
    motes(fx, centre, t, bone ? 208 : 104, 129, hue, power);
  } else {
    // The sigil follows the palm to the breast, then radiates from it.
    const vow = move === "vow";
    const hue = move === "oath" || vow ? gold : blood;
    const hands = vow ? [right, left, ...actor.lower.map(limb => limb.grip)] : [right];
    for (const hand of hands) {
      centre.copy(hand);
      centre.z += 42;
      fx.star(centre, vow ? 64 : 96, 0xffedd1, (vow ? .71 : .87) * power);
      fx.glow(centre, vow ? 63 : 98, hue, (vow ? .32 : .49) * power);
      circle(fx, centre, (vow ? 36 : 56) + 9*Math.sin(4*age), .03, hue, .71 * bloom);
      for (let j=0; j<4; j++) {
        const a = j * tau / 4 + (move === "salute" ? age : 0);
        p.set(Math.cos(a)*15, Math.sin(a)*15, 0).add(centre);
        q.set(Math.cos(a)*85, Math.sin(a)*(j===3 ? 115 : 85), 0).add(centre);
        if (vow) q.lerp(centre,.44);
        fx.thread(p, q, vow ? 6 : 9, hue, bloom * .74, 1);
      }
      motes(fx, centre, t, 83, 260, hue, bloom, vow ? 7 : 17);
    }
  }
}
