import * as T from "three";
import { awakening } from "./awakening";
import { eclipse } from "./eclipse";
import { embers } from "./embers";
import { gesture } from "./gesture";
import { lightning } from "./lightning";
import { mist } from "./mist";
import { swarm } from "./moths";
import { radiance } from "./radiance";

export function casting(id: string, mesh: T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>) {
  if (id !== "stormbinder" && id !== "cinder" && id !== "moonveil" && id !== "mothwitch") return;
  const apparition = id === "moonveil" ? eclipse(mesh) : id === "mothwitch" ? swarm(mesh) : undefined;
  const ignition = awakening(mesh.material, id);
  const light = radiance(mesh);
  const hands = gesture(mesh, id);
  const colour = { cinder: 0xff792b, stormbinder: 0x6ad6ff, moonveil: 0xcb99ff, mothwitch: 0x72edb4 }[id];
  const key = new T.PointLight(colour, 0, 1.16);
  const fill = new T.PointLight(colour, 0, .77);
  mesh.add(key, fill);
  return {
    animate(t: number, age: number) {
      const charge = hands.pose(t, age);
      ignition.value = charge;
      const { right, left } = hands;
      if (apparition) mist(light, right, left, t, charge, id === "mothwitch");
      const centre = apparition ? apparition.cast(light, right, left, t, age)
        : (id === "cinder" ? embers : lightning)(light, right, left, t, age, charge);
      light.paint(t);
      key.position.copy(centre);
      key.position.z += 69;
      fill.position.copy(hands.left.palm);
      fill.position.z += 52;
      key.intensity = (apparition ? .012 + charge * .055 : .036 + charge * .27) + .006 * Math.sin(t * 7);
      fill.intensity = apparition ? .009 + charge * .017 : .028 + charge * .062;
    },
    dispose() {
      mesh.remove(key, fill);
      apparition?.dispose();
      light.dispose();
    },
  };
}
