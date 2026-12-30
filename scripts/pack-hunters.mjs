// Runtime texture atlases retain all three orthographic views and the
// original alpha. The separate square front is used by lists and as the
// no-WebGL portrait, with the same head and shoe positions as the rig.
import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import appearances from "../src/world/appearances.json" with { type: "json" };

// Give mipmaps an inset of real fabric colour outside the cut edge. A
// matching offset in the shader recovers the silhouette from the alpha.
// Reflect the nearest interior texels so oblique sections of the rig can
// borrow a small patch of lining rather than stretching a single pixel.
async function paddedAtlas(source) {
  const {
    data,
    info: { width, height },
  } = await source.clone().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const output = Buffer.from(data);
  const nearest = new Int32Array(width * height).fill(-1);
  const queue = new Int32Array(width * height);
  let count = 0;
  const opaque = (i) => data[4 * i + 3] > 220;
  for (let i = 0; i < nearest.length; i++) {
    if (opaque(i)) {
      nearest[i] = i;
      if (!opaque(i - 1) || !opaque(i + 1) || !opaque(i - width) || !opaque(i + width)) queue[count++] = i;
    }
  }
  let start = 0;
  for (let layer = 0; layer < 52; layer++) {
    const end = count;
    for (; start < end; start++) {
      const p = queue[start];
      for (const n of [p - 1, p + 1, p - width, p + width]) {
        if (nearest[n] !== -1 || Math.abs((n % width) - (p % width)) > 1) continue;
        const edge = nearest[p];
        const inset = edge + edge - n;
        const src = 4 * (opaque(inset) ? inset : edge);
        for (let k = 0; k < 3; k++) output[4 * n + k] = data[src + k];
        nearest[n] = edge;
        queue[count++] = n;
      }
    }
  }
  for (let i = 3; i < output.length; i += 4) output[i] = Math.round(64 + (data[i] * 191) / 255);
  return sharp(output, { raw: { width, height, channels: 4 } });
}

await mkdir("public/world/hunters", { recursive: true });
for (const { id: hunter, center } of appearances) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(hunter)) continue;
  // These three now ship directly as hooded WebP turnarounds.
  if (["gravehand", "crimson", "bloodbound"].includes(hunter)) continue;
  const source = sharp("art-src/hunters/" + hunter + ".png");
  const { width, height, hasAlpha } = await source.metadata();
  if (!hasAlpha || width < 1500 || height < 1000) throw Error("Unexpected turnaround for " + hunter);
  const atlas = await paddedAtlas(source);
  await atlas
    .webp({ quality: 97, alphaQuality: 100, effort: 6 })
    .toFile("public/world/hunters/" + hunter + ".webp");
  const left = Math.floor(height / 2) - center;
  const end = hunter === "warden" ? 609 : hunter === "palesaint" ? 566 : 580;
  // In the Saint's turnaround the profile boot extends a little further
  // left than the front hand. Isolate that corner without trimming the claw.
  const toes = hunter === "palesaint" ? [{
    input: { create: { width: 48, height: 84, channels: 4, background: "#000" } },
    top: height - 84, left: left + end - 48, blend: "dest-out",
  }] : [];
  await source
    .clone()
    .extract({ top: 0, left: 0, width: end, height })
    .extend({ top: 0, bottom: 0, left, right: height - end - left, background: "#0000" })
    .composite(toes)
    .webp({ quality: 94, alphaQuality: 100, effort: 6 })
    .toFile("public/world/" + hunter + ".webp");
}
