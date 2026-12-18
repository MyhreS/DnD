import * as T from "three";
import { awakening, isCaster, type Spellcaster } from "./awakening";
import { eclipse } from "./eclipse";
import { embers } from "./embers";
import { gesture, spellPhase } from "./gesture";
import { storm } from "./lightning";
import { mist } from "./mist";
import { swarm } from "./moths";
import { radiance } from "./radiance";
import { winter } from "./ice";
import { spirits } from "./spirits";

function summon(id: Spellcaster, mesh: T.Object3D, map: T.Texture) {
  switch (id) {
    case "stormbinder": return { object: storm(mesh), haze: 0x6ad6ff, sparks: null };
    case "cinder": return { object: embers(mesh), haze: 0xff792b, sparks: null };
    case "moonveil": return { object: eclipse(mesh), haze: 0xa388fa, sparks: 0xffcf79 };
    case "mothwitch": return { object: swarm(mesh), haze: 0x49eeb5, sparks: 0xbefb83 };
    case "frostthorn": return { object: winter(mesh), haze: 0x598ffe, sparks: 0xabfaff };
    case "bonecaller": return { object: spirits(mesh, map), haze: 0x9948ff, sparks: 0xff7cf5 };
  }
}

export function casting(id: string, mesh: T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>, map: T.Texture) {
  if (!isCaster(id)) return;
  const { object, haze, sparks } = summon(id, mesh, map);
  const ignition = awakening(mesh.material, id);
  const light = radiance(mesh, id === "stormbinder" ? 768 : 384);
  const hands = gesture(mesh, id);
  const key = new T.PointLight(haze, 0, 1.16);
  const fill = new T.PointLight(haze, 0, .77);
  mesh.add(key, fill);
  return {
    animate(t: number, elapsed: number) {
      const age = spellPhase(elapsed);
      const charge = hands.pose(t, age);
      ignition.value = charge;
      const { right, left } = hands;
      if (sparks) mist(light, right, left, t, charge, haze, sparks);
      const centre = object.cast(light, right, left, t, age, charge);
      light.paint(t);
      key.position.copy(centre);
      key.position.z += 69;
      fill.position.copy(hands.left.palm);
      fill.position.z += 52;
      key.intensity = (sparks ? .012 + charge * .055 : .033 + charge * .19) + .006 * Math.sin(t * 7);
      fill.intensity = sparks ? .009 + charge * .017 : .022 + charge * .047;
    },
    dispose() {
      mesh.remove(key, fill);
      object.dispose();
      light.dispose();
    },
  };
}
