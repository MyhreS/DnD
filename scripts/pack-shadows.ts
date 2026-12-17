import sharp from "sharp";
import { Texture } from "three";
import appearances from "../src/world/appearances.json";
import { buildHunter } from "../src/world/rig";
import { columns, rows, tileCount, tileSize } from "../src/world/windowShadow";
import { traceWindowShadow } from "./trace-window";

// The pose is planted. Trace the window through the actual skinned mesh
// offline and let the game sample neighbouring angles as the figure turns.
const width = columns * tileSize;
const height = rows * tileSize;
for (const { id } of appearances) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(id)) continue;
  const actor = buildHunter(id, new Texture());
  const atlas = Buffer.alloc(width * height);
  for (let step = 0; step < tileCount; step++) {
    actor.mesh.rotation.y = (step * 2 * Math.PI) / tileCount;
    const shade = traceWindowShadow(actor.mesh);
    const x = (step % columns) * tileSize;
    const y = Math.floor(step / columns) * tileSize;
    for (let j = 0; j < tileSize; j++) {
      for (let i = 0; i < tileSize; i++) {
        atlas[(y + j) * width + x + i] = shade.image.data![4 * (tileSize * j + i) + 3];
      }
    }
    shade.dispose();
  }
  actor.dispose();
  const { size } = await sharp(atlas, { raw: { width, height, channels: 1 } })
    .webp({ lossless: true, effort: 6 })
    .toFile("public/world/hunters/" + id + "-shadow.webp");
  console.log(id, tileCount, "poses", size, "bytes");
}
