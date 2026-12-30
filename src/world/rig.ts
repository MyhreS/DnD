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
  const { skirt, tail } = dress(cut, fit, id, [chest, spine, root], watch);
  headwear(cut, fit, id, head, neck);
  const gait = [-1, 1].map((s) => legs(cut, fit, id, root, s));
  const sleeves = [-1, 1].flatMap(s => {
    if (id === "palesaint") return [paleSaint(cut, chest, s, false), paleSaint(cut, chest, s, true)];
    if (id === "gravehand" && s === 1) return [gravehand(cut, chest)];
    return [arms(cut, fit, id, chest, s)];
  });
  if(watch){
    // Open, pleated oilskin capelet over the original shoulder line.
    const cloth = {
      layer: "solid" as const, metal: .07, dye: 0x302d30,
      folds: .072, sides: 112, gap: .39,
      shape(v: { y: number }, angle: number) {
        v.y += Math.max(0, v.y-190)*(.22-.42*Math.cos(angle));
      }
    };
    // Two tiers of oilskin, cut high at the breast and long over the back.
    for (const tier of [0,1]) {
      const y=267-43*tier, r=174-4*tier, depth=105+6*tier;
      cut.loft([chest],[
        [142,0,64,64,-6],[156,0,85+9*tier,74+5*tier,-7],
        [178,0,134+8*tier,86+6*tier,-6],[201,0,157+7*tier,96+6*tier,-5],
        [y-5,0,r,depth,-5],[y,0,r,depth,-5]
      ],{...cloth,dye:tier?0x433937:cloth.dye});
      cut.loft([chest],[[y-4,0,r+1,depth+1,-5],[y-2,0,r+1,depth+1,-5]],
        {...cloth,metal:.32,dye:0x806449});
    }
    cut.loft([chest],[[167,0,24,16,61],[190,0,33,14,76],[215,0,19,12,85],[248,0,6,6,95]],
      {layer:"solid",folds:.15,dye:0x421a22});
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
