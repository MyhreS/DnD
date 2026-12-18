import * as T from "three";
import { duration } from "../actionClock";
import { hunterLooks } from "../hunterArt";
import actions from "./actions.json";

// Blender exports local rotations, pelvis offsets and an optional muscle
// shape. A take has no renderable parts. Only this character's skin moves.
type Take = Record<string, number[][]>;
type Performance = { sculpt: number[]; takes: Record<string, Take> };
const library: Record<string, Performance> = actions;

function sculpt(mesh: T.SkinnedMesh, offsets: number[]) {
  const geometry = mesh.geometry;
  const delta = new T.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3);
  for (let i = 0; i < offsets.length; i += 4) {
    delta.setXYZ(offsets[i], offsets[i + 1], offsets[i + 2], offsets[i + 3]);
  }
  geometry.morphAttributes.position = [delta];
  geometry.morphTargetsRelative = true;
  mesh.updateMorphTargets();
}

export function bodyActions(id: string, mesh: T.SkinnedMesh) {
  const source = library[id];
  if (!source) return;
  const looks = hunterLooks.find(look => look.id === id)!;
  if (source.sculpt.length) sculpt(mesh, source.sculpt);
  const hips = mesh.skeleton.getBoneByName("Hips")!;
  const origin = hips.position.clone();
  const target = new T.Quaternion(), offset = new T.Vector3();
  const takes = looks.actions.map(({ move }) => {
    const { Hips, contraction, ...tracks } = source.takes[move];
    const linear = ([frames, values]: number[][], size: number) =>
      new T.LinearInterpolant(new Float32Array(frames), new Float32Array(values), size);
    const rotations = Object.entries(tracks).map(([name, [frames, values]]) => ({
      bone: mesh.skeleton.getBoneByName(name)!,
      keys: new T.QuaternionLinearInterpolant(
        new Float32Array(frames), Float32Array.from(values, x => x / 32767), 4,
      ),
    }));
    return {
      rotations,
      position: linear(Hips, 3),
      muscle: contraction && linear(contraction, 1),
    };
  });
  let playing: typeof takes[number] | undefined;
  return {
    reset() {
      if (!playing) return;
      hips.position.copy(origin);
      for (const { bone } of playing.rotations) bone.rotation.set(0, 0, 0);
      if (playing.muscle) mesh.morphTargetInfluences![0] = 0;
      playing = undefined;
    },
    animate(age: number, index: number) {
      if (age <= 0 || age >= duration || !takes[index]) return;
      playing = takes[index];
      const frame = age * 24;
      // Let the walk, breath, and cloth settle into the first key and resume
      // from the last one. Sampling by time also works for a single still.
      const alpha = T.MathUtils.smoothstep(Math.min(age, duration - age), 0, .16);
      hips.position.lerp(origin, alpha);
      hips.position.addScaledVector(offset.fromArray(playing.position.evaluate(frame)), alpha);
      for (const { bone, keys } of playing.rotations) {
        target.fromArray(keys.evaluate(frame)).normalize();
        bone.quaternion.slerp(target, alpha);
      }
      if (playing.muscle) mesh.morphTargetInfluences![0] = playing.muscle.evaluate(frame)[0] * alpha;
    },
  };
}
