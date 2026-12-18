import * as T from "three";
import type { Radiance } from "../magic/radiance";
import { carving, gilt, iron, type Equipment } from "./carving";
import { spray } from "./trails";
import { ease } from "../magic/gesture";

function shackle() {
  const c = carving();
  c.add(new T.TorusGeometry(11, 3.6, 6, 18).scale(1.53, .76, 1), iron);
  c.add(new T.TorusGeometry(10, 1.6, 5, 18).scale(1.53, .76, 1), gilt,0,0,3);
  return c.finish();
}

const piece = new T.Object3D(), along = new T.Vector3(1,0,0);
const end = new T.Vector3(), next = new T.Vector3(), delta = new T.Vector3();

// Form hanging lengths link by link. When a shackle gives way both halves
// recoil from the break and fall independently from the wrists.
export function chains(kit: Equipment, fx: Radiance, right: T.Vector3, left: T.Vector3,
  t: number, age: number, strength: number, broken: boolean) {
  if (strength < .01) return;
  const links = kit.batch("Chains", shackle, 52);
  const colour = broken ? 0xffba49 : 0xe467ff;
  const snap = broken ? ease(age, 1.74, 2.47) : 0;
  const centre = end.lerpVectors(right, left, .5);
  const wave = t * 5.4;
  const sag = (1 - ease(age,.51,1.85)) * 132 + 34;
  const curve = (u: number, side: number, out: T.Vector3) => {
    const reach = side < 0 ? right : left;
    const curl = Math.sin(Math.PI*u);
    out.lerpVectors(reach, centre, u);
    out.y += 16*curl*Math.sin(wave + u*6) - sag*u*(2-u);
    out.z += 31 + 26*curl*Math.sin(5*u + wave);
    if (broken) {
      out.x += side * u * snap * (191 + 42 * Math.cos(wave));
      out.y -= u * snap * 241;
      out.z += 72*u*snap;
    } else {
      out.y -= (1-curl)*u*333;
      out.x += side * 68*Math.sin(u*5+wave)*u;
      out.z += 65*u;
    }
    return out;
  };
  const n = broken ? 12 : 24;
  for (const side of [-1,1]) {
    for (let i=0; i<n; i++) {
      curve(i/n,side,piece.position);
      curve((i+1)/n,side,next);
      delta.subVectors(next,piece.position);
      piece.scale.set(Math.max(.48,delta.length()/22),1,1).multiplyScalar(strength);
      piece.quaternion.setFromUnitVectors(along,delta.normalize());
      piece.rotateX((i%2)*1.24 + .31 * Math.sin(wave+i*.4));
      piece.position.lerp(next,.5);
      piece.updateMatrix();
      links.setMatrixAt(links.count++,piece.matrix);
      fx.glow(piece.position,26,colour,.36*strength);
      if (i%3===0) fx.star(piece.position,24,colour,.72*strength);
    }
    if (broken) spray(fx,next,age-1.76,colour,strength,253,23);
  }
}
