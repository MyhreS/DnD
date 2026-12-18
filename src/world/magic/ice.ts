import * as T from "three";
import { ease, envelope, type CastingHand } from "./gesture";
import type { Radiance } from "./radiance";

// Double-terminated six-sided prisms. Separate faces give the ice sharp
// changes of colour when the player rotates it into the light.
function prism() {
  const xyz: number[] = [], triangles: number[] = [];
  for (const [y,r] of [[0,.13],[.16,.84],[.69,1],[.83,.71],[1,.003]]) {
    for (let i = 0; i < 6; i++) {
      const a = i*Math.PI/3;
      const n = xyz.length/3, next = i === 5 ? n-5 : n+1;
      xyz.push(r*Math.cos(a),y,r*Math.sin(a));
      if (n>=6) triangles.push(n-6,n,next-6,next-6,n,next);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(xyz,3));
  geometry.setIndex(triangles);
  const faceted = geometry.toNonIndexed();
  faceted.computeVertexNormals();
  geometry.dispose();
  return faceted;
}

const vertexShader = /* glsl */ `
  varying vec3 normalView, crystal;
  void main() {
    vec3 n = normal;
    mat3 axes = mat3(instanceMatrix);
    n /= max(vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2])),vec3(.00001));
    normalView = normalize(normalMatrix * axes * n);
    crystal = position;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
  }`;
const fragmentShader = /* glsl */ `
  varying vec3 normalView, crystal;
  void main() {
    vec3 n = normalize(normalView);
    float key = .5+.5*dot(n,normalize(vec3(-.61,.7,.3)));
    float edge = pow(1.-abs(n.z),2.);
    float light = key*key + .43*edge + .21*crystal.y;
    vec3 colour = mix(vec3(.034,.18,.45),vec3(.38,.94,1.),light);
    colour += vec3(.65,.71,.84) * smoothstep(.66,.98,crystal.y);
    float inclusion = sin(170.*crystal.y + 24.*crystal.z + 13.*crystal.x);
    colour += .12 * smoothstep(.88,1.,inclusion);
    gl_FragColor = vec4(colour,1.);
  }`;

export function winter(parent: T.Object3D) {
  const material = new T.ShaderMaterial({ vertexShader, fragmentShader, side: T.DoubleSide });
  const ice = new T.InstancedMesh(prism(), material, 60);
  ice.name = "Frost crystals";
  ice.frustumCulled = ice.visible = false;
  ice.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parent.add(ice);
  const pose = new T.Object3D(), direction = new T.Vector3();
  const a = new T.Vector3(), b = new T.Vector3(), centre = new T.Vector3();
  const axis = new T.Vector3(), tip = new T.Vector3();
  function point(p: T.Vector3, q: T.Vector3, width: number) {
    direction.subVectors(q,p);
    pose.position.copy(p);
    pose.scale.set(width,direction.length(),width);
    pose.quaternion.setFromUnitVectors(pose.up,direction.normalize());
    pose.updateMatrix();
    ice.setMatrixAt(ice.count++,pose.matrix);
  }
  return {
    cast(fx: Radiance, right: CastingHand, left: CastingHand, t: number, age: number) {
      // Snow continues falling between spells.
      for (let i=0; i<66; i++) {
        const u = (i*.362 + t*(.135+.061*Math.cos(i)))%1;
        const angle = i*2.4 + t*.42;
        a.set(Math.cos(angle)*(207+58*Math.sin(i)) + 22*Math.cos(t*2+i),
          (1-u)*1040,Math.sin(angle)*231);
        fx.star(a,3+5*Math.sin(angle)**4,0xd8f9ff,Math.sin(u*Math.PI)*.86);
      }
      const power = envelope(age,.32,1.21,2.26,3.2);
      ice.visible = power > .004;
      if (!ice.visible) return right.palm;
      ice.count = 0;
      centre.lerpVectors(right.palm,left.palm,.5);
      a.set(0,632 + 42*power,241);
      centre.lerp(a,ease(age,.7,1.27));
      centre.z += 15;
      const r = 102*power;
      fx.glow(centre, r*1.65,0x87eaff,.52);
      fx.star(centre, .53*r,0xeeffff,.8);
      // Six dendrites, each splitting twice as it freezes outward.
      for (let i=0; i<6; i++) {
        const angle = i*Math.PI/3 + age*.86;
        axis.set(Math.cos(angle),Math.sin(angle),.28*Math.cos(angle+t));
        a.copy(centre).addScaledVector(axis,r);
        point(centre,a,r*.091);
        fx.thread(centre,a,5,0xa7faff,power);
        fx.star(a,r*.2,0xf2ffff,power);
        for (const d of [.37,.63]) {
          a.copy(centre).addScaledVector(axis,r*d);
          for (const side of [-1,1]) {
            const branch = angle+side*.94;
            b.set(Math.cos(branch),Math.sin(branch),axis.z).multiplyScalar(.27*r).add(a);
            point(a,b,r*.047);
            fx.glow(b,r*.185,0xbffbff,.83);
          }
        }
      }
      // Two outcrops grow from the stone in staggered waves, keeping the
      // boots and lower embroidery clear in the frontal pose.
      for (const side of [-1,1]) for (let i=0; i<10; i++) {
        const u = envelope(age,.79+.049*i,1.47+.043*i,2.31+.022*i,3.1);
        if (u < .01) continue;
        const spin = i*2.4, h = (94+222*Math.sin(spin)**4)*u;
        a.set(side*(167+48*Math.sin(spin)),0,105*Math.cos(spin));
        tip.set(a.x+side*(25+55*Math.cos(i*1.3))*u,h,a.z+Math.sin(spin)*84*u);
        point(a,tip,(17+i%3*6)*u);
        fx.star(tip,15,0xaffaff,u);
        fx.glow(tip,65,0x43dcff,u*.58);
      }
      ice.instanceMatrix.needsUpdate = true;
      return centre;
    },
    dispose() {
      ice.removeFromParent();
      ice.dispose();
      ice.geometry.dispose();
      material.dispose();
    },
  };
}
