import * as T from "three";
import { baseFigure } from "./hunterArt";
import { brocade } from "./brocade";
import { costume } from "./costume";
import { dress } from "./garments";
import { headwear } from "./headwear";
import { arms, legs } from "./limbs";
import { gravehand } from "./gravehand";
import { paleSaint } from "./paleSaint";
import { tailor } from "./tailor";
import { casting } from "./magic/casting";
import { idleClock, impulse, plantedLeg } from "./motion/idle";
import { wind } from "./motion/wind";

const cowls = new Set(["docker", "gravehand", "crimson", "bloodbound", "redchapel", "heiress", "undertaker", "archivist-male"]);
const scarves = new Set(["docker", "gravehand", "crimson", "bloodbound", "ferry", "blackthorn", "heiress", "hunter-warden", "marksman"]);

export function buildHunter(id: string, map: T.Texture, bindOnly = false) {
  const outfit = id;
  id=baseFigure(id);
  const fit = costume(id);
  const cut = tailor(fit, id);
  const root = cut.joint("Hips", null, 0, 420);
  const spine = cut.joint("Spine", root, 0, 355);
  const chest = cut.joint("Chest", spine, 0, 252);
  const neck = cut.joint("Neck", chest, 0, 161);
  const head = cut.joint("Head", neck, 0, 121, 8);
  const { skirt, tail } = dress(cut, fit, id, [chest, spine, root]);
  headwear(cut, fit, id, head, neck);
  // Keep folds attached to the animated head. Sample the same three
  // projections as the coat, including its back and shoulder seams.
  if (cowls.has(outfit)) {
    cut.loft([head, neck], [
      [fit.hair, 0, 9, 13], [fit.hair+10, 0, 34, 42],
      [fit.hair+36, 0, 57, 63], [78, 0, 63, 76],
      [119, 0, 71, 79], [156, 0, 82, 81],
      [185, 0, 106, 83], [201, 0, 124, 84],
    ], {
      gap: 0.04, folds: 0.035, sides: 80,
      shape(point, angle) {
        const opening = Math.max(0, Math.cos(angle)) ** 4;
        if (point.y > 60) point.y -= (point.y - 60) * opening;
        point.z += 12 * opening;
      },
    });
  }
  if (scarves.has(outfit)) {
    cut.loft([head], [
      [87, 0, 44, 37, 35], [98, 0, 48, 42, 36],
      [113, 0, 46, 41, 38], [129, 0, 51, 43, 36],
      [145, 0, 54, 43, 30], [168, 0, 58, 39, 23],
    ], { folds: 0.027, sides: 72 });
  }
  const gait = [-1, 1].map((s) => legs(cut, fit, id, root, s));
  const sleeves = [-1, 1].flatMap(s => {
    if (id === "palesaint") return [paleSaint(cut, chest, s, false), paleSaint(cut, chest, s, true)];
    if (id === "gravehand" && s === 1) return [gravehand(cut, chest)];
    return [arms(cut, fit, id, chest, s)];
  });
  const mesh = cut.finish(brocade(map, !!fit.pattern, id, outfit!==id));
  const spell = bindOnly ? undefined : casting(id, mesh, map);
  const stance = gait.map(leg => plantedLeg(root, leg));
  const flutter = wind(mesh.skeleton, chest, skirt, tail);
  const defaultClock = idleClock(id);
  return {
    mesh,
    soles: gait.map((leg) => leg.sole),
    animate(seconds: number, castAge = -1, action = 0, clock = defaultClock) {
      if (bindOnly) return;
      spell?.reset();
      // The scene parks at zero for reduced motion and preloaded canvases.
      // Never freeze mid-blink or mid-gesture when the preference changes.
      if (seconds === 0) {
        mesh.skeleton.pose();
        spell?.animate(0, castAge, action);
        return;
      }
      const t = clock(seconds);
      const breath = Math.sin(t * 1.62 + 0.14 * Math.sin(t * 0.93));
      const weight = Math.sin(t * 0.41 + 0.24 * Math.sin(t * 0.27));
      const glance = impulse(0.19 * t + 0.27 * Math.sin(t * 0.41), 0.9);
      const flex = impulse(0.21 * t + 0.18 * Math.sin(t * 0.32), 0.98);
      root.bone.position.x = 6.5 * weight;
      root.bone.position.y = 1000 - root.y - 0.55 * weight ** 2;
      root.bone.rotation.z = 0.009 * weight;
      for (const settle of stance) settle(weight);
      spine.bone.rotation.set(0, 0.018 * Math.sin(t * 0.73), -0.012 * weight);
      chest.bone.rotation.x = 0.013 * breath;
      chest.bone.position.y = spine.y - chest.y + 1.8 * breath;
      neck.bone.rotation.z = 0.009 * Math.sin(t * 1.28);
      head.bone.rotation.set(0.017 * breath, 0.033 * Math.sin(0.62 * t) + 0.08 * glance, 0.012 * Math.sin(t * 0.93));
      for (const animate of sleeves) animate(t, weight, breath, flex);
      flutter(t, weight);
      // The authored gesture blends over the idle. Effects keep real time
      // and read the final hand positions, including during a manual turn.
      spell?.animate(seconds, castAge, action);
    },
    dispose() {
      spell?.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.skeleton.dispose();
      map.dispose();
    },
  };
}
