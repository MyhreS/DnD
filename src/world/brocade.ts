import * as T from "three";

const channels = /* glsl */ `
  varying vec4 vGarment;
  varying vec4 vSheet;
  varying vec3 vFacet;
  varying vec3 vLayer;
`;

// The costume is anchored to rest positions, not screen pixels. Blend
// calibrated front, profile and back views on the curved seams. The rims
// of plates and folds carry a different finish from cloth and skin.
export function brocade(sheet: T.Texture) {
  const material = new T.MeshStandardMaterial({ side: T.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.tailoring = { value: sheet };
    shader.vertexShader =
      channels +
      /* glsl */ `
      attribute vec4 garment;
      attribute vec4 projections;
      attribute vec4 facet;
      attribute float liningUV;
    ` +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        /* glsl */ `
      #include <begin_vertex>
      vSheet = projections;
      vGarment = garment;
      vLayer = vec3(facet.zw, liningUV);
      vFacet = vec3(facet.xy, normalize(modelMatrix[2].xyz).z);
    `,
      );
    shader.fragmentShader =
      channels +
      "uniform sampler2D tailoring;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          /* glsl */ `
        vec4 front = texture2D(tailoring, vSheet.xw);
        float temple = vLayer.x == 1. ? 0.011 * smoothstep(0., 0.38, vFacet.x) * smoothstep(0.12,0.5,abs(vFacet.z)) : 0.;
        vec4 side = texture2D(tailoring, vSheet.yw + vec2(temple,0.));
        vec4 rear = texture2D(tailoring, vSheet.zw);
        float yaw = vFacet.z;
        float signedFace = vFacet.x;
        float bias = smoothstep(0.66, 1.0, abs(yaw));
        float profile = 1.0 - smoothstep(0.0, 0.78, abs(yaw));
        float facing = mix(signedFace, yaw, 0.32 + 0.68 * bias);
        float edge = smoothstep(0.18, 0.68, abs(facing));
        float seam = mix(1.0 - edge, 1.0, profile);
        if (vLayer.x == 1.) {
          // Anchor the face to the skull. Keep the seam at the temples
          // so both eyes stay in place, even half way through a turn.
          facing = mix(signedFace, yaw, bias);
          seam = max(smoothstep(0.61,1.0,profile), 1.0 - smoothstep(0.30, 0.58, abs(facing)));
        }
        if (vLayer.x == 2.) {
          facing = -1.;
          seam = smoothstep(0.56,1.0,profile);
        }
        vec3 w = vec3(step(0.0, facing) * (1.0 - seam), seam, step(facing, 0.0) * (1.0 - seam));
        w = mix(w, vec3(1., 0., 0.), vFacet.y);
        vec3 mask = clamp((vec3(front.a, side.a, rear.a) * 255. - 64.) / 191., 0., 1.);
        float coverage = dot(w, mask);
        // Prefer a nearby covered projection at an oblique angle. Let
        // the matching view trim the fine edges as it comes face-on.
        float straight = max(bias, profile);
        float cut = smoothstep(0.56, 0.98, straight);
        if (coverage < cut * 0.36 || max(max(mask.x, mask.y), mask.z) < 0.04) discard;
        vec3 donor = (0.055 + w) * mask * vec3(1. + yaw, 1.6, 1. - yaw);
        vec3 blend = w * (0.12 + mask) + donor * (1.0 - coverage) * 1.9;
        blend /= max(dot(blend, vec3(1.)), 0.001);
        vec3 albedo = mat3(front.rgb, side.rgb, rear.rgb) * blend;
        diffuseColor.rgb = mix(vGarment.rgb, albedo, 0.92 + 0.08 * coverage);
        if (vLayer.x == 4.) {
          float lining = max(vLayer.y, gl_FrontFacing ? 0. : 0.89);
          vec3 liningColour = texture2D(tailoring,vec2(vLayer.z,vSheet.w)).rgb;
          diffuseColor.rgb = mix(diffuseColor.rgb, liningColour * 0.68, lining * smoothstep(-0.8, 0.1, yaw));
        }
        float thread = sqrt(max(0.0, dot(diffuseColor.rgb, vec3(0.25,0.62,0.13))));
        float metal = clamp(vGarment.a + (thread - 0.23) * 0.67, 0., 0.96);
      `,
        )
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(0.92, 0.34, metal);")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor = 0.63 * metal;")
        .replace(
          "#include <normal_fragment_maps>",
          /* glsl */ `
        // High-frequency relief in the engraving catches the long window
        // and warm fill as the user rotates a sleeve past the light.
        vec2 ridge = clamp(vec2(dFdx(thread), dFdy(thread)), -0.27, 0.27);
        normal = normalize(normal - vec3(ridge * (0.59 + 0.8 * metal), 0.0));
      `,
        )
        .replace(
          "#include <opaque_fragment>",
          /* glsl */ `
        outgoingLight += diffuseColor.rgb * (0.27 + 0.4 * metal);
        if (vLayer.x == 3.) outgoingLight += diffuseColor.rgb * smoothstep(0.29,0.82,thread) * 1.2;
        #include <opaque_fragment>
      `,
        );
  };
  return material;
}
