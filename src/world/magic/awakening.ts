import * as T from "three";

// Each mask uses the rest-space projections of the skin. The first three
// numbers locate the pupils in the front painting (centre, height, offset).
const colours = {
  frostthorn: { eyes: [337,120,17], start: [.025,.59,1], end: [.3,1,.87], jewel: [339,253,21] },
  bonecaller: { eyes: [307,125,16], start: [.8,.09,1], end: [1,.24,.41], jewel: [307,279,20] },
  stormbinder: { eyes: [307.5,76.5,15.5], start: [.06,.53,1], end: [.61,.23,1], jewel: [311,204,19] },
  cinder: { eyes: [308,57.5,16.8], start: [1,.19,.009], end: [1,.78,.15], jewel: [311,266,27] },
  moonveil: { eyes: [316,88,17], start: [.68,.36,1], end: [1,.58,.16], jewel: [319,248,24] },
  mothwitch: { eyes: [294,120,17.5], start: [.09,1,.45], end: [.27,.9,1], jewel: [294,218,13] },
};

export type Spellcaster = keyof typeof colours;

export function isCaster(id: string): id is Spellcaster {
  return Object.hasOwn(colours, id);
}

export function awakening(material: T.MeshStandardMaterial, id: Spellcaster) {
  const charge = { value: 0 };
  const { eyes, start, end, jewel } = colours[id];
  const compile = material.onBeforeCompile;
  material.customProgramCacheKey = () => "awakened-brocade";
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.ignition = charge;
    shader.uniforms.fire = { value: id === "cinder" };
    shader.uniforms.storm = { value: id === "stormbinder" };
    shader.uniforms.witch = { value: id === "mothwitch" };
    shader.uniforms.rime = { value: id === "frostthorn" };
    shader.uniforms.brow = { value: new T.Vector3().fromArray(eyes) };
    shader.uniforms.gem = { value: new T.Vector3().fromArray(jewel) };
    shader.uniforms.spark = { value: new T.Vector3().fromArray(start) };
    shader.uniforms.lit = { value: new T.Vector3().fromArray(end) };
    shader.fragmentShader = `
      uniform float ignition;
      uniform bool fire, storm, witch, rime;
      uniform vec3 brow, gem, spark, lit;
    ` + shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      /* glsl */ `
        vec2 xy = vec2(vSheet.x, 1.-vSheet.w) * vec2(1536.,1024.);
        if (vLayer.x == 1.) {
          vec2 d = xy - brow.xy;
          d.x = abs(d.x) - brow.z;
          float iris = length(d / vec2(5.3,2.7));
          float eye = (exp(-1.6*iris*iris) * 3.6 + .22*exp(-.18*iris*iris));
          float faceWeight = smoothstep(.37,.79,vFacet.x) * smoothstep(.07,.68,vFacet.z);
          outgoingLight += mix(spark,lit,ignition) * eye * (.42 + 2.8*ignition) * faceWeight;
          if (fire) {
            float runes = 1. - smoothstep(31., 45., xy.y);
            outgoingLight += vec3(1.,.38,.04)*runes*diffuseColor.r*(.32+ignition*2.);
          }
        }
        if (storm && (vLayer.x == 1. || vLayer.x == 13.)) {
          // Silver spreads up the dark locks, preserving the combed detail.
          float hairline = 50. - 9.*sin((xy.x-306.)*.084) - 3.*sin(xy.x*.62);
          float mask = vLayer.x == 13. ? 1. : (1.-smoothstep(hairline-6.,hairline+4.,xy.y));
          float rise = smoothstep(0., 1., ignition*1.5 - .011*xy.y);
          outgoingLight += vec3(.29,.61,1.08) * (.052+1.46*thread) * mask * rise;
        }
        if (witch && vLayer.x == 13. && abs(xy.x-294.) < 74.) {
          float flow = smoothstep(.73,1.29,ignition + (xy.y-113.)*.004);
          outgoingLight = mix(outgoingLight, outgoingLight*vec3(.52,1.04,.89)+.065*spark,flow*.83);
        }
        if (rime && vLayer.x == 13.) {
          float mask = 1.-smoothstep(ignition*110.-13., ignition*110.+8., xy.y);
          outgoingLight += .93*spark*mask + lit*1.12*smoothstep(525.,551.,xy.y);
        }
        if (vLayer.x == 8. || (vLayer.x == 13. && xy.y > 400.)) {
          float veins = max(0., fire ? diffuseColor.r - diffuseColor.g : diffuseColor.b - diffuseColor.r);
          outgoingLight += spark * veins * smoothstep(311., 412., xy.y) * (1.6 + 5.*ignition);
        }
        if (vFacet.y == 1.) {
          float dist = length(xy - gem.xy) / gem.z;
          outgoingLight += spark * (.25 + 2.1*ignition) * exp(-1.6*dist*dist);
        }
        #include <opaque_fragment>
      `,
    );
  };
  return charge;
}
