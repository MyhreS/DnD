import * as T from "three";

// Keep sparks, branch segments and the soft light around them in one draw.
// All endpoints live in the same three-dimensional space as the skeleton.
// Only the cross-section faces the camera. Depth testing lets a hand move
// behind the body and the nearer sleeve pass in front of a branching arc.
const vertexShader = /* glsl */ `
  attribute vec4 start, finish, tint;
  attribute vec2 brush;
  varying vec2 vUv;
  varying vec4 colour;
  varying vec2 effect;
  void main() {
    vec3 a = (modelViewMatrix * vec4(start.xyz, 1.)).xyz;
    vec3 b = (modelViewMatrix * vec4(finish.xyz, 1.)).xyz;
    float scale = length(modelViewMatrix[0].xyz);
    vec2 q = position.xy;
    vec3 p = a;
    if (brush.x == 1.) {
      vec2 delta = b.xy - a.xy;
      vec2 dir = delta / max(length(delta), 0.00001);
      float u = (q.y + 1.) * .5;
      float w = mix(start.w, finish.w, u) * scale;
      p = mix(a, b, u);
      p.xy += (vec2(-dir.y,dir.x) * q.x + dir * .18 * q.y) * w;
    } else {
      p.xy += q * vec2(start.w, finish.w) * scale;
    }
    gl_Position = projectionMatrix * vec4(p, 1.);
    vUv = q;
    colour = tint;
    effect = brush;
  }`;

const fragmentShader = /* glsl */ `
  varying vec2 vUv;
  varying vec4 colour;
  varying vec2 effect;
  uniform float seconds;
  float hash(vec2 p) {
    vec3 a = fract(p.xyx * vec3(.1031, .103, .0973));
    a += dot(a, a.yzx + 33.33);
    return fract((a.x + a.y) * a.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x),
      mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x), f.y);
  }
  float billow(vec2 p) {
    return .56*noise(p) + .3*noise(p*2.13 + 21.) + .14*noise(p*4.6);
  }
  void main() {
    vec2 p = vUv;
    float d = dot(p,p);
    vec3 light = colour.rgb;
    float a;
    if (effect.x < .5) {
      a = max(exp(-4.8*d)-.009, 0.);
    } else if (effect.x < 1.5) {
      float inner = .98 - smoothstep(0., .23, abs(p.x));
      light += (1.-light) * .85 * inner;
      a = .5 * exp(-5.*p.x*p.x) + inner;
    } else if (effect.x < 2.5) {
      // Advect two octaves at different rates. A hot, solid root splits
      // into several thin tongues and then into isolated sparks.
      float u = .5 + .5*p.y;
      float t = seconds*2.1 + effect.y;
      float drift = billow(vec2(2.1*p.x + effect.y, 3.*u - t)) - .5;
      p.x += (.18 + .94*u)*drift + .17*u*sin(8.*u - t*1.7);
      vec2 flow = vec2(4.*p.x + effect.y, 3.6*u - t*1.53);
      float heat = billow(flow + vec2(drift,0.)) - .37;
      float edge = length(vec2(p.x * (1.1 + u), (u - .26)*1.42));
      float density = .59 + (.54 + .54*u) * heat - edge;
      a = smoothstep(-.12,.1,density) * smoothstep(0.,.2,u) * (1.-smoothstep(.78,1.,u));
      a *= 1.-smoothstep(.72,1.,abs(vUv.x));
      light = mix(vec3(1.,.09,.005), vec3(1.,.49,.035),smoothstep(-.07,.22,density));
      light = mix(light, vec3(1.,.98,.56),smoothstep(.24,.57,density));
    } else if (effect.x < 3.5) {
      float core = pow(max(0.,1.-d),2.);
      a = core*.55 + pow(max(0.,1.-abs(p.x*p.y)*27.),5.)*core;
    } else {
      // A drifting bank of mist has a broad translucent body and a
      // narrower twisting edge. Each bank travels on its own orbit.
      float t = seconds*.39 + effect.y;
      vec2 flow = vec2(p.x*2.1 + t, p.y*.74 - t*.35);
      float curl = billow(flow) - .5;
      float vapour = billow(flow*1.9 + vec2(-2.*t,1.6*curl));
      float height = p.y - curl*1.1 + sin(4.*p.x+t)*.16;
      float wisp = height + .37 - vapour*.65;
      float ribbon = exp(-118.*wisp*wisp);
      a = pow(max(0.,1.-d),1.5) * (.25+vapour) * (.58*exp(-3.*height*height) + .5*ribbon);
      light = mix(light, vec3(.83,1.,1.), ribbon*.37);
    }
    gl_FragColor = vec4(light, a * colour.a);
  }`;

export function radiance(parent: T.Object3D, capacity = 384, name = "Spell light") {
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, -1,1,0, 1,1,0], 3));
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  const attribute = (name: string, size = 4) => {
    const buffer = new T.InstancedBufferAttribute(new Float32Array(capacity * size), size);
    geometry.setAttribute(name, buffer.setUsage(T.DynamicDrawUsage));
    return buffer;
  };
  const start = attribute("start"), finish = attribute("finish"), tint = attribute("tint"), brush = attribute("brush", 2);
  const seconds = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: { seconds }, vertexShader, fragmentShader, depthWrite: false,
    transparent: true, blending: T.AdditiveBlending, side: T.DoubleSide, forceSinglePass: true,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  parent.add(mesh);
  let count = 0;
  function stroke(kind: number, a: T.Vector3, b: T.Vector3, w: number, h: number, colour: number, opacity: number, seed = 0) {
    if (opacity <= .001 || count >= capacity) return;
    start.setXYZW(count, a.x, a.y, a.z, w);
    finish.setXYZW(count, b.x, b.y, b.z, h);
    tint.setXYZW(count, (colour >> 16) / 255, ((colour >> 8) & 255) / 255, (colour & 255) / 255, opacity);
    brush.setXY(count++, kind, seed);
  }
  return {
    glow(p: T.Vector3, r: number, colour: number, a: number) { stroke(0, p, p, r, r, colour, a); },
    thread(p: T.Vector3, q: T.Vector3, r: number, colour: number, a: number, end = r) {
      stroke(1, p, q, r, end, colour, a);
    },
    flame(p: T.Vector3, r: number, h: number, a: number, seed: number) {
      stroke(2, p, p, r, h, 0, a, seed);
    },
    star(p: T.Vector3, r: number, colour: number, a: number) { stroke(3, p, p, r, r, colour, a); },
    mist(p: T.Vector3, w: number, h: number, colour: number, a: number, seed: number) {
      stroke(4, p, p, w, h, colour, a, seed);
    },
    paint(t: number) {
      seconds.value = t % 600;
      mesh.visible = count > 0;
      geometry.instanceCount = count;
      for (const data of [start, finish, tint, brush]) data.needsUpdate = true;
      count = 0;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
export type Radiance = ReturnType<typeof radiance>;
