import { MathUtils, type OrthographicCamera } from "three";
import { duration } from "./actionClock";

// Room for the complete motion, in the same units as the rig. Use the
// whole sweep, not a moving bounding box that chases a weapon every frame.
// The front and back extents differ when a blade or glove points forward.
type Reach = [halfWidth: number, forward: number, back: number, top: number];
const swing: Reach = [334, 582, 250, 1164];
const falcon: Reach = [371, 498, 247, 1090];
const bow: Reach = [262, 456, 217, 1060];
const shield: Reach = [269, 448, 227, 1030];
const claw: Reach = [312, 562, 260, 1030];
const light: Reach = [354, 396, 239, 1040];
const normal: Reach = [299, 379, 235, 1040];
const ranges: Record<string, Reach> = {
  cleave: swing, axe: swing, sparks: swing, molten: swing, rapier: [343, 499, 235, 1081],
  lights: light, fog: light,
  falcon, release: falcon, raven: [427, 569, 285, 1040],
  shield, sun: shield, forge: shield, loose: bow, draw: bow, rend: claw, drain: claw,
  halo: [331, 451, 287, 1147], break: [331, 421, 287, 1040],
  slam: [271, 354, 330, 1040], quake: [277, 354, 330, 1040],
  gore: [276, 298, 331, 1040], courtesy: [264, 245, 331, 1040],
  moon: [280, 363, 438, 1040], phoenix: [342, 498, 253, 1040],
  thorns: [258, 347, 234, 1130], ward: [270, 376, 230, 1040],
};

export function actionFrame(camera: OrthographicCamera) {
  let width = 1, height = 1, middle = .5, floor = 1, span = 1;
  let previous = 0, shift = 0;
  function compose(move?: string, age = -1, angle = 0) {
    let scale = 1, offset = 0;
    if (move && age >= 0) {
      const [side, reach, back, top] = ranges[move] ?? normal;
      const room = width * middle * 1000 / span;
      const face = Math.sin(angle);
      const profile = Math.min(1, 1.6 * Math.abs(face));
      const near = MathUtils.lerp(side, reach, profile);
      const far = MathUtils.lerp(side, back, profile);
      const strength = MathUtils.smoothstep(age, 0, .86) * (1 - MathUtils.smoothstep(age, duration - .93, duration));
      const fit = Math.max(1, (near + far) / (2 * room), top * span / (1000 * floor));
      scale = MathUtils.lerp(1, fit, strength);
      // Pan only by what would otherwise be clipped. The base pose and
      // roomy viewports retain the normal centre and full portrait size.
      offset = Math.sign(face) * strength * (Math.max(0, near - room * fit) - Math.max(0, far - room * fit));
    }
    const units = 2.25 * scale / span;
    if (units === previous && offset === shift) return;
    previous = units;
    shift = offset;
    camera.left = -width * middle * units + .00225 * shift;
    camera.right = width * (1 - middle) * units + .00225 * shift;
    camera.top = floor * units;
    camera.bottom = (floor - height) * units;
    camera.updateProjectionMatrix();
  }
  return {
    compose,
    size(w: number, h: number, x: number, ground: number, figure: number) {
      width = w;
      height = h;
      middle = x;
      floor = ground;
      span = Math.max(1, figure);
      previous = 0;
      compose();
    },
  };
}
