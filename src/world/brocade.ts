import * as T from "three";

const channels = /* glsl */ `
  varying vec3 vTailoringPoint;
  varying vec4 vGarment;
  varying vec4 vSheet;
  varying vec3 vFacet;
  varying vec4 vLayer;
`;

// Sample uninterrupted cloth under the belt where the original front
// artwork would project detail onto the robe. Coordinates are in pixels.
const beltGear: Record<string, T.Vector4> = {
  bellknight: new T.Vector4(277, 33, 120, 547),
  rook: new T.Vector4(307, 42, 99, 480),
  tidereader: new T.Vector4(281, 52, 118, 526),
  gravehand: new T.Vector4(258, 47, 82, 489),
};

// The costume is anchored to rest positions, not screen pixels. Blend
// calibrated front, profile and back views on the curved seams. The rims
// of plates and folds carry a different finish from cloth and skin.
export function brocade(sheet: T.Texture, fitted: boolean, id: string) {
  const material = new T.MeshStandardMaterial({ side: T.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.fitted = { value: fitted };
    shader.uniforms.beltGear = { value: beltGear[id] ?? new T.Vector4() };
    shader.uniforms.mirrorPlate = { value: id === "bellknight" };
    shader.uniforms.tailoring = { value: sheet };
    shader.vertexShader =
      channels +
      /* glsl */ `
      attribute vec4 garment;
      attribute vec4 projections;
      attribute vec4 facet;
      attribute vec2 liningUV;
    ` +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        /* glsl */ `
      #include <begin_vertex>
      vTailoringPoint = position;
      vSheet = projections;
      vGarment = garment;
      vLayer = vec4(facet.zw, liningUV);
      // A hand can turn while the root stands still. Choose the painting
      // using the orientation of the weighted skin at this vertex.
      vec3 forward = mat3(modelMatrix) * skinMatrix[2].xyz;
      vFacet = vec3(facet.xy, forward.z / max(length(forward), 0.000001));
    `,
      );
    shader.fragmentShader =
      channels +
      "uniform sampler2D tailoring; uniform bool fitted, mirrorPlate; uniform vec4 beltGear;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          /* glsl */ `
        vec4 front = texture2D(tailoring, vSheet.xw);
        float temple = !fitted && vLayer.x == 1. ? 0.011 * smoothstep(0., 0.38, vFacet.x) * smoothstep(0.12,0.5,abs(vFacet.z)) : 0.;
        vec4 side = texture2D(tailoring, vSheet.yw + vec2(temple, 0.));
        vec4 rear = texture2D(tailoring, vSheet.zw);
        // There is just one articulated eye. Fill the two painted irises
        // with sinew under the socket, blending colours across the rim.
        if (vLayer.x == 9. && vSheet.x != vSheet.z) {
          float y = (1. - vSheet.w) * 1024.;
          float f = length(vec2(vSheet.x * 1536. - 400., y - 176.) / vec2(34., 21.));
          float s = length(vec2(vSheet.y * 1536. - 760., y - 169.) / vec2(38., 23.));
          front = mix(rear, front, smoothstep(0.92, 1.42, f));
          side = mix(rear, side, smoothstep(0.92, 1.42, s));
        }
        float yaw = vFacet.z;
        float signedFace = vFacet.x;
        float bias = smoothstep(0.66, 1.0, abs(yaw));
        float profile = 1.0 - smoothstep(0.28, 0.74, abs(yaw));
        // Keep the projection tied to the visible side of a curved sleeve
        // or collar. Only settle fully onto a painting as it faces us.
        float view = fitted ? 0.14 + 0.86 * smoothstep(0.86, 1., abs(yaw)) : 0.32 + 0.68 * bias;
        float facing = mix(signedFace, yaw, view);
        float edge = smoothstep(0.18, 0.68, abs(facing));
        float seam = mix(1.0 - edge, 1.0, profile);
        if (vLayer.x >= 8.5) {
          // Keep the motifs fixed to the flesh through an oblique turn.
          float straightOn = smoothstep(.82, .999, abs(yaw));
          facing = mix(signedFace, yaw, .68 * straightOn);
          seam = max(1. - smoothstep(.11, .57, abs(facing)), .73 * smoothstep(.73, 1., profile));
          if (vLayer.y > 0.) side = mix(side, texture2D(tailoring, vec2(vLayer.z, vSheet.w)), vLayer.y);
        } else if (fitted && vLayer.y > 0.) {
          if (beltGear.x > 0. && vFacet.y < 1.) {
            float x = vSheet.x * 1536. - beltGear.x;
            float y = (1. - vSheet.w) * 1024.;
            float along = smoothstep(beltGear.y - 5., beltGear.y + 4., x) * (1. - smoothstep(beltGear.z, beltGear.z + 5., x));
            float below = smoothstep(384., 400., y) * (1. - smoothstep(beltGear.w, beltGear.w + 8., y));
            vec2 fabricUV = vec2(mirrorPlate ? (beltGear.x - x) / 1536. : vSheet.z, vSheet.w);
            front = mix(front, texture2D(tailoring, fabricUV), along * below);
          }
          vec4 fabric = mix(rear, front, smoothstep(-0.6, 0.6, signedFace));
          if (vLayer.x == 4. || vLayer.w > 0.) {
            vec4 panel = texture2D(tailoring, vec2(vLayer.z, vSheet.w));
            front = mix(front, panel, vLayer.w);
            rear = mix(rear, panel, vLayer.w);
            fabric = mix(fabric, panel, max(vLayer.w, 0.86));
          }
          side = mix(side, fabric, vLayer.y);
        }
        bool muzzle = vLayer.x > 5.5 && vLayer.x < 7.5;
        if (muzzle) {
          // Both muzzle paintings use the 1536 × 1024 turnaround. Mask the
          // original enamel on the face under the sculpted teeth, sampling
          // a narrow strip beside each tooth to keep the beard continuous.
          bool boar = vLayer.x < 6.5;
          vec2 chart = vec2(1536., 1024.);
          vec2 chin = boar ? vec2(279.5, 109.) : vec2(292.5, 114.);
          vec2 size = boar ? vec2(14., 20.) : vec2(4.5, 6.5);
          vec2 point = vec2(vSheet.x, 1. - vSheet.w) * chart - chin;
          float tooth = boar ? 32. : 15.5;
          float offset = abs(point.x) - tooth;
          float cheek = length(vec2(offset, point.y) / size);
          float profileOffset = vSheet.y * chart.x - (boar ? 673. : 687.);
          float jaw = length(vec2(profileOffset, point.y) / size);
          if (cheek < 1.) {
            float u = chin.x + sign(point.x) * (tooth - size.x * 1.12 + offset * 0.25);
            vec3 fur = texture2D(tailoring, vec2(u / chart.x, vSheet.w)).rgb;
            front.rgb = mix(fur, front.rgb, smoothstep(0.77, 1., cheek));
          }
          if (jaw < 1.) {
            float u = vSheet.y + (size.x * 1.15 - profileOffset * 0.75) / chart.x;
            vec3 fur = texture2D(tailoring, vec2(u, vSheet.w)).rgb;
            side.rgb = mix(fur, side.rgb, smoothstep(0.78, 1., jaw));
          }
        }
        bool face = vLayer.x == 1. || muzzle;
        if (face && !fitted) {
          facing = mix(signedFace, yaw, bias);
          seam = max(smoothstep(0.61,1.0,profile), 1.0 - smoothstep(0.30, 0.58, abs(facing)));
        } else if (face) {
          // A frontal projection must end at the temples. Wrapping the eye
          // around the back of the skull repeats it in three-quarter views.
          facing = mix(signedFace, yaw, 0.36 * smoothstep(0.94, 1., abs(yaw)));
          seam = muzzle
            ? max(1. - smoothstep(0.06, 0.32, abs(yaw)), 1. - smoothstep(0.49, 0.8, abs(facing)))
            : max(smoothstep(0.38, 0.88, profile), 1. - smoothstep(0.32, 0.68, abs(facing)));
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
        float cut = fitted ? smoothstep(0.957, 1., max(abs(yaw), 1. - abs(yaw))) : smoothstep(0.56, 0.98, straight);
        // A fully sculpted appendage supplies its own outline. The space
        // between fingers in one view must not punch through another.
        // Alpha outlines the silhouette, but transparent pixels in a single
        // projection must not cut holes where another view has cloth.
        float available = max(max(mask.x, mask.y), mask.z);
        if (vLayer.x < 8.5 && (available < 0.04 || (coverage < cut * 0.36 && available < 0.64))) discard;
        vec3 donor = (0.055 + w) * mask * vec3(1. + yaw, 1.6, 1. - yaw);
        vec3 blend = w * mask + (donor + 0.035 * mask) * (1.0 - coverage) * 1.9;
        blend /= max(dot(blend, vec3(1.)), 0.001);
        vec3 albedo = mat3(front.rgb, side.rgb, rear.rgb) * blend;
        diffuseColor.rgb = mix(vGarment.rgb, albedo, 0.92 + 0.08 * coverage);
        // The teeth extend past the cheeks. Keep their enamel in profile.
        if (vLayer.x == 5.) diffuseColor.rgb = mix(vGarment.rgb, albedo, 0.86);
        if (vLayer.x == 4.) {
          float lining = max(fitted ? 0. : vLayer.y, gl_FrontFacing ? 0. : 0.89);
          vec4 swatch = texture2D(tailoring,vec2(vLayer.z,vSheet.w));
          vec3 liningColour = mix(albedo, swatch.rgb, swatch.a);
          diffuseColor.rgb = mix(diffuseColor.rgb, liningColour * 0.68, lining * (fitted ? 1. - profile : 1.) * smoothstep(-0.8, 0.1, yaw));
        }
        // Work in the undeformed coat pattern so stitched details move with the torso.
        float haberdashery = 0.;
        if (vLayer.x == 0. || vLayer.x == 4. || vLayer.x == 8.) {
          vec3 pt = vTailoringPoint;
          float down = 1000. - pt.y;
          float halfWidth = abs(pt.x);
          float coat = smoothstep(136., 175., down) * (1. - smoothstep(800., 950., down));
          float grey = dot(diffuseColor.rgb, vec3(.25,.63,.12));
          vec3 dyed = mix(diffuseColor.rgb, grey * vec3(.57,.62,.73), .57);
          if (vLayer.x == 4.) dyed = mix(dyed, grey * vec3(.85,.29,.31), .52);
          diffuseColor.rgb = mix(diffuseColor.rgb,dyed,coat);
          if (vLayer.x == 0. && pt.z > 22. && down > 163. && down < 349. && halfWidth < 90.) {
            float aa = clamp(fwidth(down) + fwidth(halfWidth), .65, 4.);
            float edge = 49. - (down - 165.) * .28;
            float lapel = halfWidth - edge;
            float fold = smoothstep(-aa,aa,lapel) * (1. - smoothstep(15.,25.,lapel));
            float stud = length(vec2(halfWidth - 24.,mod(down-240.,26.)-13.));
            float buttons = (1. - smoothstep(3.-aa,3.+aa,stud)) * step(240.,down);
            float piping = (1. - smoothstep(.2,1.3+aa,abs(lapel))) * (1.-smoothstep(290.,335.,down));
            float chain = abs(down - 296. + .019 * (pt.x-49.) * (pt.x-49.));
            float links = (1.-smoothstep(.25,1.6+aa,chain)) * step(24.,pt.x) * step(pt.x,74.);
            haberdashery = max(buttons,max(.48*piping,links));
            diffuseColor.rgb *= 1.-.53*fold;
            diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.52,.289,.093)*(.68+grey),haberdashery);
          }
        }
        if (vLayer.x == 13.) {
          // Oilskin and wool follow the rest pose, including on the back.
          vec2 weave = vTailoringPoint.xy + vec2(.5,-.3)*vTailoringPoint.z;
          float grain = sin(weave.x*1.9)*cos(weave.y*2.3);
          float wear = sin(weave.x*.13+weave.y*.21)*sin(weave.y*.09);
          diffuseColor.rgb = vGarment.rgb * (1.14 + .15*wear + .12*grain*(1.-smoothstep(.6,2.,fwidth(weave.x))));
        }
        float thread = sqrt(max(0.0, dot(diffuseColor.rgb, vec3(0.25,0.62,0.13))));
        float metal = clamp(.75*haberdashery + vGarment.a + (thread - 0.23) * 0.67, 0., 0.96);
        // Keep wet tissue dielectric. A narrow moving reflection on the
        // cornea and droplets sits over the broader sheen of the tendons.
        bool wet = vLayer.x > 8.5 && vLayer.x < 11.5;
        bool glassy = wet && vLayer.x > 9.5;
        if (wet || vLayer.x == 12.) metal = 0.;
      `,
        )
        .replace("#include <roughnessmap_fragment>", `
          float roughnessFactor = wet ? (glassy ? 0.23 : 0.34) : vLayer.x == 12. ? 0.55 : mix(0.92, 0.34, metal);
        `)
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor = 0.63 * metal;")
        .replace(
          "#include <normal_fragment_maps>",
          /* glsl */ `
        // High-frequency relief in the engraving catches the long window
        // and warm fill as the user rotates a sleeve past the light.
        vec2 ridge = clamp(vec2(dFdx(thread), dFdy(thread)), -0.27, 0.27);
        normal = normalize(normal - vec3(ridge * (glassy ? 0.08 : 0.59 + 0.8 * metal), 0.0));
      `,
        )
        .replace(
          "#include <opaque_fragment>",
          /* glsl */ `
        outgoingLight += diffuseColor.rgb * (0.27 + 0.4 * metal);
        if (vLayer.x == 10.) outgoingLight += diffuseColor.rgb * 0.38;
        if (vLayer.x == 11.) outgoingLight += vec3(0.09, 0.095, 0.115) * pow(1. - saturate(normal.z), 2.);
        if (vLayer.x == 3.) outgoingLight += diffuseColor.rgb * smoothstep(0.29,0.82,thread) * 1.2;
        #include <opaque_fragment>
      `,
        );
  };
  return material;
}
