import * as T from "three";
import { equipment } from "../moves/carving";
import { chains } from "../moves/chains";
import { gold, motes } from "../moves/trails";
import { envelope } from "./gesture";
import type { Radiance } from "./radiance";
import { briars, gate, rime } from "./rites";
import { seal } from "./seal";
import { fireSpell, stormSpell } from "./tempest";

const p = new T.Vector3(), q = new T.Vector3(), centre = new T.Vector3();
function starfall(fx: Radiance, t: number, power: number) {
  centre.set(0,632,186);
  for (let i=0; i<25; i++) {
    const u = (t*(.48+.1*Math.sin(i)) + i*.347) % 1;
    const s = i%2 ? -1 : 1;
    const opacity = Math.sin(Math.PI*u)*power;
    const hue = i%3 ? gold : 0xd69bff;
    // Faster foreground meteors cast a longer trail across the frame.
    p.set((161+92*Math.cos(i*2.4))*s + 183*(.5-u),1112-995*u,i%3 ? -99 : 225);
    q.set(p.x+28,p.y+157,p.z-44);
    fx.thread(p,q,i%3 ? 6 : 11,hue,opacity*.72,.5);
    fx.star(p,64,hue,opacity);
    fx.glow(p,51,0xffecbc,opacity*.5);
  }
  motes(fx,centre,t,243,364,0xffcced,power,48);
  return centre;
}

// Alternate casts share one pool of articulated parts. Clear it on every
// handoff, even when the next frame is an idle still or a primary cast.
export function repertoire(mesh: T.Object3D, hue: number) {
  const kit = equipment(mesh);
  let dial: ReturnType<typeof seal> | undefined;
  return {
    perform(fx: Radiance, move: string | undefined, right: T.Vector3, left: T.Vector3, t: number, age: number) {
      kit.hide();
      if (dial) dial.ring.visible = false;
      const power = envelope(age,.23,1.22,2.23,3.14);
      if (!move || !power) return;
      if (move === "ward" || move === "gate" || move === "grave") {
        dial ??= seal(mesh,hue);
        dial.ring.name = "Summoning circle";
        const ward = move === "ward";
        const at = ward ? stormSpell(fx,right,left,t,age,power,true) : gate(kit,fx,t,age,power,move === "grave");
        dial.ring.position.copy(at);
        dial.ring.rotation.z = ward ? .09*t : -.21*t;
        dial.show(t,power,(ward ? 240 : 329)*power);
        return at;
      }
      switch (move) {
        case "ball": return stormSpell(fx,right,left,t,age,power,false);
        case "twins": case "firestorm": return fireSpell(fx,right,left,t,age,power,move === "firestorm");
        case "starfall": return starfall(fx,t,power);
        case "bloom": case "dance": return briars(kit,fx,right,left,t,age,power,move === "dance");
        case "lance": case "winter": return rime(kit,fx,right,left,t,age,power,move === "winter");
        case "chains":
          chains(kit,fx,right,left,t,age,power,false);
          centre.lerpVectors(right,left,.5);
          centre.y -= 319;
          centre.z += 79;
          fx.glow(centre,152,hue,.93*power);
          fx.star(centre,103,0xffa9e6,power);
          motes(fx,centre,t,154,338,0xff69ca,power);
          return centre;
      }
    },
    dispose() {
      kit.dispose();
      dial?.dispose();
    },
  };
}
