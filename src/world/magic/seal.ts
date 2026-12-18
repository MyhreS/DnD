import * as T from "three";

// One translucent plane, anchored in the same space as the feet or the
// summoning hand. Distances are measured in the seal's own coordinates,
// including the foreshortening when a player turns it edge-on.
const fragmentShader = /* glsl */ `
  varying vec2 point;
  uniform float seconds, strength;
  uniform vec3 ink;
  float stroke(float d, float width, float aa) {
    return 1. - smoothstep(width, width + aa, abs(d));
  }
  float segment(vec2 p, vec2 a, vec2 b) {
    vec2 ab = b - a;
    return length(p - a - ab * clamp(dot(p - a, ab) / dot(ab, ab), 0., 1.));
  }
  void main() {
    float r = length(point);
    float aa = clamp(fwidth(r), .001, .022);
    float theta = atan(point.y,point.x+.00001);
    float spin = theta - seconds*.31;
    float pulse = .5+.5*cos(3.*spin-1.75*seconds);
    // Eight compass roses. Two interlocking squares catch the pulse
    // as it passes each point, then the narrow engraving stays lit.
    float a = mod(spin+.3926991,.7853982)-.3926991;
    vec2 p = r*vec2(cos(a),abs(sin(a)));
    float mesh = stroke(p.x-.619,.0023,aa)+stroke(.707107*(p.x+p.y)-.541,.002,aa);
    float thorn = min(segment(p,vec2(.577,0.),vec2(.731,.055)),
                      segment(p,vec2(.731,.055),vec2(.973,0.)));
    float diamond = abs(abs(p.x-.763)*.67+p.y-.035);
    float needle = stroke(thorn,.005,aa)+stroke(diamond,.003,aa);
    float ticks = step(.76,cos(80.*spin))*smoothstep(.797,.82,r)*(1.-smoothstep(.846,.857,r));
    float halo = stroke(r-.811,.002,aa)+.65*stroke(r-.868,.0045,aa)
               +stroke(r-.91,.002,aa)*smoothstep(.1,.28,cos(8.*spin))
               +.55*stroke(r-.54,.003,aa);
    float light = .46*halo + .82*needle + .52*ticks + .37*mesh;
    light *= (.59+.41*pulse) * smoothstep(.1,.37,r);
    float glow = .13*exp(-12.*abs(r-.8)) + .12*exp(-93.*thorn);
    gl_FragColor = vec4(mix(ink,vec3(.97,.99,1.),.5*min(1.,light*light)), (light+glow)*strength);
  }`;

export function seal(parent: T.Object3D, colour: number) {
  const strength = { value: 0 }, seconds = { value: 0 };
  const ring = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { strength, seconds, ink: { value: new T.Color(colour).convertLinearToSRGB() } },
    vertexShader: /* glsl */ `
      varying vec2 point;
      void main() {
        point = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader, depthWrite: false, side: T.DoubleSide, transparent: true,
    blending: T.AdditiveBlending, forceSinglePass: true,
  }));
  ring.name = "Engraved seal";
  ring.renderOrder = 2;
  ring.visible = false;
  parent.add(ring);
  return {
    ring,
    show(t: number, power: number, radius: number) {
      ring.visible = power > .003;
      strength.value = power;
      seconds.value = t % 600;
      ring.scale.setScalar(radius);
    },
    dispose() {
      ring.removeFromParent();
      ring.geometry.dispose();
      ring.material.dispose();
    },
  };
}
