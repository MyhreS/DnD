import sharp from "sharp";

// A seamless bank of mist. Warp the broad currents before adding
// smaller eddies so wisps follow the flow, even when tiled on a wide TV.
const { sin, floor, exp } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
function value(x, y) {
  const v = sin(x * 39.263 + y * 139.345) * 43758.5453;
  return v - floor(v) - .5;
}
function noise(u, v, period) {
  const x = u * period, y = v * period;
  const a = floor(x), b = floor(y);
  const left = (a % period + period) % period, right = (left + 1) % period;
  const t = smooth(x - a);
  return mix(mix(value(left, b), value(right, b), t),
    mix(value(left, b + 1), value(right, b + 1), t), smooth(y - b));
}
function cloud(x, y, frequency, layers) {
  let sum = 0;
  for (let i = 0; i < layers; i++) {
    sum += noise(x, y, frequency * 2 ** i) * .54 ** i;
  }
  return sum;
}

const width = 1536, height = 480;
const pixels = Buffer.alloc(width * height * 4);
for (let j = 0; j < height; j++) {
  const y = j / height;
  for (let i = 0; i < width; i++) {
    const x = i / width;
    const dx = cloud(x, y * .51 + 4.4, 6, 4);
    const dy = cloud(x, y * .49 - 3.1, 7, 5);
    const u = x + .064 * dx, v = y + .24 * dy;
    const curl = cloud(u, v * .54 + 1, 9, 6);
    const wisps = cloud(u - .018 * curl, v + .12 * curl, 12, 5);
    const bank = exp(-(((v - .58) / .33) ** 2));
    const plume = .44 + .59 * curl + .49 * wisps + .55 * noise(x, y, 4);
    const edge = smooth(Math.min(1, y * 5.5, (1 - y) * 5.5));
    const density = bank * edge * Math.max(0, Math.min(1, plume)) ** 1.45;
    pixels.set([127, 152, 167, Math.round(255 * density)], (i + j * width) * 4);
  }
}
await sharp(pixels, { raw: { width, height, channels: 4 } })
  .webp({ effort: 6, alphaQuality: 94 }).toFile("public/world/hall-mist.webp");
