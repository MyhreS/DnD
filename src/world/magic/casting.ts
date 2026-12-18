import * as T from "three";
import { awakening } from "./awakening";
import { embers } from "./embers";
import { gesture } from "./gesture";
import { lightning } from "./lightning";
import { radiance } from "./radiance";

export function casting(id: string, mesh: T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>) {
  if (id !== "stormbinder" && id !== "cinder") return;
  const fire = id === "cinder";
  const effect = fire ? embers : lightning;
  const ignition = awakening(mesh.material, fire);
  const light = radiance(mesh);
  const hands = gesture(mesh, fire);
  const colour = fire ? 0xff792b : 0x6ad6ff;
  const key = new T.PointLight(colour, 0, 1.16);
  const fill = new T.PointLight(colour, 0, .77);
  mesh.add(key, fill);
  return {
    animate(t: number, age: number) {
      const charge = hands.pose(t, age);
      ignition.value = charge;
      const centre = effect(light, hands.right, hands.left, t, age, charge);
      light.paint(t);
      key.position.copy(centre);
      key.position.z += 69;
      fill.position.copy(hands.left.palm);
      fill.position.z += 52;
      key.intensity = .036 + charge * .27 + .006 * Math.sin(t * 7);
      fill.intensity = .028 + charge * .062;
    },
    dispose() {
      mesh.remove(key, fill);
      light.dispose();
    },
  };
}
