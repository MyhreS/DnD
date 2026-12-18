import * as T from "three";
import { brocade } from "./brocade";
import { costume } from "./costume";
import { dress } from "./garments";
import { headwear } from "./headwear";
import { arms, legs } from "./limbs";
import { gravehand } from "./gravehand";
import { paleSaint } from "./paleSaint";
import { tailor } from "./tailor";
import { casting } from "./magic/casting";

export function buildHunter(id: string, map: T.Texture, bindOnly = false) {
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
  const mesh = cut.finish(brocade(map, !!fit.pattern, id));
  const spell = bindOnly ? undefined : casting(id, mesh, map);
  return {
    mesh,
    soles: gait.map((leg) => leg.sole),
    animate(t: number, castAge = -1, action = 0) {
      if (!spell) return;
      spell.reset();
      const breath = Math.sin(t * 1.62);
      spine.bone.rotation.y = 0.023 * Math.sin(t * 0.73);
      chest.bone.rotation.x = 0.013 * breath;
      chest.bone.position.y = 103 + 2.7 * breath;
      neck.bone.rotation.z = 0.009 * Math.sin(t * 1.28);
      head.bone.rotation.set(0.019 * breath, 0.082 * Math.sin(0.62 * t), 0.018 * Math.sin(t * 0.93));
      skirt.bone.rotation.x = 0.032 * Math.sin(t * 1.1);
      tail.bone.rotation.z = 0.024 * Math.sin(t * 1.38 - 0.62);
      tail.bone.rotation.y = 0.026 * Math.sin(t * 0.83);
      for (const animate of sleeves) animate(t, 0, breath);
      spell.animate(t, castAge, action);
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
