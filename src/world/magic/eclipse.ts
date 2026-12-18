import * as T from "three";
import { ease, envelope, type CastingHand } from "./gesture";
import { lunarArc } from "./lunarArc";
import type { Radiance } from "./radiance";

// The moon is an opaque sphere. Light, stars and the far arc of the
// orrery disappear behind it, including when seen edge-on.
export function eclipse(parent: T.Object3D) {
  const arc = lunarArc(parent);
  const phase = { value: 0 };
  const body = new T.Mesh(new T.SphereGeometry(1, 56, 36), new T.ShaderMaterial({
    uniforms: { phase },
    vertexShader: /* glsl */ `
      varying vec3 surface, facing;
      void main() {
        surface = position;
        facing = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 surface, facing;
      uniform float phase;
      void main() {
        vec3 n = normalize(facing);
        float lit = dot(n, normalize(vec3(1.4-2.8*phase,.23,-.8)));
        float rim = 1.-max(0.,n.z);
        float marble = sin(19.*surface.y+5.*cos(surface.x*7.)+sin(41.*surface.z));
        vec3 shadow = vec3(.125,.06,.185)+vec3(.033,.009,.055)*marble;
        vec3 lunar = mix(shadow,vec3(1.,.56,.19),smoothstep(-.017,.058,lit));
        lunar += vec3(1.,.92,.66)*smoothstep(.05,.45,lit);
        lunar += vec3(.47,.29,.95)*pow(rim,3.);
        lunar += vec3(.86,.71,.42)*smoothstep(.68, .96, rim);
        gl_FragColor = vec4(lunar,1.);
      }`,
  }));
  body.name = "Eclipse";
  body.visible = false;
  const orbit = new T.Mesh(new T.TorusGeometry(1.65, .014, 6, 112), new T.MeshBasicMaterial({ color: 0xffd684 }));
  orbit.name = "Lunar orbit";
  body.add(orbit);
  parent.add(body);
  const p = new T.Vector3(), q = new T.Vector3(), centre = body.position;
  const gold = 0xffc75b, lilac = 0xca86ff;
  return {
    cast(fx: Radiance, right: CastingHand, left: CastingHand, t: number, age: number) {
      arc.paint(fx, t, age);
      const strength = envelope(age, .48, 1.36, 2.21, 2.98);
      body.visible = strength > .005;
      if (!body.visible) return right.palm;
      const lift = ease(age, .91, 2.4);
      centre.lerpVectors(right.palm, left.palm, .5);
      centre.y += 42;
      centre.z += 32;
      p.set(-22*Math.sin(lift*4), 658 + 83*lift, 243);
      centre.lerp(p, ease(age,.67,1.41));
      const r = 64*strength;
      phase.value = ease(age, .75, 2.69);
      body.scale.setScalar(r);
      body.rotation.y = t*.27;
      orbit.rotation.set(1.08, -.27*t, -.62 + .19*Math.sin(4*t), "ZYX");
      fx.glow(centre, r*3.45, lilac, .4);
      fx.glow(centre, r*2.38, gold, .34);
      // Twinned coronas, a ring of alternating rays and six wandering stars.
      for (let i = 0; i < 48; i++) {
        const a = i * Math.PI/24 + age*.35;
        const x = Math.cos(a), y = Math.sin(a);
        const h = 1 + .5*Math.sin(i*2.39 + t*4);
        const top = (i%6 ? 1.28 : 1.81) + h*.17;
        p.set(x*r, y*r, 0).add(centre);
        q.set(x*r*top, y*r*top, Math.sin(a*4)*r*.39).add(centre);
        fx.thread(p, q, i%6 ? 2.46 : 4.5, gold, strength*(i%6 ? .65 : .86), .4);
        fx.glow(p, .26*r, (i%4 ? gold : lilac), strength*.23);
        if (i%6 === 0) fx.star(q, r*.17, gold, strength);
      }
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI/3 + 2.3*t;
        p.set(1.65*Math.cos(a),1.65*Math.sin(a),0).applyQuaternion(orbit.quaternion)
          .applyQuaternion(body.quaternion).multiplyScalar(r).add(centre);
        fx.glow(p, .48*r, lilac, .79);
        fx.star(p, i ? .19*r : .31*r, 0xffefaa, 1);
      }
      return centre;
    },
    dispose() {
      arc.dispose();
      body.removeFromParent();
      orbit.geometry.dispose();
      orbit.material.dispose();
      body.geometry.dispose();
      body.material.dispose();
    },
  };
}
