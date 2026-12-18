import * as T from "three";
import { ease, envelope, type CastingHand } from "./gesture";
import type { Radiance } from "./radiance";

// One indexed mesh per insect. The wings are curved, overlapping surfaces
// with scalloped edges and separate streamers behind the hindwings.
function lunaMoth() {
  const positions: number[] = [], marks: number[] = [], index: number[] = [];
  function patch(part: number, rows: number, cols: number, vertex: (u: number, v: number) => [number, number, number]) {
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
      const u = i/rows, v = j/cols;
      const n = positions.length / 3;
      positions.push(...vertex(u,v));
      marks.push(part, u, v);
      if (i && j) index.push(n-cols-2,n-1,n, n,n-cols-1,n-cols-2);
    }
  }
  for (const s of [-1,1]) {
    for (const front of [true,false]) {
      patch(front ? 1 : 2, 28, 10, (u,v) => {
        const lobe = Math.sin(Math.PI*u) ** .67;
        const scallop = .014*Math.cos(11*Math.PI*u)*(1-v);
        const chord = .08*(1-u) + (front ? .54 : .5)*lobe;
        const x = .028 + (front ? .95 : .69)*u;
        const y = front ? .072 + .34*u**1.5 : -.205 + .16*u;
        return [s*x, y + (v-.42)*chord + scallop, .091*lobe*Math.sin(Math.PI*v) - (front ? 0 : .081)];
      });
    }
    patch(3, 16, 3, (u,v) => [
      s*(.41 - .17*Math.sin(3*u) + .17*(v-.5)*(1-.7*u)), -.26-.58*u, -.13+.09*Math.cos(u*6),
    ]);
    patch(4, 10, 2, (u,v) => [s*(.03+.17*u**1.46+.018*(v-.5)), .24+.2*u, .09+.06*u]);
  }
  for (const [y, length, width] of [[-.1,.28,.051],[.086,.12,.089],[.214,.064,.062]]) {
    patch(0, 14, 10, (u,v) => {
      const r = width*Math.sin(Math.PI*u);
      return [r*Math.sin(v*Math.PI*2), y - length*Math.cos(Math.PI*u), .039 + r*Math.cos(v*Math.PI*2)];
    });
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("mark", new T.Float32BufferAttribute(marks,3));
  geometry.setIndex(index);
  return geometry;
}

const vertexShader = /* glsl */ `
  attribute vec3 mark;
  uniform float time;
  varying vec3 detail;
  varying vec2 local;
  varying float tilt;
  void main() {
    vec3 p = position;
    float i = float(gl_InstanceID);
    float flap = time*(16.+i*.92) + i*2.4;
    float a = .28 + .83*sin(flap - .52*abs(p.x) - mark.x*.14);
    if (mark.x > .5 && mark.x < 3.5) {
      p.x *= cos(a);
      p.z += abs(position.x)*sin(a);
      if (mark.x > 2.5) p.z += .18*mark.y*sin(flap*.7 - mark.y*4.);
    }
    tilt = cos(a);
    detail = mark;
    local = vec2(abs(position.x),position.y);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p,1.);
  }`;
const fragmentShader = /* glsl */ `
  varying vec3 detail;
  varying vec2 local;
  varying float tilt;
  void main() {
    vec3 gold = vec3(1.,.83,.38), ink = vec3(.05,.18,.17), silk = vec3(.72,1.,.65);
    float u = detail.y, v = detail.z;
    vec3 tint = mix(ink,gold,.68+.21*cos(u*48.));
    if (detail.x > .5 && detail.x < 3.5) {
      float rim = min(min(v,1.-v),1.-u);
      float ribs = abs(sin(25.*u + 3.*v + sin(v*4.)));
      tint = mix(vec3(.14,.86,.63),silk,v+.24*sin(u*7.));
      tint = mix(tint,ink,.24*(1.-smoothstep(.025,.13,ribs)));
      tint = mix(gold,tint,smoothstep(.025,.053,rim));
      tint = mix(ink,tint,smoothstep(0.,.017,rim));
      if (detail.x < 2.5) {
        vec2 iris = detail.x < 1.5 ? vec2(.57,.235) : vec2(.386,-.205);
        float r = length((local-iris)*vec2(.98,1.12));
        vec3 spot = mix(vec3(.79,1.,.93),ink,smoothstep(.016,.05,r));
        spot = mix(spot,gold,smoothstep(.061,.076,r));
        tint = mix(spot,tint,smoothstep(.095,.104,r));
      }
      tint *= .68+.39*tilt;
    }
    gl_FragColor = vec4(tint,1.);
  }`;

export function swarm(parent: T.Object3D) {
  const time = { value: 0 };
  const material = new T.ShaderMaterial({ uniforms: { time }, vertexShader, fragmentShader, side: T.DoubleSide });
  const flock = new T.InstancedMesh(lunaMoth(), material, 7);
  flock.name = "Luna moths";
  flock.visible = flock.frustumCulled = false;
  flock.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parent.add(flock);
  const pose = new T.Object3D(), centre = new T.Vector3(), destination = new T.Vector3();
  return {
    cast(fx: Radiance, right: CastingHand, left: CastingHand, t: number, age: number) {
      const life = envelope(age,.31,1.13,2.26,3.12);
      flock.visible = life > .002;
      if (!flock.visible) return right.palm;
      time.value = t%600;
      centre.lerpVectors(right.palm, left.palm, .5);
      centre.y += 59;
      centre.z += 32;
      const rise = ease(age,1.05,2.94);
      const p = pose.position;
      for (let i = 0; i < flock.count; i++) {
        const s = i%2 ? -1 : 1;
        const u = ease(age, .46 + .09*i, 2.81 + .04*i);
        if (i === 0) {
          destination.set(-191*rise, 646+236*rise, 232 - 110*rise);
          p.copy(centre).lerp(destination,ease(age,.75,1.29));
          centre.copy(p);
        } else {
          const a = i*2.4 + t*2.8;
          const height = 836 + (i%3)*85;
          destination.set(s*(173 + 43*Math.cos(a)),height,86+116*Math.sin(a));
          p.copy(i%2 ? right.palm : left.palm).lerp(destination,u);
          p.y += 31*Math.sin(a*1.6) + Math.sin(u*Math.PI)*46;
          p.x += 28*Math.sin(7*u+i);
        }
        const span = i ? (27 + 11*Math.cos(i*2.6)) * envelope(age,.43+.08*i,1.55,2.53,3.12) : 83*life;
        pose.scale.setScalar(span);
        pose.rotation.set(.18*Math.cos(t*6+i), .48*Math.sin(t*3+i), .34*Math.sin(t*3.4 + i));
        pose.updateMatrix();
        flock.setMatrixAt(i,pose.matrix);
        if (span > .01) {
          fx.glow(p, 1.91*span, 0x61fdb0, .49);
          fx.star(p, .19*span, 0xfcffba, .85);
        }
      }
      flock.instanceMatrix.needsUpdate = true;
      return centre;
    },
    dispose() {
      flock.removeFromParent();
      flock.dispose();
      flock.geometry.dispose();
      material.dispose();
    },
  };
}
