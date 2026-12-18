import * as T from "three";
import { ease, envelope } from "../magic/gesture";
import type { Radiance } from "../magic/radiance";
import { clapper, handbell, shield, weapon } from "./armoury";
import type { Equipment } from "./carving";
import type { Pose } from "./pose";
import { circle, frost, gold, motes, spray, tau } from "./trails";

const p = new T.Vector3(), q = new T.Vector3(), tip = new T.Vector3();
const heat = 0xff702b;
function strike(move: string, age: number) {
  const swing = ease(age, 1.46, 1.98), lower = ease(age, 2.91, 3.98);
  switch (move) {
    case "cleave": return -.24 - 2.06 * swing - .37 * lower;
    case "axe": case "molten": return -.52 - 1.59 * swing - .58 * lower;
    case "sparks": return -.65 - 1.98 * swing;
    case "radiance": return -.72 + 1.19 * swing - .46 * lower;
    case "rapier": return -.23 - 1.18 * swing - .96 * lower;
    case "poison": return -.23 + 1.12 * swing - .62 * lower;
    default: return .44 + .56 * Math.sin(3.7 * age);
  }
}

export function battle(kit: Equipment, fx: Radiance, actor: Pose, move: string, t: number, age: number) {
  const appear = envelope(age, .16, .73, 3.49, 4.23);
  const strength = envelope(age, .35, 1.26, 2.93, 4.15);
  const flash = envelope(age, 1.63, 1.94, 2.14, 2.87);
  const { left, right } = actor;
  if (move === "bell") {
    const beat = Math.sin((age - .38) * 7.3) * strength;
    const bell = kit.show("Sanctum bell", handbell, right, appear);
    bell.rotation.z = beat * .44;
    p.set(0, -62 * appear, 0).applyQuaternion(bell.quaternion).add(right);
    kit.show("Clapper", clapper, p, appear).rotation.z = -.32 * Math.sin((age - .48)*7.3) * strength;
    p.set(0, -137 * appear, 0).applyQuaternion(bell.quaternion).add(right);
    fx.glow(p, 92, gold, .29 * strength);
    for (let i = 0; i < 4; i++) {
      const u = age - .91 - i * .68;
      if (u <= 0 || u > 1.42) continue;
      q.copy(p);
      q.y -= u * 117;
      circle(fx, q, 44 + u * 173, 1.2, gold, strength * (1 - u / 1.42), 7);
      spray(fx, p, u, gold, strength * .76, 120, 12);
    }
    return;
  }
  if (move === "sun" || move === "shield" || move === "forge") {
    const forge = move === "forge", sun = move === "sun";
    const colour = forge ? heat : sun ? gold : frost;
    const guard = kit.show("Shield " + move, () => shield(move), left, appear);
    guard.position.z += 32;
    guard.position.y -= 61;
    guard.rotation.y = .35 - .59 * ease(age, 1, 2);
    guard.rotation.z = .13 * Math.sin(age * 2.9) - .09;
    tip.set(0, 0, 59 * appear).applyQuaternion(guard.quaternion).add(guard.position);
    fx.star(tip, 124, colour, strength * .83);
    fx.glow(tip, 130, colour, .19 * strength);
    if (sun) {
      for (let i = 0; i < 16; i++) {
        const a = t * .57 + i * tau / 16, r = 174 + 46 * (i % 2);
        p.set(Math.sin(a)*48, Math.cos(a)*48, 0).add(tip);
        q.set(Math.sin(a)*r, Math.cos(a)*r, -29).add(tip);
        fx.thread(p, q, 11, colour, strength * .63, 1);
      }
    }
    circle(fx, tip, 158 + 37 * ease(age, 1.32, 2.1), .14, colour, flash * .68);
    spray(fx, tip, age - 1.64, colour, strength, 265, 46);
    if (forge) for (let i = -3; i <= 3; i++) {
      p.set(i * 39, 54 + 73 * Math.cos(.43*i), -42).add(tip);
      fx.flame(p, 41, 97, strength * .82, i);
    }
    return;
  }

  const dual = move === "daggers", hot = move === "molten" || move === "sparks";
  const knife = move === "poison" || dual;
  const colour = hot ? heat : move === "poison" ? 0x9bed50 : move === "radiance" ? gold : frost;
  const length = knife ? 205 : move === "rapier" ? 366 : 318;
  const swing = move === "cleave" || hot || move === "axe";
  for (let i = 0; i <= Number(dual); i++) {
    const grip = i ? left : right;
    const key = (i ? "Offhand blade " : "Main weapon ") + move;
    const blade = kit.show(key, () => weapon(move), grip, appear);
    const angle = strike(move, age);
    const coil = swing ? 1 - ease(age, 1.28, 1.93) : 0;
    blade.rotation.z = dual ? (i ? -1 : 1) * (.31 + .41 * Math.sin(age * 3.4 + i)) : angle;
    blade.rotation.y = (move === "rapier" ? -.55 : .17 * Math.sin(age * 5));
    blade.rotation.x = swing ? .98 * coil : .11;
    tip.set(0, length * appear, 7).applyQuaternion(blade.quaternion).add(grip);
    fx.star(tip, knife ? 54 : 74, colour, strength * .87);
    if (swing && age > 1.45 && age < 2.97) {
      // The newest part of the cut terminates at the blade's leading edge.
      const fade = envelope(age, 1.45, 1.9, 2.26, 2.97);
      const arc = Math.min(1.54, strike(move, age - .67) - angle);
      for (let j = 0; j < 3; j++)
        circle(fx, grip, length - 14 - 24 * j, .04, colour, fade * (1 - j * .25), 13 - j*3, angle + Math.PI/2, arc);
      spray(fx, tip, age - 1.88, hot ? gold : colour, strength, 303, 57);
    }
    if (hot || move === "poison" || move === "radiance") {
      p.set(0, 70, 19).applyQuaternion(blade.quaternion).add(grip);
      fx.thread(p, tip, 19, colour, strength * .52, 8);
      for (let j = 0; j < 6; j++) {
        q.lerpVectors(p, tip, .15 + .16*j);
        if (move === "molten") fx.flame(q, 49, 126, .79 * strength, j * 1.7);
        else fx.glow(q, 47, colour, strength * .41);
      }
      motes(fx, tip, t, 65, 180, colour, strength);
    }
  }
}
