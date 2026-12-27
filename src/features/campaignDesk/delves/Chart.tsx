import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useShelf } from "../reference/model";
import { usePortrait } from "../display/hooks/useHall";
import { useMediaPreview } from "../media/hooks/useMediaPreview";
import type { CampaignMedia } from "../types";
import { beam, key, point, type Plan, type Point } from "./model";
import { projection, shown } from "./visible";
export type Camera = Point & { width: number };
function ImageToken({ file }: { file: CampaignMedia }) {
  const { url } = useMediaPreview(useShelf().scope, file);
  return url ? (
    <img style={{ width: "100%", height: "100%", objectFit: "cover" }} src={url} draggable={false} alt="" />
  ) : (
    <>◆</>
  );
}
function Hunter({ look }: { look: string }) {
  const ref = usePortrait(look);
  return <div ref={ref} style={{ height: "100%", background: "var(--portrait) center top / cover" }} />;
}
type Props = {
  p: Plan;
  cam: Camera;
  move?: (c: Camera) => void;
  pick?: (a: Point, b: Point, id?: string) => void;
  selected?: string;
  publicView?: boolean;
};
export function Chart({ p, cam, move, pick, selected, publicView = false }: Props) {
  const [ghost, dragTo] = useState<Point & { id: string }>();
  const ref = useRef<HTMLCanvasElement>(null),
    drag = useRef<{ a: Point; id?: string; start: Point; cam: Camera } | null>(null);
  const cells = useMemo(() => projection(p), [p]);
  const { files } = useShelf();
  const pieces = publicView ? shown(p, cells) : p.pieces;
  const X = cam.x - cam.width / 2,
    Y = cam.y - cam.width * 0.3;
  const size = 1600 / cam.width;
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.setTransform(size, 0, 0, size, -X * size, -Y * size);
    ctx.fillStyle = "#030507";
    ctx.fillRect(X, Y, cam.width, cam.width * 0.6);
    const shapes = p.pieces.filter(
      (t) => ["sphere", "cone", "line"].includes(t.kind) && (!publicView || (!t.hidden && cells.get(key(t)))),
    );
    const path = new Path2D();
    for (const s of publicView ? cells.keys() : Object.keys(p.floor)) {
      const { x, y } = point(s);
      if (x < X - 1 || y < Y - 1 || x > X + cam.width || y > Y + cam.width * 0.6) continue;
      const level = cells.get(s) === 0 && !publicView ? 1 : cells.get(s);
      ctx.fillStyle =
        level === 0
          ? "#000"
          : level === 3
            ? "#f2cc84"
            : level === 2
              ? "#85704e"
              : level === 1
                ? "#aca693"
                : "#475462";
      ctx.fillRect(x, y, 1.01, 1.01);
      ctx.lineWidth = 0.035;
      ctx.strokeStyle = level === 0 ? "#343434" : "#17171666";
      ctx.strokeRect(x, y, 1, 1);
      if (publicView && !level) continue;
      path.rect(x, y, 1, 1);
      for (const t of shapes)
        if (beam(t, { x, y }, t.range)) {
          ctx.fillStyle = "#b24269a8";
          ctx.fillRect(x, y, 1, 1);
        }
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, -1],
        [0, 1],
      ]) {
        const next = x + dx + "," + (y + dy);
        if (publicView ? cells.get(next) : p.floor[next] === p.floor[s]) continue;
        ctx.fillStyle = p.floor[next] && !publicView ? "#709aa7" : "#28211e";
        ctx.fillRect(x + (dx === 1 ? 0.9 : 0), y + (dy === 1 ? 0.9 : 0), dx ? 0.1 : 1, dy ? 0.1 : 1);
      }
    }
    ctx.save();
    ctx.clip(path);
    ctx.lineWidth = 0.06;
    ctx.strokeStyle = "#302419";
    for (const stair of p.stairs) ctx.stroke(new Path2D(stair));
    ctx.restore();
    for (const [x, y, h, state] of p.doors) {
      const a = Math.round(x),
        b = Math.round(y);
      if (publicView && state === "secret") {
        ctx.save();
        ctx.clip(path);
        ctx.fillStyle = "#28211e";
        ctx.fillRect(h ? a - 1 : a - 0.1, h ? b - 0.1 : b - 1, h ? 2 : 0.2, h ? 0.2 : 2);
        ctx.restore();
        continue;
      }
      if (
        publicView &&
        ![a + "," + b, a - 1 + "," + b, a + "," + (b - 1), a - 1 + "," + (b - 1)].some((s) => cells.get(s))
      )
        continue;
      ctx.save();
      ctx.translate(x, y);
      if (!h) ctx.rotate(Math.PI / 2);
      ctx.fillStyle = publicView
        ? "#28211e"
        : { open: "#39e585", closed: "#ec4a40", locked: "#299bff", secret: "#ffa217" }[state];

      {
        ctx.fillRect(-1, -0.14, 2, 0.28);
        ctx.fillStyle = state === "open" ? "#beb49e" : "#211916";
        ctx.fillRect(-0.81, -0.06, 1.62, 0.12);
      }
      ctx.restore();
    }
    if (!publicView) {
      ctx.textAlign = "center";
      ctx.font = "bold 1.2px serif";
      ctx.lineWidth = 0.2;
      ctx.strokeStyle = "#141014";
      ctx.fillStyle = "#fff3be";
      for (const [x, y, n] of p.labels) {
        ctx.strokeText(n, x, y);
        ctx.fillText(n, x, y);
      }
    }
  }, [p, cells, publicView, X, Y, size, cam.width]);
  function coord(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.floor(X + ((e.clientX - r.left) * cam.width) / r.width),
      y: Math.floor(Y + ((e.clientY - r.top) * cam.width) / r.width),
    };
  }
  return (
    <div
      style={{
        position: "relative",
        aspectRatio: "5 / 3",
        overflow: "hidden",
        width: "100%",
        touchAction: "none",
        userSelect: "none",
      }}
      onPointerDown={(e) => {
        if (!pick) return;
        const id = (e.target as HTMLElement).closest<HTMLElement>("[data-piece]")?.dataset.piece;
        drag.current = { a: coord(e), id, start: { x: e.clientX, y: e.clientY }, cam };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || !move) return;
        if (d.id) {
          dragTo({ ...coord(e), id: d.id });
          return;
        }
        const scale = d.cam.width / e.currentTarget.clientWidth;
        move({
          ...d.cam,
          x: d.cam.x + (d.start.x - e.clientX) * scale,
          y: d.cam.y + (d.start.y - e.clientY) * scale,
        });
      }}
      onPointerCancel={() => {
        drag.current = null;
        dragTo(undefined);
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        dragTo(undefined);
        if (d && (d.id || Math.hypot(d.start.x - e.clientX, d.start.y - e.clientY) < 5))
          pick?.(d.a, coord(e), d.id);
      }}
    >
      <canvas ref={ref} width={1600} height={960} style={{ width: "100%", display: "block" }} />
      {pieces.map((t) => {
        const pos = ghost && ghost.id === t.id ? ghost : t;
        const file = t.image && files.get(t.image);
        return (
          <div
            key={t.id}
            data-piece={publicView ? undefined : t.id}
            title={publicView ? undefined : t.name}
            style={{
              position: "absolute",
              cursor: "grab",
              left: ((pos.x - X) * 100) / cam.width + "%",
              top: ((pos.y - Y) * 100) / (cam.width * 0.6) + "%",
              width: 100 / cam.width + "%",
              aspectRatio: "1",
              borderRadius: "50%",
              background: "#161e25",
              display: "grid",
              gridTemplateColumns: "100%",
              textAlign: "center",
              overflow: "hidden",
              boxSizing: "border-box",
              color: "white",
              outline: t.id === selected ? "2px solid white" : "none",
              border: "1px solid " + (t.kind === "enemy" ? "#f46254" : "#ffd281"),
              opacity: !publicView && t.hidden ? 0.55 : 1,
            }}
          >
            {file ? (
              <ImageToken key={file.id} file={file} />
            ) : t.look ? (
              <Hunter look={t.look} />
            ) : (
              <svg viewBox="0 0 20 20">
                <text x="10" y="15" fontSize="14" textAnchor="middle" fill="white">
                  {t.kind === "light" ? "✦" : t.kind === "enemy" ? "☠" : "◆"}
                </text>
              </svg>
            )}
          </div>
        );
      })}
    </div>
  );
}
