import * as T from "three";

// The mask uses the same rest-space projections as the skin. Eyes remain
// in their sockets when a head turns and vanish behind the far temple.
export function awakening(material: T.MeshStandardMaterial, fire: boolean) {
  const charge = { value: 0 };
  const compile = material.onBeforeCompile;
  material.customProgramCacheKey = () => "awakened-brocade";
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.ignition = charge;
    shader.uniforms.fire = { value: fire };
    shader.fragmentShader = "uniform float ignition; uniform bool fire;\n" + shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      /* glsl */ `
        vec2 xy = vec2(vSheet.x, 1.-vSheet.w) * vec2(1536.,1024.);
        vec3 spark = fire ? vec3(1.,.19,.009) : vec3(.06,.53,1.);
        if (vLayer.x == 1.) {
          vec2 brow = fire ? vec2(308.,57.5) : vec2(307.5,76.5);
          vec2 d = xy - brow;
          d.x = abs(d.x) - (fire ? 16.8 : 15.5);
          float iris = length(d / vec2(5.3,2.7));
          float eye = (exp(-1.6*iris*iris) * 3.6 + .22*exp(-.18*iris*iris));
          float faceWeight = smoothstep(.37,.79,vFacet.x) * smoothstep(.07,.68,vFacet.z);
          vec3 lit = fire ? vec3(1.,.78,.15) : vec3(.61,.23,1.);
          outgoingLight += mix(spark,lit,ignition) * eye * (.42 + 2.8*ignition) * faceWeight;
          if (fire) {
            float runes = 1. - smoothstep(31., 45., xy.y);
            outgoingLight += vec3(1.,.38,.04)*runes*diffuseColor.r*(.32+ignition*2.);
          }
        }
        if (!fire && (vLayer.x == 1. || vLayer.x == 13.)) {
          // Silver spreads up the dark locks, preserving the combed detail.
          float hairline = 50. - 9.*sin((xy.x-306.)*.084) - 3.*sin(xy.x*.62);
          float mask = vLayer.x == 13. ? 1. : (1.-smoothstep(hairline-6.,hairline+4.,xy.y));
          float rise = smoothstep(0., 1., ignition*1.5 - .011*xy.y);
          outgoingLight += vec3(.29,.61,1.08) * (.052+1.46*thread) * mask * rise;
        }
        if (vLayer.x == 8.) {
          float veins = max(0., fire ? diffuseColor.r - diffuseColor.g : diffuseColor.b - diffuseColor.r);
          outgoingLight += spark * veins * smoothstep(311., 412., xy.y) * (1.6 + 5.*ignition);
        }
        if (vFacet.y == 1.) {
          vec2 centre = fire ? vec2(311.,266.) : vec2(311.,204.);
          float gem = length((xy-centre) / (fire ? 27. : 19.));
          outgoingLight += spark * (.25 + 2.1*ignition) * exp(-1.6*gem*gem);
        }
        #include <opaque_fragment>
      `,
    );
  };
  return charge;
}
