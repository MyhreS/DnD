import { MathUtils, type OrthographicCamera } from "three";
import { duration } from "./actionClock";
import bounds from "./motion/bounds.json";

const sweeps: Record<string, number[]> = bounds;
const step = Math.PI / 6;

// Bounds hold the highest point and twelve distances from the origin.
// Intersect the two bordering planes to enclose views between samples.
function extent(box: number[], angle: number) {
  const turn = MathUtils.euclideanModulo(angle, 2 * Math.PI);
  const i = Math.floor(turn / step) % 12;
  const delta = turn - i * step;
  return (box[i + 1] * Math.sin(step - delta) + box[(i + 1) % 12 + 1] * Math.sin(delta)) / Math.sin(step);
}

// Frame the complete gesture once, including the forearms in profile.
// Units are thousandths of the figure's height above its soles.
type Reach = [halfWidth: number, forward: number, back: number, top: number];
const normal: Reach = [301, 345, 235, 1040];
const ranges: Record<string, Reach> = {
  phoenix: [342, 498, 253, 1040], ward: [270, 376, 230, 1040],
  winter: [330, 345, 250, 1110],
};

export function actionFrame(camera: OrthographicCamera) {
  let width = 1, height = 1, middle = .5, floor = 1, span = 1;
  let previous = 0, shift = 0;
  function compose(move?: string, age = -1, angle = 0) {
    let scale = 1, offset = 0;
    if (move && age >= 0) {
      const box = sweeps[move];
      const [side, reach, back, height] = ranges[move] ?? normal;
      const room = width * middle * 1000 / span;
      const face = Math.sin(angle);
      const profile = Math.min(1, 1.6 * Math.abs(face));
      const near = box ? extent(box, angle) : MathUtils.lerp(side, face < 0 ? back : reach, profile);
      const far = box ? extent(box, angle + Math.PI) : MathUtils.lerp(side, face < 0 ? reach : back, profile);
      const top = box?.[0] ?? height;
      const strength = MathUtils.smoothstep(Math.min(age, duration - age), 0, box ? .55 : .86);
      const fit = Math.max(1, (near + far) / (2 * room), top * span / (1000 * floor));
      scale = MathUtils.lerp(1, fit, strength);
      // Pan only by what would otherwise be clipped. The base pose and
      // roomy viewports retain the normal centre and full portrait size.
      offset = strength * (Math.max(0, near - room * fit) - Math.max(0, far - room * fit));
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
