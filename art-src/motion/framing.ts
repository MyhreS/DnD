// Sample the animated skin offline. Twelve support directions enclose each
// complete take, including the sweep of the sleeves between the key poses.
import { Texture, Vector3 } from "three";
import { writeFileSync } from "node:fs";
import { hunterLooks } from "../../src/world/hunterArt";
import { buildHunter } from "../../src/world/rig";
import { duration } from "../../src/world/actionClock";

const directions = Array.from({ length: 12 }, (_, i) => {
  const a = i * Math.PI / 6;
  return [Math.cos(a), Math.sin(a)];
});
const v = new Vector3();
const frames: Record<string, number[]> = {};
for (const { id, actions, magic } of hunterLooks) {
  if (magic) continue;
  const rig = buildHunter(id, new Texture());
  const { mesh } = rig;
  for (const [index, { move }] of actions.entries()) {
    const reach = directions.map(() => 0);
    let top = 1000;
    for (let tick = 0; tick <= duration * 8; tick++) {
      rig.animate(0, 1, tick / 8, index);
      mesh.updateMatrixWorld(true);
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        const { x, y, z } = mesh.getVertexPosition(i, v);
        if (y > top - 65) top = Math.max(top, y + .1 * Math.hypot(x, z));
        for (let j = 0; j < reach.length; j++) {
          const d = directions[j];
          reach[j] = Math.max(reach[j], d[0] * x + d[1] * z);
        }
      }
    }
    frames[move] = [Math.ceil(top + 17), ...reach.map(r => Math.ceil(r + 24))];
  }
  console.log(id, "framed");
  rig.dispose();
}
const lines = Object.entries(frames).map(([key, values]) => '  "' + key + '": ' + JSON.stringify(values));
writeFileSync("src/world/motion/bounds.json", "{\n" + lines.join(",\n") + "\n}\n");
