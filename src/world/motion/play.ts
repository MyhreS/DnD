import { MathUtils, Quaternion, QuaternionLinearInterpolant, type SkinnedMesh } from "three";
import { duration } from "../actionClock";
import actions from "./actions.json";

type Take = Record<string, number[][]>;
const library: Record<string, Record<string, Take>> = actions;

// Only the mage's own skeleton can move. Each action stores local rotations
// sampled from its Blender rig, with no mesh attachments or root movement.
export function spellPoses(id: string, mesh: SkinnedMesh, spells: { move: string }[]) {
  const target = new Quaternion();
  const takes = spells.map(({ move }) => Object.entries(library[id][move]).map(([name, [frames, values]]) => ({
    bone: mesh.skeleton.getBoneByName(name)!,
    keys: new QuaternionLinearInterpolant(
      new Float32Array(frames), Float32Array.from(values, x => x / 32767), 4,
    ),
  })));
  let playing: typeof takes[number] | undefined;
  return {
    reset() {
      if (!playing) return;
      for (const { bone } of playing) bone.rotation.set(0, 0, 0);
      playing = undefined;
    },
    animate(age: number, index: number) {
      if (age <= 0 || age >= duration || !takes[index]) return;
      playing = takes[index];
      // Blend out of, and back into, the breathing pose. Direct time
      // sampling also lets reduced motion jump straight to the held frame.
      const alpha = MathUtils.smoothstep(Math.min(age, duration - age), 0, .16);
      for (const { bone, keys } of playing) {
        target.fromArray(keys.evaluate(age * 24)).normalize();
        bone.quaternion.slerp(target, alpha);
      }
    },
  };
}
