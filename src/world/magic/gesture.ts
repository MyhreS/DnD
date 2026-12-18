import * as T from "three";
import { duration } from "../actionClock";

// Spell time follows the release and hold in the Blender actions.
export const release = 1.34;
const sustain = duration - 3.3;
export const ease = T.MathUtils.smoothstep;

// Ease through the crest of the gesture. Keep the original anticipation
// and follow-through, and leave the real clock running for moving effects.
export function spellPhase(elapsed: number) {
  return elapsed - sustain * ease(elapsed, 1.15, duration - 1.15);
}

export function envelope(age: number, start: number, peak: number, hold: number, end: number) {
  return ease(age, start, peak) * (1 - ease(age, hold, end));
}

// Read the evaluated skin after the body action. Each spell originates at
// the animated wrist, palm or individual fingertip, even in a rotated view.
function hand(skeleton: T.Skeleton, side: number) {
  const joint = (part: string) => skeleton.getBoneByName((side < 0 ? "Right" : "Left") + part)!;
  const bone = joint("Hand");
  const fingers = Array.from({ length: 5 }, (_, i) => joint("Tip" + i));
  const palm = new T.Vector3(), tips = fingers.map(() => new T.Vector3());
  const wrist = new T.Vector3(), change = new T.Matrix4();
  return {
    palm, tips, wrist,
    follow(inverse: T.Matrix4) {
      change.multiplyMatrices(inverse, bone.matrixWorld);
      wrist.setFromMatrixPosition(change);
      palm.set(0, -40, 14).applyMatrix4(change);
      fingers.forEach((tip, i) => {
        change.multiplyMatrices(inverse, tip.matrixWorld);
        tips[i].set(-side * 8, -10, 0).applyMatrix4(change);
      });
    },
  };
}
export type CastingHand = ReturnType<typeof hand>;

export function gesture(mesh: T.SkinnedMesh) {
  const { skeleton } = mesh;
  const right = hand(skeleton, -1), left = hand(skeleton, 1);
  const inverse = new T.Matrix4();
  const head = skeleton.getBoneByName("Head")!, chest = skeleton.getBoneByName("Chest")!;
  const lock = skeleton.getBoneByName("Forelock");
  const braids = skeleton.bones.filter(b => b.name.endsWith("Braid"));
  const curls = skeleton.bones.filter(b => b.name.endsWith("Curl"));
  const drops = skeleton.bones.filter(b => b.name.endsWith("Earring"));
  const veil = skeleton.getBoneByName("VeilHem");
  const jaw = skeleton.getBoneByName("Jaw");
  const plaits = skeleton.bones.filter(b => b.name.endsWith("Plait"));
  return {
    right, left,
    idle(t: number) {
      // Idle hair and jewellery settle into the authored motion on a cast.
      if (lock) lock.rotation.set(.036 * Math.sin(t * 2.8), 0, .05 * Math.sin(t * 2.3));
      braids.forEach((b, i) => b.rotation.set(0, 0, .034 * Math.sin(t * 2.3 + i)));
      curls.forEach((b, i) => b.rotation.set(.06 * Math.cos(2*t+i), 0, .046 * Math.sin(2.1*t+i)));
      drops.forEach((b, i) => b.rotation.set(
        -head.rotation.x - chest.rotation.x + .042 * Math.sin(t*3.1), 0,
        -.62 * head.rotation.z + .079 * Math.sin(t*3.2+i),
      ));
      if (veil) veil.rotation.set(.026 * Math.sin(2.3*t), 0, .04 * Math.sin(1.25*t));
      if (jaw) jaw.rotation.x = .018;
      plaits.forEach((b, i) => b.rotation.set(-.02*Math.cos(t*2.37+i), 0, (i ? 1 : -1)*.028*Math.sin(2.2*t+i)));
    },
    follow() {
      mesh.updateMatrixWorld(true);
      inverse.copy(mesh.matrixWorld).invert();
      right.follow(inverse);
      left.follow(inverse);
    },
  };
}
