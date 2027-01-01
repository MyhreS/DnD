import { roomKey } from "./partitions";
import { blocks, footprint } from "./fixtures";
import { propVisible } from "./propLinks";
import { reach, blinded } from "./senses";
import { observers, propLights } from "./visible";
import { sightFan } from "./sight";
import { lights, type Piece } from "./model";
import { openings, leafShape } from "./obstruction";
import { doorInk } from "./doors";
import { material } from "./surfaces";
import type { Plan } from "./model";
import { beam, key, point } from "./model";
import { axis, type XY, type Drawing } from "./vector";

type Ink = CanvasRenderingContext2D;
export function trace(lines: XY[][], close = true) {
  const path = new Path2D();
  for (const pts of lines) {
    if (!pts.length) continue;
    path.moveTo(...pts[0]);
    for (const p of pts.slice(1)) path.lineTo(...p);
    if (close) path.closePath();
  }
  return path;
}

const cached = new WeakMap<
  Drawing["layers"][number],
  { areas: { path: Path2D; bounds: number[] }[]; walls: Path2D }
>();
export const stone: Record<string, string> = {
  Stone: "#918574",
  Slate: "#63717a",
  Water: "#38616b",
  Timber: "#98684a",
  Moss: "#69725a",
  Ash: "#776964",
};
export type View = {
  grid: boolean;
  props: boolean;
  icons?: boolean;
  labels: boolean;
  overlay: boolean;
};
export const initialView: View = {
  grid: true,
  props: true,
  icons: true,
  labels: true,
  overlay: false,
};
function background(
  ctx: Ink,
  l: Drawing["layers"][number],
  grid: boolean,
  images: HTMLImageElement[],
  sources: string[],
) {
  let glyphs = cached.get(l);
  if (!glyphs) {
    glyphs = {
      areas: l.rings.map((r) => {
        const pts = r.flat(),
          xs = pts.map((pt) => pt[0]),
          ys = pts.map((pt) => pt[1]);
        return {
          path: trace(r),
          bounds: [
            Math.min(...xs),
            Math.min(...ys),
            Math.max(...xs),
            Math.max(...ys),
          ],
        };
      }),
      walls: trace(l.lines, false),
    };
    cached.set(l, glyphs);
  }
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const base =
    l.terrain ?? (l.width === 0 ? "Timber" : l.width < 0.1 ? "Slate" : "Stone");
  const matrix = ctx.getTransform(),
    left = -matrix.e / matrix.a,
    top = -matrix.f / matrix.d;
  function pattern(t: typeof l.floorTile) {
    if (!t) return;
    const image = images[t.image];
    if (
      !image?.complete ||
      !image.naturalWidth ||
      image.src !== sources[t.image]
    )
      return;
    const [x, y] = l.rings[0]?.[0]?.[0] ?? l.lines[0]?.[0] ?? [0, 0];
    const result = ctx.createPattern(image, "repeat");
    result?.setTransform(
      new DOMMatrix().translate(x, y).scale(t.span / image.naturalWidth),
    );
    return result;
  }
  const wall = pattern(l.wallTile);
  const surface =
    pattern(l.floorTile) ?? material(ctx, base, stone[base] ?? stone.Stone);
  for (const {
    path,
    bounds: [x1, y1, x2, y2],
  } of glyphs.areas) {
    if (
      x1 > left + ctx.canvas.width / matrix.a + 1 ||
      x2 < left - 1 ||
      y1 > top + ctx.canvas.height / matrix.d + 1 ||
      y2 < top - 1
    )
      continue;
    ctx.fillStyle = l.solid ? "#171a1d" : surface;
    ctx.fill(path, "evenodd");
    if (!l.solid) {
      ctx.save();
      ctx.clip(path, "evenodd");
      const m = ctx.getTransform(),
        x = Math.floor(-m.e / m.a),
        y = Math.floor(-m.f / m.d);
      const w = ctx.canvas.width / m.a + 2,
        h = ctx.canvas.height / m.d + 2;
      if (grid) {
        ctx.beginPath();
        for (let i = 0; i < w; i++) {
          ctx.moveTo(x + i, y);
          ctx.lineTo(x + i, y + h);
        }
        for (let i = 0; i < h; i++) {
          ctx.moveTo(x, y + i);
          ctx.lineTo(x + w, y + i);
        }
        ctx.lineWidth = Math.max(0.026, 2.4 / m.a);
        ctx.strokeStyle = "#090d13ab";
        ctx.stroke();
        ctx.lineWidth = Math.max(0.012, 1 / m.a);
        ctx.strokeStyle = "#ffe8ba99";
        ctx.stroke();
      }
      if (l.width) {
        ctx.strokeStyle = "#0e101228";
        ctx.lineWidth = l.width + 0.45;
        ctx.stroke(path);
        ctx.strokeStyle = "#0c0e1166";
        ctx.lineWidth = l.width + 0.15;
        ctx.stroke(path);
      }
      ctx.restore();
    }
    if (l.width) {
      ctx.strokeStyle = wall ?? "#261f1a";
      ctx.lineWidth = l.width;
      ctx.stroke(path);
    }
  }
  ctx.lineWidth = l.width || 0.12;
  ctx.strokeStyle = wall ?? "#1d1918";
  ctx.stroke(glyphs.walls);
  ctx.restore();
}
export function drawAtlas(
  ctx: Ink,
  p: Plan,
  cells: Map<string, number>,
  publicView: boolean,
  images: HTMLImageElement[],
  view: View,
  painted?: Set<string>,
  clips?: Path2D[],
) {
  function clip(path: Path2D) {
    ctx.clip(path);
    clips?.push(path);
  }
  const art = p.drawing!;
  const faces: Array<() => void> = [];
  ctx.save();
  const visible = new Path2D(),
    memory = new Path2D();
  function ground() {
    for (const layer of art.layers)
      background(ctx, layer, view.grid, images, art.images);
    // Erase the drawn wall beneath a breach within the existing fog clip.
    p.doors.forEach((d, i) => {
      if ((d[3] !== "destroyed" && d[3] !== "open") || !openings(art)[i]?.covered) return;
      const { start, end } = axis(art.leaves[i]);
      ctx.save();
      ctx.lineCap = "butt";
      ctx.lineWidth = 0.32;
      ctx.strokeStyle = material(ctx, "Stone", stone.Stone);
      ctx.stroke(trace([[start, end]], false));
      ctx.restore();
    });
    ctx.strokeStyle = "#29231c";
    ctx.lineWidth = 0.055;
    for (const s of p.stairs) ctx.stroke(new Path2D(s));
  }
  const { sources, viewers, here, masked } = observers(p);
  const shines = (publicView?sources:[...sources.filter(t=>!t.emission),...propLights(p)]).map((t) => {
    const [bright, outer] = lights[t.light];
    const radius = outer || t.range;
    const spread =
      t.emission ? t.emission.spread : t.light === "Bullseye"
        ? (t.spread ?? (360 * Math.atan(0.5)) / Math.PI)
        : 360;
    return {
      t,
      bright:t.emission?.bright??bright,
      radius,
      path: trace([sightFan(p, t, radius, t.angle, spread)]),
    };
  });
  if (publicView) {
    let remembered = false;
    // Persist exploration by grid cell, but reveal the visible portion of each
    // floor tile with the continuous sight polygon, including partial tiles.
    for (const s of p.dynamic ? Object.keys(p.floor) : cells.keys()) {
      if (masked.has(s)) continue;
      const { x, y } = point(s),
        lit = cells.get(s);
      if (lit === 0) {
        ctx.fillStyle = "#000";
        ctx.fillRect(x, y, 1, 1);
      }
      if (p.away !== "show" && !here.has(roomKey(p, s))) continue;
      if (p.dynamic || lit !== undefined) visible.rect(x, y, 1, 1);
      if (p.dynamic && !p.dark && lit !== undefined && lit !== 0) {
        memory.rect(x, y, 1, 1);
        remembered = true;
      }
    }
    if (remembered) {
      ctx.save();
      ctx.clip(memory);
      ground();
      ctx.fillStyle = "#070b14be";
      ctx.fill(memory);
      ctx.restore();
    }
    clip(visible);
    if (p.dynamic)
      clip(
        trace(viewers.map((h) => sightFan(p, h, reach(h, p.sightFeet ?? 60)))),
      );
    if (p.dark) {
      const illuminated = new Path2D();
      for (const light of shines) illuminated.addPath(light.path);
      if (p.dynamic)
        for (const h of viewers) {
          const radius = Math.max(
            h.blindsight ?? 0,
            blinded(h) ? 0 : Math.max(h.darkvision ?? 0, h.truesight ?? 0),
          );
          if (radius) illuminated.addPath(trace([sightFan(p, h, radius)]));
        }
      clip(illuminated);
    }
  }
  ground();
  if (publicView) {
    // Only live cells may carry mutable props, doors and area markers.
    const live = new Path2D();
    for (const [s, level] of cells)
      if (level > 0) {
        const { x, y } = point(s);
        live.rect(x, y, 1, 1);
      }
    ctx.save();
    ctx.clip(live);
  }
  if (view.props)
    for (const o of art.objects) {
      if (/^compass\b/i.test(o.name)) continue;
      if (publicView && !propVisible(p, o, cells)) continue;
      const image = images[o.image];
      if (
        !image?.complete ||
        !image.naturalWidth ||
        image.src !== art.images[o.image]
      )
        continue;
      const draw = () => {
        ctx.save();
        ctx.globalAlpha *= o.opacity??1;
        ctx.transform(...o.matrix);
        ctx.drawImage(image, 0, 0, o.width, o.height);
        if (o.fixtureId) painted?.add(o.fixtureId);
        ctx.restore();
      };
      const fixture =
        publicView && o.fixtureId
          ? p.fixtures?.find((f) => f.id === o.fixtureId)
          : undefined;
      // An opaque prop casts its shadow at its near edge. Paint its visible
      // surface separately so it cannot clip itself out of the scene. Never
      // widen the clips used for terrain, other props or the far side.
      if (fixture?.opaque && blocks(fixture)) {
        faces.push(() => {
          const face = new Path2D();
          for (const cell of footprint(fixture)) {
            if ((cells.get(key(cell)) ?? 0) > 0)
              face.rect(cell.x, cell.y, 1, 1);
          }
          ctx.save();
          ctx.clip(face);
          draw();
          ctx.restore();
        });
      } else draw();
    }
  const templates = p.pieces.filter(
    (t) =>
      ["sphere", "cone", "line"].includes(t.kind) &&
      (!publicView || (!t.hidden && (cells.get(key(t)) ?? 0) > 0)),
  );
  for (const s of publicView ? cells.keys() : Object.keys(p.floor)) {
    const pos = point(s),
      v = cells.get(s);
    if ((p.simpleLight && (v === 3 || v === 2)) || (!publicView && v === 1)) {
      ctx.fillStyle =
        v === 3 ? "#ffca5860" : v === 2 ? "#ffae422f" : "#83c7cf30";
      ctx.fillRect(pos.x, pos.y, 1, 1);
    }
    for (const t of templates)
      if (beam(t, pos, t.range)) {
        ctx.fillStyle = "#c32b5580";
        ctx.fillRect(pos.x, pos.y, 1, 1);
      }
  }
  p.doors.forEach(([, , , state], index) => {
    const poly = art.leaves[index];
    if (!poly) return;
    if (publicView && state === "destroyed") return;
    const shape = trace([leafShape(art,index,state==="open")]);
    const { start, end } = openings(art)[index];
    if (publicView && state === "secret") {
      const seam = openings(art)[index];
      if (seam.covered) return;
      ctx.strokeStyle = "#261f1a";
      ctx.lineWidth = 5 / art.unit;
      ctx.stroke(trace([[seam.start, seam.end]], false));
      return;
    }
    ctx.save();

    ctx.fillStyle = publicView
      ? state === "open"
        ? "#af9e7e"
        : "#47362b"
      : doorInk[state];
    ctx.fill(shape);
    ctx.strokeStyle = "#151112";
    ctx.lineWidth = 0.045;
    ctx.stroke(shape);
    ctx.restore();
    if (!publicView && view.overlay) {
      ctx.strokeStyle = "#6cffff";
      ctx.lineWidth = 0.045;
      ctx.stroke(trace([[start, end]], false));
      for (const [x, y] of [start, end])
        ctx.fillRect(x - 0.055, y - 0.055, 0.11, 0.11);
    }
  });
  if (publicView) ctx.restore();
  for (const { t, path, bright, radius } of shines) {
      if (radius <= 0 || (p.simpleLight&&!t.emission)) continue;
      const x = t.x + 0.5,
        y = t.y + 0.5;
      const color = tint(t);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius / 5);
      glow.addColorStop(0, color + "ac");
      glow.addColorStop(Math.min(0.94, bright / radius), color + "62");
      if(t.emission){
        const start=Math.min(.94,bright/radius);
        glow.addColorStop(start+(1-start)*t.emission.falloff,color+"24");
        glow.addColorStop(1,color+"00");
      }else glow.addColorStop(1, color + "09");
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, t.intensity ?? 0.8));
      if(t.emission && t.emission.effect!=="Steady" && p.atmosphere==="Full"){
        const phase=performance.now()*.002+x*13+y*7;
        ctx.globalAlpha*=t.emission.effect==="Pulse"?.82+.18*Math.sin(phase):.89+.07*Math.sin(phase*13)+.04*Math.cos(phase*23);
      }
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = glow;
      ctx.fill(path);
      ctx.restore();
    }
  if (publicView && p.dynamic) {
    const gray = new Path2D(),
      echo = new Path2D();
    for (const [s, lit] of cells) {
      if (lit !== 4 && lit !== 6) continue;
      const { x, y } = point(s);
      if (lit === 4) gray.rect(x, y, 1, 1);
      else echo.rect(x, y, 1, 1);
    }
    ctx.save();
    ctx.globalCompositeOperation = "saturation";
    ctx.fillStyle = "#808080";
    ctx.fill(gray);
    ctx.restore();
    ctx.fillStyle = "#0000004f";
    ctx.fill(gray);
    ctx.fillStyle = "#162939ab";
    ctx.fill(echo);
  }
  if (!publicView && view.overlay) {
    ctx.strokeStyle = "#78ffff";
    ctx.lineWidth = 0.035;
    for (const l of art.layers) {
      for (const poly of l.rings) ctx.stroke(trace(poly));
      ctx.stroke(trace(l.lines, false));
    }
  }
  ctx.restore();
  for (const face of faces) face();
}

function tint(t: Piece) {
  return t.tint && /^#[a-f0-9]{6}$/i.test(t.tint)
    ? t.tint
    : t.light === "Torch"
      ? "#ff9a43"
      : "#ffcf83";
}
