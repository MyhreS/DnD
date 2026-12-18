import * as T from "three";
import { ease, envelope, type CastingHand } from "./gesture";
import type { Radiance } from "./radiance";

// A separate skull for each wandering soul. Hollow out the orbits,
// project the caster's own facial engraving over the bone and taper the
// skull forward from the temples to the two rows of teeth.
function cranium() {
  const position: number[] = [], uv: number[] = [], indices: number[] = [];
  const sections = [
    [89,2,3,1], [93,17,19,0], [98,25,26,-1], [105,29,30,-1], [114,32,32,-2],
    [119,32,31,-2], [125,32,30,-3], [130,33,30,-3], [135,33,29,-2], [141,31,26,0],
    [145,27,23,2], [149,25,21,5], [153,24,19,8], [158,23,19,10],
    [162,23,19,10], [167,21,16,11], [171,17,13,13], [175,10,9,15], [176,2,2,17],
  ];
  const n = 68;
  for (const [i,[y,w,d,z]] of sections.entries()) for (let j=0; j<n; j++) {
    const a = j*2*Math.PI/n;
    const x = w*Math.sin(a), front = Math.max(0, Math.cos(a));
    const orbit = Math.exp(-(((Math.abs(x)-16)/9)**2+((y-125)/8)**2));
    const nose = 7*Math.exp(-((x/5)**2+((y-134)/8)**2));
    const jaw = y>158 ? 1 : 0;
    position.push(x,132-y,z+d*Math.cos(a)+front*(nose-11*orbit)-jaw);
    uv.push((307+x)/1536,1-y/1024);
    if (i) {
      const k = i*n+j, m = i*n+(j+1)%n;
      indices.push(k-n,k,m-n,m-n,k,m);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(position,3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function spirits(parent: T.Object3D, atlas: T.Texture) {
  const time = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: { atlas: { value: atlas }, time },
    vertexShader: /* glsl */ `
      varying vec2 engraving;
      varying vec3 local, facing;
      void main() {
        local = position;
        engraving = uv;
        facing = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D atlas;
      uniform float time;
      varying vec2 engraving;
      varying vec3 local, facing;
      void main() {
        vec3 n = normalize(facing);
        vec3 surface = texture2D(atlas, engraving).rgb;
        float ivory = sqrt(dot(surface,vec3(.33,.57,.10)));
        float forward = smoothstep(-6.,14.,local.z);
        vec3 colour = vec3(.34,.09,.68) + vec3(.52,.69,.54)*ivory;
        colour = mix(vec3(.29,.07,.47),colour,forward);
        colour += vec3(.42,.17,.51)*pow(1.-abs(n.z),2.);
        float socket = length((vec2(abs(local.x),local.y)-vec2(16.,7.))/vec2(10.,8.));
        colour = mix(vec3(.066,.01,.15), colour, max(1.-forward,smoothstep(.56,.97,socket)));
        colour += vec3(1.,.52,.88)*exp(-11.*socket*socket)*forward*(1.25+.23*cos(8.*time));
        gl_FragColor = vec4(colour,1.);
      }`,
  });
  const souls = new T.InstancedMesh(cranium(),material,3);
  souls.name = "Wandering souls";
  souls.visible = souls.frustumCulled = false;
  souls.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parent.add(souls);
  const pose = new T.Object3D(), centre = new T.Vector3();
  const root = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3();
  const violet = 0x9749ff, pink = 0xf888ff;
  return {
    cast(fx: Radiance, right: CastingHand, left: CastingHand, t: number, age: number) {
      time.value = t % 600;
      const power = envelope(age,.33,1.18,2.39,3.21);
      souls.visible = power > .002;
      if (!souls.visible) return right.palm;
      centre.lerpVectors(right.palm,left.palm,.5);
      centre.z += 31;
      const p = pose.position;
      for (const [i,s] of [-1,1,0].entries()) {
        const u = ease(age, .41+.12*i, 3.17);
        const form = envelope(age,.34+.1*i,1.16+.09*i,2.32+.12*i,3.22);
        root.copy(s ? (s < 0 ? right.palm : left.palm) : centre);
        p.copy(root);
        p.x += s ? 33*Math.cos(t*3+i) : 36*Math.sin(t*2.25);
        p.y += (s ? 39+208*u : -88+29*Math.cos(3*t))*form;
        p.z += 53*Math.sin(t*2+i);
        if (s) p.x = T.MathUtils.lerp(p.x,s*(198+29*Math.sin(2*t+i)),u);
        pose.scale.setScalar((s ? .92 : 1.26)*Math.max(.001,form));
        pose.rotation.set(.18*Math.sin(t*3.2+i),-.48*s+.3*Math.cos(t*2.2+i), .21*Math.sin(4*t+i));
        pose.updateMatrix();
        souls.setMatrixAt(i,pose.matrix);
        if (form < .01) continue;
        fx.glow(p,132*form,violet,.9);
        for (let j = 0; j < 2; j++) {
          a.copy(root);
          for (let k = 1; k <= 15; k++) {
            const v = k/15;
            const phase = 6*t + 4*i + 9*v + j*Math.PI;
            const curl = 31*Math.sin(v*Math.PI)*form;
            b.lerpVectors(root,p,v);
            b.x += Math.sin(phase)*curl;
            b.z += Math.cos(phase)*curl;
            b.y -= curl*.56;
            fx.thread(a,b,9,j ? violet : pink,.43*form,5);
            fx.glow(b,46,violet,.15*form);
            a.copy(b);
          }
        }
        fx.mist(p,142*form,72*form,violet,.38,37*i);
      }
      souls.instanceMatrix.needsUpdate = true;
      return centre;
    },
    dispose() {
      souls.removeFromParent();
      souls.dispose();
      souls.geometry.dispose();
      material.dispose();
    },
  };
}
