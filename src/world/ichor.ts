import { Bone, MathUtils, Quaternion } from "three";
import type { Joint, Ring, Tailor } from "./tailor";

// A droplet grows at the end of a sticky filament. The root moves with
// its knuckle while gravity keeps the strand vertical even as the hand curls.
export function ichor(cut: Tailor, parent: Joint, name: string, at: [number, number, number], length: number, index: number) {
  const [x, y, z] = at;
  const strand = cut.joint(name, parent, x, y, z);
  const drop = cut.joint(name + "Bead", strand, x, y + length, z);
  const profile = [[-2, 3.2], [4, 2.4], [9, 1.45], [17, 0.89], [length - 9, 0.68], [length, 0.5]];
  const thread = profile.map(([dy, r]): Ring => [y + dy, x, r, r, z]);
  const bead = [[-7, 0.5], [-3, 1.5], [0, 2.3], [2, 2.4], [3, 1.9], [4, 0.5]]
    .map(([dy, r]): Ring => [y + length + dy, x, r, r, z]);
  for (const [part, rings] of [[strand, thread], [drop, bead]] as const) {
    cut.loft([part], rings, {
      layer: "slime", sides: 10,
      texel(_, a, j) { return [475 + 3.5 * Math.cos(2 * a), 379 + j * 0.48]; },
    });
  }
  const rotation = new Quaternion();
  cut.afterPose.push(t => {
    rotation.identity();
    for (let bone: Bone | null = parent.bone; bone; bone = bone.parent instanceof Bone ? bone.parent : null) {
      rotation.premultiply(bone.quaternion);
    }
    strand.bone.quaternion.copy(rotation.invert());
    const rate = 0.15;
    const cycle = (t * rate + index * 0.38197) % 1;
    const release = Math.max(0, (cycle - 0.92) / rate);
    const swell = MathUtils.smoothstep(cycle, 0, 0.92);
    strand.bone.scale.y = 0.86 + 0.26 * swell - 0.26 * MathUtils.smoothstep(release, 0, 0.29);
    const form = MathUtils.smoothstep(cycle, 0, 0.07);
    const fade = 1 - MathUtils.smoothstep(release, 0.13, 0.27);
    drop.bone.scale.setScalar(Math.max(0.01, (0.95 + 0.68 * swell) * form * fade));
    // Half of g in the rig's coordinates (1000 units per 2.25 metres).
    drop.bone.position.y = -length - Math.min(158, 2178 * release ** 2) / strand.bone.scale.y;
  });
}
