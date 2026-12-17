import * as T from "three";
import { columns, rows, tileCount, tileSize } from "./windowShadow";

// Reflection of the actual skinning pass. The mirror shares its skeleton
// with the hunter, including the animated hem, and has no second animation.
export function wetStone(actor: T.SkinnedMesh, atlas: T.Texture) {
  const reflection = new T.ShaderMaterial({
    transparent: true,
    uniforms: { atlas: { value: atlas }, yaw: { value: 1 } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      attribute vec4 projections;
      varying vec4 vUV;
      varying float vHeight;
      void main() {
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vHeight = transformed.y;
        vUV = projections;
        #include <project_vertex>
        gl_Position.x += sin(gl_Position.y * 487.0) * 0.0014 * smoothstep(0., 0.36, vHeight);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D atlas;
      uniform float yaw;
      varying vec4 vUV;
      varying float vHeight;
      void main() {
        if (vHeight > 0.49) discard;
        float u = abs(yaw) > 0.68 ? (yaw > 0.0 ? vUV.x : vUV.z) : vUV.y;
        vec3 tint = texture2D(atlas, vec2(u, vUV.w)).rgb;
        float striation = sin(gl_FragCoord.y * 1.9 + sin(gl_FragCoord.x * 0.052) * 3.4);
        float alpha = (0.26 + 0.095 * striation) * (1. - smoothstep(0., 0.49, vHeight));
        gl_FragColor = vec4(tint * 0.64 + vec3(0.004, 0.007, 0.011), alpha);
        #include <colorspace_fragment>
      }`,
  });
  const mirror = new T.SkinnedMesh(actor.geometry, reflection);
  mirror.bindMode = T.DetachedBindMode;
  mirror.bind(actor.skeleton, new T.Matrix4());
  mirror.scale.y = -1;
  mirror.frustumCulled = false;
  mirror.renderOrder = -2;
  return mirror;
}

export function soleShadow() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d")!;
  const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "#040407");
  gradient.addColorStop(0.49, "#030203f9");
  gradient.addColorStop(0.66, "#06040583");
  gradient.addColorStop(1, "#02030300");
  c.fillStyle = gradient;
  c.fillRect(0, 0, 128, 128);
  return new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false });
}

export function castShadow() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      atlas: { value: null as T.Texture | null },
      angle: { value: 0 },
      soles: { value: [new T.Vector4(), new T.Vector4()] },
    },
    vertexShader: /* glsl */ `
      attribute vec2 shadowOffset;
      uniform float angle;
      uniform vec4 soles[2];
      varying vec4 vUV;
      varying vec4 vBoot;
      void main() {
        vUV = vec4(uv, shadowOffset);
        // Undo the hunter's turn to measure distance in each sole's ellipse.
        float c = cos(angle), s = sin(angle);
        vec2 p = mat2(c, s, -s, c) * vec2(position.x, -position.y);
        vBoot = vec4((p - soles[0].xy) / soles[0].zw, (p - soles[1].xy) / soles[1].zw);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 vUV;
      varying vec4 vBoot;
      uniform sampler2D atlas;
      uniform float angle;
      const vec2 grid = vec2(${columns}.,${rows}.);
      float sampleShadow(float stepIndex, vec2 local) {
        float i = mod(stepIndex, ${tileCount}.);
        vec2 cell = vec2(mod(i, grid.x), floor(i / grid.x));
        return texture2D(atlas, (cell + local) / grid).r;
      }
      void main() {
        float distance2 = min(dot(vBoot.xy, vBoot.xy), dot(vBoot.zw, vBoot.zw));
        vec2 uv = vUV.xy + vUV.zw * smoothstep(1., 4., distance2);
        float halfTexel = 0.5 / ${tileSize}.;
        vec2 local = clamp(uv, halfTexel, 1. - halfTexel);
        float frame = angle * (${tileCount}. / 6.28318530718);
        float shadow = mix(sampleShadow(floor(frame), local), sampleShadow(floor(frame)+1., local), fract(frame));
        gl_FragColor = vec4(.012,.014,.024,shadow * .72);
      }`,
  });
}
