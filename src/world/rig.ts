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
import { performance } from "./moves/performance";

export function buildHunter(id: string, map: T.Texture) {
  const fit = costume(id);
  const cut = tailor(fit, id);
  const root = cut.joint("Hips", null, 0, 420);
  const spine = cut.joint("Spine", root, 0, 355);
  const chest = cut.joint("Chest", spine, 0, 252);
  const neck = cut.joint("Neck", chest, 0, 161);
  const head = cut.joint("Head", neck, 0, 121, 8);
  const { skirt, tail } = dress(cut, fit, id, [chest, spine, root]);
  const hat = headwear(cut, fit, id, head, neck);
  const gait = [-1, 1].map((s) => legs(cut, fit, id, root, s));
  const sleeves = [-1, 1].flatMap(s => {
    if (id === "palesaint") return [paleSaint(cut, chest, s, false), paleSaint(cut, chest, s, true)];
    if (id === "gravehand" && s === 1) return [gravehand(cut, chest)];
    return [arms(cut, fit, id, chest, s)];
  });
  const mesh = cut.finish(brocade(map, !!fit.pattern, id));
  const spell = casting(id, mesh, map);
  const moves = !spell ? performance(id, mesh) : null;
  return {
    mesh,
    soles: gait.map((leg) => leg.sole),
    animate(t: number, walk = 1, castAge = -1, action = 0) {
      moves?.reset();
      // Solve the two-link leg in the sagittal plane. The ankle
      // counter-rotates so a planted boot always remains flush.
      const phase = walk * 3;
      const smooth = (start: number) => T.MathUtils.smoothstep(phase, start, start + 1);
      const reach = 236;
      const feet = [reach * (smooth(0) + smooth(2) - 2), 2 * reach * (smooth(1) - 1)];
      const pelvis = (feet[0] + feet[1]) * 0.5;
      const swing = Math.sin(phase * Math.PI);
      const stride = (feet[0] - feet[1]) / (2 * reach);
      const drop = 64 * stride * stride + 6 * swing * swing + (moves?.crouch(action, castAge) ?? 0);
      mesh.position.z = pelvis * mesh.scale.x;
      root.bone.position.y = 580 - drop;
      for (const [i, { thigh, shin, ankle }] of gait.entries()) {
        const lift = 48 * Math.max(0, (i === 0 ? 1 : -1) * swing) ** 2;
        const dz = feet[i] - pelvis;
        const dy = 478 - drop - lift;
        const a = Math.hypot(248, 12),
          b = Math.hypot(230, 12),
          d = Math.hypot(dy, dz);
        const angle = Math.atan2(dz, dy);
        const upper = angle + Math.acos(T.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
        const lower = angle - Math.acos(T.MathUtils.clamp((b * b + d * d - a * a) / (2 * b * d), -1, 1));
        thigh.bone.rotation.x = Math.atan2(12, 248) - upper;
        shin.bone.rotation.x = Math.atan2(-12, 230) - lower - thigh.bone.rotation.x;
        ankle.bone.rotation.x = -thigh.bone.rotation.x - shin.bone.rotation.x;
      }
      const breath = Math.sin(t * 1.62);
      spine.bone.rotation.y = 0.023 * Math.sin(t * 0.73) - 0.14 * stride;
      chest.bone.rotation.x = 0.013 * breath;
      chest.bone.position.y = 103 + 2.7 * breath;
      neck.bone.rotation.z = 0.009 * Math.sin(t * 1.28);
      head.bone.rotation.set(0.019 * breath, 0.082 * Math.sin(0.62 * t), 0.018 * Math.sin(t * 0.93));
      skirt.bone.rotation.x = 0.032 * Math.sin(t * 1.1) + 0.11 * Math.abs(stride);
      tail.bone.rotation.z = 0.024 * Math.sin(t * 1.38 - 0.62);
      tail.bone.rotation.y = 0.026 * Math.sin(t * 0.83);
      if (hat) {
        hat.plume.bone.rotation.z = 0.022 * Math.sin(t * 2.3);
        if (hat.braid) hat.braid.bone.rotation.z = 0.026 * Math.sin(t * 1.31);
      }
      for (const animate of sleeves) animate(t, stride, breath);
      moves?.animate(t, castAge, action);
      spell?.animate(t, castAge, action);
    },
    dispose() {
      moves?.dispose();
      spell?.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.skeleton.dispose();
      map.dispose();
    },
  };
}
