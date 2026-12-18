import * as T from "three";
import { plumage } from "./plumage";

// The primaries follow the shoulder, then the wrist. The outer tips lag
// the downstroke and bend back into the air on the return.
const vertexShader = /* glsl */ `
  uniform float beat, spread;
  uniform bool fire;
  attribute vec4 mark;
  varying vec4 feather;
  varying vec3 surface;
  varying float facing;
  void main() {
    vec3 p = position;
    if (mark.x == 1. || mark.x == 2.) {
      float x = abs(p.x);
      float wrist = smoothstep(67.,215.,x);
      float span = max(0.,x-19.);
      float angle = .43*sin(beat-.85*wrist) + (1.-spread)*.98;
      float dy = p.y-18.;
      p.x = sign(p.x)*(min(19.,x)+span*cos(angle)-dy*sin(angle)*.51);
      p.y = 18.+dy*cos(angle)+span*sin(angle);
      p.z += wrist*(36.*cos(beat-.62) - (1.-spread)*103.);
      if (!fire) {
        vec3 rest = vec3(sign(position.x)*(min(26.,x)+.06*span),18.-.31*span+.52*dy,position.z-.34*span);
        p = mix(rest,p,spread);
      }
    }
    if (mark.x == 3.) {
      float u = mark.y;
      p.x += u*u*23.*sin(beat*.65-5.*u+mark.w*.36);
      p.z += u*19.*sin(beat*.44-u*3.+mark.w*.62);
    }
    feather = mark;
    surface = position;
    facing = abs((normalMatrix*normalize(normal)).z)/length(normalMatrix[2]);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
  }`;

const fragmentShader = /* glsl */ `
  uniform float beat;
  uniform bool fire, raven;
  varying vec4 feather;
  varying vec3 surface;
  varying float facing;
  void main() {
    float part = feather.x, u = feather.y, side = abs(feather.z), seed = feather.w;
    float edge = 1.-clamp(facing,0.,1.);
    vec3 colour;
    if (part == 0.) {
      float bib = smoothstep(-6.,17.,surface.z);
      float scales = cos(.89*surface.y+5.*cos(.36*surface.x));
      float hood = smoothstep(43.,49.,surface.y);
      colour = fire ? mix(vec3(1.,.29,.025),vec3(1.,.92,.41),bib)
                    : mix(vec3(.21,.13,.09),vec3(.92,.77,.56),bib*(1.-.8*hood));
      colour *= .94 + .065*scales;
      colour += edge*edge*(fire ? .44 : .11);
    } else if (part == 4.) {
      colour = fire ? vec3(.26,.013,.01) : vec3(.05,.02,.01);
    } else if (part == 5.) {
      colour = mix(vec3(.23,.079,.01),vec3(1.,.66,.13),smoothstep(.17,.67,u));
    } else {
      float quill = 1.-smoothstep(.014,.13,side);
      float scallop = sin(u*69.+side*8.+seed);
      float tip = smoothstep(.52,1.,u);
      float rim = smoothstep(.66,.98,side);
      if (fire) {
        float heat = .42+.17*cos(seed*2.4+beat*.8+u*5.)+.16*scallop+.19*tip;
        colour = mix(vec3(.51,.016,.028),vec3(1.,.39,.014),heat+.13);
        colour += vec3(.69,.49,.096)*(quill+.46*rim+tip*.85);
        if (part == 2. || part == 6.) colour += vec3(.22,.26,.088);
        if (part == 3.) colour += vec3(.36,.19,.016)*(.5+.5*sin(u*19.-beat+seed));
      } else {
        float light = .38+.21*cos(seed*2.4)+.06*scallop;
        colour = mix(vec3(.053,.039,.032),vec3(.67,.43,.19),light);
        colour *= .81+.17*cos(u*22.+side*2.);
        colour += vec3(.97,.86,.7)*(.64*tip+.4*quill+.18*rim);
      }
    }
    if (raven) {
      float sheen = clamp(dot(colour, vec3(.27,.59,.14)),0.,1.);
      colour = mix(vec3(.035,.025,.064),vec3(.42,.48,.74),sheen);
      colour += vec3(.08,.17,.24)*edge;
      if (part == 4.) colour = vec3(.89,1.,.27);
    }
    gl_FragColor = vec4(colour,1.);
  }`;

export function raptor(parent: T.Object3D, fire: boolean, raven = false) {
  const beat = { value: 0 }, spread = { value: 0 };
  const bird = new T.Mesh(plumage(fire),new T.ShaderMaterial({
    uniforms: { beat, spread, fire: { value: fire }, raven: { value: raven } },
    side: T.DoubleSide, vertexShader, fragmentShader,
  }));
  bird.name = fire ? "Phoenix" : raven ? "Raven" : "Falcon";
  bird.frustumCulled = bird.visible = false;
  parent.add(bird);
  return {
    bird,
    fly(t: number, size: number, open: number) {
      bird.visible = size > .008;
      bird.scale.setScalar(size);
      beat.value = (t % 600)*7.8;
      spread.value = open;
    },
    dispose() {
      bird.removeFromParent();
      bird.geometry.dispose();
      bird.material.dispose();
    },
  };
}
