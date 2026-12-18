import * as T from "three";
import { awakening, isCaster } from "./awakening";
import { eclipse } from "./eclipse";
import { embers } from "./embers";
import { gesture } from "./gesture";
import { lightning } from "./lightning";
import { mist } from "./mist";
import { swarm } from "./moths";
import { radiance } from "./radiance";
import { winter } from "./ice";
import { spirits } from "./spirits";

function summon(id: string, mesh: T.Object3D, map: T.Texture) {
  switch (id) {
    case "moonveil": return { object: eclipse(mesh), haze: 0xa388fa, sparks: 0xffcf79 };
    case "mothwitch": return { object: swarm(mesh), haze: 0x49eeb5, sparks: 0xbefb83 };
    case "frostthorn": return { object: winter(mesh), haze: 0x598ffe, sparks: 0xabfaff };
    case "bonecaller": return { object: spirits(mesh, map), haze: 0x9948ff, sparks: 0xff7cf5 };
  }
}

export function casting(id: string, mesh: T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>, map: T.Texture) {
  if (!isCaster(id)) return;
  const apparition = summon(id, mesh, map);
  const ignition = awakening(mesh.material, id);
  const light = radiance(mesh);
  const hands = gesture(mesh, id);
  const colour = apparition?.haze ?? (id === "cinder" ? 0xff792b : 0x6ad6ff);
  const key = new T.PointLight(colour, 0, 1.16);
  const fill = new T.PointLight(colour, 0, .77);
  mesh.add(key, fill);
  return {
    animate(t: number, age: number) {
      const charge = hands.pose(t, age);
      ignition.value = charge;
      const { right, left } = hands;
      if (apparition) mist(light, right, left, t, charge, apparition.haze, apparition.sparks);
      const centre = apparition ? apparition.object.cast(light, right, left, t, age)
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
      apparition?.object.dispose();
      light.dispose();
    },
  };
}
