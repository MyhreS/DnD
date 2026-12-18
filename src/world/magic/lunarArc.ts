import * as T from "three";
import { ease, envelope } from "./gesture";
import type { Radiance } from "./radiance";
import { seal } from "./seal";

// As the eclipse rises, seven different phases appear in order behind
// the Oracle. The source of sunlight moves from one side to the other.
export function lunarArc(parent: T.Object3D) {
  const wheel = seal(parent,0xeaa25b);
  const origin = wheel.ring.position.set(0,783,-137);
  const material = new T.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec3 sphere;
      varying float phase;
      void main() {
        sphere = normal;
        phase = (float(gl_InstanceID)-3.)*.822;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 sphere;
      varying float phase;
      void main() {
        vec3 n = normalize(sphere);
        float facing = dot(n,vec3(sin(phase),.12,cos(phase)));
        vec3 shadow = vec3(.16,.069,.26);
        vec3 moon = mix(shadow,vec3(1.,.83,.48),smoothstep(-.038,.043,facing));
        moon += vec3(.2,.13,.25)*max(0.,facing);
        moon += vec3(.88,.71,.48)*pow(1.-abs(n.z),3.);
        gl_FragColor = vec4(moon,1.);
      }`,
  });
  const moons = new T.InstancedMesh(new T.SphereGeometry(1,24,16),material,7);
  moons.name = "Moon phases";
  moons.frustumCulled = moons.visible = false;
  moons.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const pose = new T.Object3D();
  parent.add(moons);
  return {
    paint(fx: Radiance, t: number, age: number) {
      const life = envelope(age,.47,1.31,2.42,3.18);
      const radius = 183+89*life;
      wheel.show(t,life*.92,radius);
      moons.visible = life > .01;
      if (!moons.visible) return;
      for (let i=0; i<7; i++) {
        const angle = (i-3)*.518 + .098*Math.sin(t*1.65);
        const appear = envelope(age,.54+.085*i,.93+.085*i,2.24+.046*i,2.81+.046*i);
        const span = (.82+.076*ease(age,.72,1.64))*radius;
        const r = (i===3 ? 24 : 16)*appear;
        pose.position.set(Math.sin(angle)*span,Math.cos(angle)*span,23).add(origin);
        pose.scale.setScalar(Math.max(.001,r));
        pose.updateMatrix();
        moons.setMatrixAt(i,pose.matrix);
        if (r>0) {
          fx.glow(pose.position,r*3.4,0xffb654,appear*.51);
          fx.star(pose.position,r*1.8,0xffe8a8,appear*.78);
        }
      }
      moons.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      wheel.dispose();
      moons.removeFromParent();
      moons.dispose();
      moons.geometry.dispose();
      material.dispose();
    },
  };
}
