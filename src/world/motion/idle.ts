import { MathUtils, Vector3 } from "three";
import type { Joint } from "../tailor";

// Equal costumes can belong to different hunters. Derive the clock from the
// saved identity once, so two views of the same hunter still share a pose.
export function idleClock(id: string) {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
  const phase = (hash >>> 0) / 2 ** 32 * 83;
  const rate = 0.93 + (hash & 65535) / 65535 * 0.14;
  return (seconds: number) => seconds * rate + phase;
}

// Ease into a passing glance or a finger curl and alternate sides. Outside
// the short crest of the wave the joint is completely at rest.
export function impulse(phase: number, threshold: number) {
  const wave = Math.sin(phase);
  return Math.sign(wave) * MathUtils.smoothstep(Math.abs(wave), threshold, 1);
}

type Leg = { thigh: Joint; shin: Joint; ankle: Joint };

export function plantedLeg(root: Joint, { thigh, shin, ankle }: Leg) {
  const hip = root.bone, upper = thigh.bone, lower = shin.bone, foot = ankle.bone;
  const side = Math.sign(thigh.x);
  const sole = new Vector3(ankle.x, 1000 - ankle.y, ankle.z);
  const knee = new Vector3();
  const length = ankle.y - thigh.y;
  const bend = length / (ankle.y - shin.y);
  return (weight: number) => {
    // As the opposite hip takes the load, this knee softens forward and
    // slightly inward. Cancel the pelvis roll before inclining the leg.
    const flex = 0.018 * (1 - side * weight);
    const inward = side * 0.24 * flex;
    const lean = -hip.position.x / length - hip.rotation.z;
    upper.rotation.set(-flex, 0, lean - inward, "ZXY");
    lower.rotation.set(bend * flex, 0, bend * inward);

    // Work in the mesh's local space, independent of the player's turn.
    // Compensate the last fraction of a unit at the ankle so even the
    // asymmetric boot stays flat and its toe never leaves the footprint.
    knee.copy(lower.position).applyQuaternion(upper.quaternion).add(upper.position)
      .applyQuaternion(hip.quaternion).add(hip.position);
    foot.quaternion.copy(hip.quaternion).multiply(upper.quaternion).multiply(lower.quaternion).invert();
    foot.position.copy(sole).sub(knee).applyQuaternion(foot.quaternion);
  };
}
