import * as T from "three";
import { awakening, isCaster, type Spellcaster } from "./awakening";
import { eclipse } from "./eclipse";
import { embers } from "./embers";
import { envelope, gesture, spellPhase } from "./gesture";
import { storm } from "./lightning";
import { mist } from "./mist";
import { swarm } from "./moths";
import { radiance } from "./radiance";
import { winter } from "./ice";
import { spirits } from "./spirits";
import { repertoire } from "./repertoire";
import { hunterLooks } from "../hunterArt";
import { spellPoses } from "../motion/play";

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
  const actions = hunterLooks.find(look => look.id === id)!.actions!;
  const poses = spellPoses(id, mesh, actions);
  const other = repertoire(mesh,haze);
  const light = radiance(mesh, id === "stormbinder" ? 768 : 576);
  const hands = gesture(mesh);
  const key = new T.PointLight(haze, 0, 1.16);
  const fill = new T.PointLight(haze, 0, .77);
  mesh.add(key, fill);
  return {
    reset: poses.reset,
    animate(t: number, elapsed: number, index: number) {
      const age = spellPhase(elapsed);
      const slot = elapsed >= 0 && actions[index] ? index : 0;
      hands.idle(t);
      poses.animate(elapsed, slot);
      hands.follow();
      const charge = envelope(age, .01, 1.13, 1.7, 3.22);
      ignition.value = charge;
      const { right, left } = hands;
      if (sparks) mist(light, right, left, t, charge, haze, sparks);
      // Keep signature idle effects on the hands even during another
      // spell. A negative age also releases the previous summon immediately.
      const base = object.cast(light, right, left, t, slot ? -1 : age, charge);
      const centre = other.perform(light, slot ? actions[slot].move : undefined, right.palm, left.palm, t, age) ?? base;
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
      other.dispose();
      object.dispose();
      light.dispose();
    },
  };
}
