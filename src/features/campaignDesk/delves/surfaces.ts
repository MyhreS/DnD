// Repeating world-aligned materials. A fixed seed keeps the same chips and
// grain under the cursor at every zoom, including on the external display.
const textures = new Map<string, HTMLCanvasElement>();
export function material(
  ctx: CanvasRenderingContext2D,
  name: string,
  base: string,
) {
  let tile = textures.get(name);
  if (!tile) {
    tile = document.createElement("canvas");
    tile.width = tile.height = 512;
    const t = tile.getContext("2d")!;
    t.fillStyle = base;
    t.fillRect(0, 0, 512, 512);
    let seed = 1387;
    function rand() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    if (name === "Stone" || name === "Timber" || name === "Slate") {
      const h = name === "Timber" ? 16 : name === "Slate" ? 32 : 64,
        w = name === "Timber" ? 256 : h * 2;
      for (let y = 0; y < 512; y += h)
        for (let x = (y / h) % 2 ? -w / 2 : 0; x < 512; x += w) {
          const light = Math.floor(rand() * 22);
          t.fillStyle = "rgba(34,31,32," + light / 100 + ")";
          t.fillRect(x, y, w, h);
          t.lineWidth = 1.8;
          t.strokeStyle = "#1b191a6b";
          t.strokeRect(x, y, w, h);
          t.fillStyle = "#fff4d432";
          t.fillRect(x + 2, y + 2, w - 4, 1);
          t.fillRect(x + 2, y + 2, 1, h - 4);
          if (name === "Timber") {
            t.fillStyle = "#1009017d";
            t.fillRect(x + 5, y + 6, 3, 3);
            for (let k = 0; k < 7; k++)
              t.fillRect(x + rand() * 140, y + rand() * 15, rand() * 110, 0.28);
          } else if (rand() < 0.24) {
            t.beginPath();
            t.moveTo(x + w * 0.4, y);
            t.lineTo(x + w * 0.43, y + h * 0.2);
            t.lineTo(x + w * 0.38, y + h * 0.27);
            t.lineTo(x + w * 0.39, y + h * 0.5);
            t.lineWidth = 0.8;
            t.stroke();
          }
        }
    }
    for (let i = 0; i < 16000; i++) {
      const x = rand() * 512,
        y = rand() * 512,
        r = Math.pow(rand(), 6) * 13 + 0.6;
      t.fillStyle = rand() < 0.5 ? "#fff5da0c" : "#16131812";
      t.beginPath();
      t.ellipse(x, y, r, name === "Water" ? 0.5 : r * 0.68, 0, 0, Math.PI * 2);
      t.fill();
    }
    const data = t.getImageData(0, 0, 512, 512);
    for (let i = 0; i < data.data.length; i += 4) {
      const amount = rand() * 27 - 13;
      for (let c = 0; c < 3; c++) data.data[i + c] += amount;
    }
    t.putImageData(data, 0, 0);
    textures.set(name, tile);
  }
  const pattern = ctx.createPattern(tile, "repeat");
  pattern?.setTransform(new DOMMatrix().scale(1 / 64));
  return pattern ?? base;
}
