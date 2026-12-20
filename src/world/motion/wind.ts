import type { Skeleton } from "three";
import type { Joint } from "../tailor";

// Sample the same pulse progressively later down the fabric. A gust rolls
// through every few seconds, with a lull between the stronger crests.
function breeze(t: number) {
  const gust = Math.max(0, Math.sin(1.04 * t + 0.48 * Math.sin(0.47 * t))) ** 3;
  return 0.53 * Math.sin(1.31 * t + 0.24 * Math.sin(0.62 * t)) + 0.19 * Math.sin(2.09 * t) + 0.49 * gust;
}

export function wind(skeleton: Skeleton, chest: Joint, skirt: Joint, tail: Joint) {
  const train = skirt.bone, hem = tail.bone;
  const shoulderHung = train.parent?.parent === chest.bone;
  const plume = skeleton.getBoneByName("Plume");
  const loose = skeleton.bones
    .filter(b => /(Braid|Curl|Plait|Forelock|Hair|Hood|Scarf|VeilHem|Capelet|Sash)$/.test(b.name))
    .map(bone => ({ bone, fall: /(Hood|Scarf|Capelet)$/.test(bone.name) ? 0.016 : 0.036 }));
  return (t: number, weight: number) => {
    const air = breeze(t);
    const middle = breeze(t - 0.28);
    const end = breeze(t - 0.64);
    // Keep the yoke fixed. Counter the chest's pitch on shoulder-hung
    // coats so an inhale doesn't swing the whole train into the calves.
    const pitch = shoulderHung ? chest.bone.rotation.x : 0;
    // Leave room for the advancing knee. The train pivot is behind the
    // hips, so a little extra depth opens the front by about 11 rig units.
    // Let the cloth lag the hip shift instead of pulling it over the boot.
    train.scale.set(1.025, 1, 1.085);
    train.rotation.set(-pitch + 0.003 * middle, 0, 0.008 * (middle - weight));
    // Limit the sweep over the boots and let the two edges open a little
    // on a gust. The hem pivots behind the legs, so depth expands outwards.
    const swing = Math.tanh(1.3 * end);
    hem.rotation.set(0.007 * middle, 0.014 * air, 0.025 * swing);
    hem.scale.set(1 + 0.015 * swing ** 2, 1, 1 + 0.018 * swing ** 2);
    if (plume) plume.rotation.set(0, 0.032 * air, -0.038 * middle);
    for (let i = 0; i < loose.length; i++) {
      const { bone, fall } = loose[i];
      bone.rotation.set(0.012 * middle, 0, fall * (air + 0.17 * Math.sin(2.31 * t + i)));
    }
  };
}
