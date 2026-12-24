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

export function buildHunter(id: string, map: T.Texture, bindOnly = false) {
  const watch = id!==baseFigure(id);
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
  const gait = [-1, 1].map((s) => legs(cut, fit, id, root, s));
  const sleeves = [-1, 1].flatMap(s => {
    if (id === "palesaint") return [paleSaint(cut, chest, s, false), paleSaint(cut, chest, s, true)];
    if (id === "gravehand" && s === 1) return [gravehand(cut, chest)];
    return [arms(cut, fit, id, chest, s)];
  });
  if(watch){
    // Open, pleated oilskin capelet over the original shoulder line.
    const radius=fit.shoulder+45, deep=fit.depth+24;
    const cloth={layer:"solid" as const,metal:.09,dye:0x242127,folds:.042,sides:80,gap:.42};
    cut.loft([chest],[[125,0,76,68,-10],[156,0,65,58,-8],[177,0,100,79,-6],
      [205,0,radius-10,deep],[249,0,radius,deep+6],[253,0,radius,deep+6]],cloth);
    cut.loft([chest],[[248,0,radius+1,deep+7],[252,0,radius+1,deep+7]],{...cloth,metal:.8,dye:0xa47d47});
    cut.loft([chest],[[170,0,38,20,57],[188,0,47,18,72],[212,0,22,17,91],[262,0,8,8,99]],
      {layer:"solid",folds:.075,dye:0x601d24});
    cut.loft([chest],[[192,0,2,2,102],[201,0,12,7,104],[212,0,2,2,102]],
      {layer:"solid",metal:.84,dye:0xc29c5a});
  }
  const mesh = cut.finish(brocade(map, !!fit.pattern, id));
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
