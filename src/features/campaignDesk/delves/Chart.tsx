import {combine,drawMark,widthFactor} from "./annotations";
import {callouts} from "./callouts";
import { atmosphere } from "./atmosphere";
import { paintFixtures } from "./fixtures";
import { roomTitle, type Room } from "./rooms";
import { tokenMime } from "./TokenLibrary";
import { span, tokenMask, occupied } from "./tokens";
import { doorInk, swing } from "./doors";
import { Bearing, localPoint, unturn } from "./orientation";
import { useContext } from "react";
import { useZoom } from "./camera";
import { drawAtlas, initialView, type View } from "./atlas";
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { useShelf } from "../reference/model";
import {hunterArt} from "@/world/hunterArt";
import { useMediaPreview } from "../media/hooks/useMediaPreview";
import type { CampaignMedia } from "../types";
import { beam, key, point, type Piece, type Plan, type Point } from "./model";
import { projection, shown } from "./visible";
export type Camera = Point & { width: number };
function ImageToken({ file, t }: { file: CampaignMedia; t: Piece }) {
  const { url } = useMediaPreview(useShelf().scope, file);
  return url ? (
    <img
      style={{
        width: "100%",
        height: "100%",
        objectFit: "cover",
        objectPosition: (t.cropX ?? 50) + "% " + (t.cropY ?? 50) + "%",
        transformOrigin: (t.cropX ?? 50) + "% " + (t.cropY ?? 50) + "%",
        transform: "scale(" + (t.cropZoom ?? 100) / 100 + ")",
      }}
      src={url}
      draggable={false}
      alt=""
    />
  ) : (
    <>◆</>
  );
}
function Hunter({ look }: { look: string }) {
  const art=hunterArt(look);
 return art?<div aria-hidden style={{width:"100%",height:"100%",borderRadius:"50%",backgroundColor:"#514539",backgroundImage:"url("+art+")",backgroundSize:"365% auto",backgroundPosition:look==="gravehand"?"42% top":"center top",backgroundRepeat:"no-repeat"}}/>:<>◆</>;
}
type Props = {
  poster?: boolean;
  p: Plan;
  cam: Camera;
  move?: (c: Camera) => void;
  pick?: (a: Point, b: Point, id?: string, exact?: [number, number]) => void;
  openRoom?: (r: Room) => void;
  acting?: string;
  defeated?: Set<string>;
  publicCells?: ReturnType<typeof projection>;
  audience?: { piece: string; number: number; active: boolean }[];
  selected?: string;
  group?: string[];
  nudge?: (x: number, y: number) => void;
  view?: View;
  markings?: {
    pending: string[];
    vertices: Point[];
    hide: boolean;
    paint?: (pts: Point[]) => void;
  };
  dropToken?: (id: string, at: Point) => void;
  line?: import("./audience").Ruler;
  panOnly?: boolean;
  publicView?: boolean;
};
export function Chart({
  p,
  cam,
  move,
  pick,
  selected,
  openRoom,
  publicCells,
  audience,
  acting,
  defeated,
  group = [],
  nudge,
  view = initialView,
  markings,
  dropToken,
  line,
  poster = false,
  panOnly = false,
  publicView = false,
}: Props) {
  const [trail, traceStroke] = useState<Point[]>([]);
  const stroke = useRef<Point[]>([]);
  const [ghost, dragTo] = useState<Point & { id: string }>();
  const fx = useRef<HTMLCanvasElement>(null);
  const ref = useRef<HTMLCanvasElement>(null),
    drag = useRef<{
      middle: boolean;
      a: Point;
      id?: string;
      start: Point;
      cam: Camera;
    } | null>(null);
  const cells = useMemo(() => publicCells ?? projection(p), [p, publicCells]);
  const { files } = useShelf();
  const pieces = publicView ? shown(p, cells) : p.pieces;
  const X = cam.x - cam.width / 2,
    Y = cam.y - cam.width * 0.3;
  const q = useContext(Bearing);
  const stage = useZoom(cam, move, q,true);
  function exact(x: number, y: number, r: DOMRect): [number, number] {
    const [dx, dy] = localPoint(x, y, r, q);
    return [cam.x + dx * cam.width, cam.y + dy * cam.width];
  }
  const labels=useMemo(()=>publicView||!view.labels?[]:callouts(p),[publicView,view.labels,p.floor,p.labels,p.roomBook,p.sites]);
  const marks=useMemo(()=>publicView?[]:combine(labels,p.drawing?.marks??[]).filter(m=>m.icon?view.icons!==false:view.labels),[publicView,labels,p.drawing?.marks,view.icons,view.labels]);
  const size = (poster ? 5120 : 1600) / cam.width;
  const [images, loaded] = useState<HTMLImageElement[]>([]);
  const sources = p.drawing?.images;
  const [lightFrame,refreshLight]=useState(0);
  useLayoutEffect(()=>{
    if(poster||p.atmosphere!=="Full"||!p.drawing?.objects.some(o=>o.emission&&!o.emission.off&&o.emission.effect!=="Steady")||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const timer=setInterval(()=>{if(ref.current?.getClientRects().length&&!document.hidden)refreshLight(n=>n+1)},125);
    return ()=>clearInterval(timer);
  },[poster,p.atmosphere,p.drawing]);
  useLayoutEffect(() => {
    let cancelled = false;
    if (!sources?.length) {
      // No native assets on this map.
      return;
    }
    const sprites = sources.map((src) => {
      const image = new Image();
      image.src = src;
      return image;
    });
    void Promise.allSettled(sprites.map((img) => img.decode())).then(() => {
      if (!cancelled) loaded(sprites);
    });
    return () => {
      cancelled = true;
    };
  }, [sources]);
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.setTransform(size, 0, 0, size, -X * size, -Y * size);
    ctx.fillStyle = publicView && p.dark ? "#000" : "#030507";
    ctx.fillRect(X, Y, cam.width, cam.width * 0.6);
    const clips: Path2D[] = [];
    const painted = new Set<string>();
    if (p.drawing)
      drawAtlas(ctx, p, cells, publicView, images, view, painted, clips);
    else {
      const shapes = p.pieces.filter(
        (t) =>
          ["sphere", "cone", "line"].includes(t.kind) &&
          (!publicView || (!t.hidden && (cells.get(key(t)) ?? 0) > 0)),
      );
      const path = new Path2D();
      for (const s of publicView ? cells.keys() : Object.keys(p.floor)) {
        const { x, y } = point(s);
        if (
          x < X - 1 ||
          y < Y - 1 ||
          x > X + cam.width ||
          y > Y + cam.width * 0.6
        )
          continue;
        const level = cells.get(s) === 0 && !publicView ? 1 : cells.get(s);
        if (publicView && level === 0 && p.dark) continue;
        ctx.fillStyle =
          level === 4
            ? "#898989"
            : level === 5
              ? "#eedaba"
              : level === 6
                ? "#435668"
                : level === -1
                  ? "#282934"
                  : level === 0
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
        if (publicView && level === -1) continue;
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
          if (publicView ? cells.get(next) : p.floor[next] === p.floor[s])
            continue;
          ctx.fillStyle = p.floor[next] && !publicView ? "#709aa7" : "#28211e";
          ctx.fillRect(
            x + (dx === 1 ? 0.9 : 0),
            y + (dy === 1 ? 0.9 : 0),
            dx ? 0.1 : 1,
            dy ? 0.1 : 1,
          );
        }
      }
      ctx.save();
      ctx.clip(path);
      ctx.lineWidth = 0.06;
      ctx.strokeStyle = "#302419";
      for (const stair of p.stairs) ctx.stroke(new Path2D(stair));
      ctx.restore();
      for (const [x, y, h, state] of p.doors) {
        if (publicView && state === "destroyed") continue;
        const a = Math.round(x),
          b = Math.round(y);
        if (publicView && state === "secret") {
          ctx.save();
          ctx.clip(path);
          ctx.fillStyle = "#28211e";
          ctx.fillRect(
            h ? a - 1 : a - 0.1,
            h ? b - 0.1 : b - 1,
            h ? 2 : 0.2,
            h ? 0.2 : 2,
          );
          ctx.restore();
          continue;
        }
        if (
          publicView &&
          ![
            a + "," + b,
            a - 1 + "," + b,
            a + "," + (b - 1),
            a - 1 + "," + (b - 1),
          ].some((s) => cells.get(s))
        )
          continue;
        ctx.save();
        if (publicView) ctx.clip(path);
        ctx.translate(x, y);
        if (!h) ctx.rotate(Math.PI / 2);
        if (state === "open") swing(ctx, -1, 0);
        ctx.fillStyle = publicView ? "#28211e" : doorInk[state];

        {
          ctx.fillRect(-1, -0.14, 2, 0.28);
          ctx.fillStyle = state === "open" ? "#beb49e" : "#211916";
          ctx.fillRect(-0.81, -0.06, 1.62, 0.12);
        }
        ctx.restore();
      }
    }
    paintFixtures(ctx, p, publicView, cells, painted, clips,q,view.icons!==false);
    for(const m of marks)drawMark(ctx,m,q,size);
    if (fx.current)
      return atmosphere(
        fx.current,
        p,
        cells,
        publicView,
        { x: X, y: Y, width: cam.width },
        clips,
      );
  }, [q, p, cells, publicView, images, view, X, Y, size, cam.width, marks, lightFrame]);
  function coord(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.floor(exact(e.clientX, e.clientY, r)[0]),
      y: Math.floor(exact(e.clientX, e.clientY, r)[1]),
    };
  }
  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        aspectRatio: "5 / 3",
        overflow: "hidden",
      }}
    >
      <div
        ref={stage}
        tabIndex={pick ? 0 : undefined}
        onKeyDown={(e) => {
          if (!nudge || e.altKey || e.ctrlKey || e.metaKey) return;
          const delta: Record<string, [number, number]> = {
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
          };
          if (delta[e.key]) {
            e.preventDefault();
            e.stopPropagation();
            nudge(...unturn(...delta[e.key], q));
          }
        }}
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: "translate(-50%,-50%) rotate(" + q * 90 + "deg)",
          aspectRatio: "5 / 3",
          overflow: "hidden",
          width: q % 2 ? "60%" : "100%",
          touchAction: "none",
          userSelect: "none",
        }}
        onDragOver={(e) => {
          if (dropToken && e.dataTransfer.types.includes(tokenMime)) {
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
          }
        }}
        onDrop={(e) => {
          const id = e.dataTransfer.getData(tokenMime);
          if (!dropToken || !id) return;
          e.preventDefault();
          e.stopPropagation();
          const r = e.currentTarget.getBoundingClientRect();
          dropToken(id, {
            x: Math.floor(exact(e.clientX, e.clientY, r)[0]),
            y: Math.floor(exact(e.clientX, e.clientY, r)[1]),
          });
        }}
        onPointerDown={(e) => {
          if (!pick || (e.button !== 0 && e.button !== 1)) return;
          const middle = e.button === 1;
          if (middle) e.preventDefault();
          e.currentTarget.focus({ preventScroll: true });
          if (!middle && markings?.paint) {
            stroke.current = [coord(e)];
            traceStroke(stroke.current);
            e.currentTarget.setPointerCapture(e.pointerId);
            return;
          }
          const id =
            middle || panOnly
              ? undefined
              : (e.target as HTMLElement).closest<HTMLElement>("[data-piece]")
                  ?.dataset.piece;
          drag.current = {
            middle,
            a: coord(e),
            id,
            start: { x: e.clientX, y: e.clientY },
            cam,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (markings?.paint && stroke.current.length) {
            const b = coord(e);
            if (key(b) !== key(stroke.current.at(-1)!)) {
              stroke.current = [...stroke.current, b];
              traceStroke(stroke.current);
            }
            return;
          }
          if (!d || !move) return;
          if (d.id) {
            const actor = p.pieces.find((v) => v.id === d.id);
            const dest = coord(e);
            if (actor)
              dragTo({
                x: actor.x + dest.x - d.a.x,
                y: actor.y + dest.y - d.a.y,
                id: d.id,
              });
            return;
          }
          const [dx, dy] = unturn(
            d.start.x - e.clientX,
            d.start.y - e.clientY,
            q,
          );
          const scale = d.cam.width / e.currentTarget.clientWidth;
          move({
            ...d.cam,
            x: d.cam.x + dx * scale,
            y: d.cam.y + dy * scale,
          });
        }}
        onPointerCancel={() => {
          stroke.current = [];
          traceStroke([]);
          drag.current = null;
          dragTo(undefined);
        }}
        onPointerUp={(e) => {
          if (markings?.paint && stroke.current.length) {
            markings.paint([...stroke.current, coord(e)]);
            stroke.current = [];
            traceStroke([]);
            return;
          }
          const d = drag.current;
          drag.current = null;
          dragTo(undefined);
          if (
            d &&
            !d.middle &&
            (d.id ||
              Math.hypot(d.start.x - e.clientX, d.start.y - e.clientY) < 5)
          ) {
            const r = e.currentTarget.getBoundingClientRect();
            pick?.(d.a, coord(e), d.id, [
              exact(e.clientX, e.clientY, r)[0],
              exact(e.clientX, e.clientY, r)[1],
            ]);
          }
        }}
      >
        <canvas
          ref={ref}
          width={poster ? 5120 : 1600}
          height={poster ? 3072 : 960}
          style={{ width: "100%", display: "block" }}
        />
        {p.atmosphere !== "Off" && p.roomBook?.some((r) => r.effect) && (
          <canvas
            aria-hidden="true"
            ref={fx}
            width={p.atmosphere === "Full" ? 1600 : 900}
            height={p.atmosphere === "Full" ? 960 : 540}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              pointerEvents: "none",
            }}
          />
        )}
        {line && (
          <svg
            aria-label="Distance ruler"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              pointerEvents: "none",
              zIndex: 5,
            }}
            viewBox={[X, Y, cam.width, cam.width * 0.6].join(" ")}
          >
            <line
              x1={line[0].x + 0.5}
              y1={line[0].y + 0.5}
              x2={line[1].x + 0.5}
              y2={line[1].y + 0.5}
              stroke="#ffe195"
              strokeWidth={cam.width / 350}
              strokeLinecap="round"
            />
            {line.map((v, i) => (
              <circle
                key={i}
                cx={v.x + 0.5}
                cy={v.y + 0.5}
                r={cam.width / 175}
                fill="#ffcd62"
                stroke="#201407"
                strokeWidth={cam.width / 600}
              />
            ))}
            {line[0] !== line[1] && (
              <text
                x={(line[0].x + line[1].x + 1) / 2}
                y={(line[0].y + line[1].y + 1) / 2 - cam.width / 110}
                fontSize={cam.width / 42}
                textAnchor="middle"
                fill="white"
                stroke="#110e09"
                strokeWidth={cam.width / 240}
                style={{
                  transformBox: "fill-box",
                  transformOrigin: "center",
                  rotate: -q * 90 + "deg",
                }}
                paintOrder="stroke"
              >
                {Math.round(
                  Math.hypot(line[0].x - line[1].x, line[0].y - line[1].y) * 50,
                ) / 10}{" "}
                ft
              </text>
            )}
          </svg>
        )}
        {!publicView && markings && (
          <svg
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              pointerEvents: "none",
            }}
            viewBox={[X, Y, cam.width, cam.width * 0.6].join(" ")}
            fill={markings.hide ? "#ff635f88" : "#66efce88"}
          >
            {markings.pending.map((k) => {
              const v = point(k);
              return <rect key={k} x={v.x} y={v.y} width={1} height={1} />;
            })}
            <polyline
              fill="none"
              stroke="white"
              strokeWidth={0.1}
              points={(markings.paint ? trail : markings.vertices)
                .map((v) => [v.x + 0.5, v.y + 0.5].join(","))
                .join(" ")}
            />
            {markings.vertices.map((v, i) => (
              <circle
                key={i}
                cx={v.x + 0.5}
                cy={v.y + 0.5}
                r={0.25}
                stroke="white"
                strokeWidth={0.06}
              />
            ))}
          </svg>
        )}
        {!publicView &&
          openRoom &&
          view.labels &&
          marks.map(({room:r,x,y,radius,text}) => r && (
              <button
                key={r.id}
                type="button"
                className="room-marker"
                aria-label={"Open room " + roomTitle(r)}
                title={roomTitle(r)}
                style={{
                  transform: "translate(-50%,-50%) rotate(" + -q * 90 + "deg)",
                  background:"transparent",border:"none",boxShadow:"none",padding:0,minWidth:0,minHeight:0,width:200*radius*widthFactor(text)/cam.width+"%",height:200*radius/(.6*cam.width)+"%",
                  left: ((x - X) * 100) / cam.width + "%",
                  top: ((y - Y) * 100) / (cam.width * 0.6) + "%",
                }}
                onPointerDown={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                onClick={() => openRoom(r)}
              >
              </button>
            ))}
        {pieces.map((t) => {
          const badge = publicView && audience?.find((r) => r.piece === t.id);
          const leader = ghost && p.pieces.find((v) => v.id === ghost.id);
          const pos =
            ghost &&
            leader &&
            (leader.id === t.id ||
              (group.includes(t.id) && group.includes(leader.id)))
              ? { x: t.x + ghost.x - leader.x, y: t.y + ghost.y - leader.y }
              : t;
          const n = span(t),
            slot = n === 0.5 ? (t.slot ?? 0) : 0;
          const shade = occupied(t)
            .map((v) => cells.get(key(v)))
            .find((v) => v && v > 0);
          const file = t.image && files.get(t.image);
          return (
            <div
              key={t.id}
              data-piece={publicView ? undefined : t.id}
              title={publicView ? undefined : t.name}
              style={{
                position: "absolute",
                mask: publicView ? tokenMask(t, cells) : undefined,
                cursor: publicView ? "default" : panOnly ? "move" : "grab",
                boxShadow:
                  !publicView && t.id === acting
                    ? "0 0 0 5px #55f4dc,0 0 16px 6px #008d83"
                    : "0 0 0 1px #211b15,0 2px 5px #0009",
                left: ((pos.x + (slot % 2) / 2 - X) * 100) / cam.width + "%",
                top:
                  ((pos.y + Math.floor(slot / 2) / 2 - Y) * 100) /
                    (cam.width * 0.6) +
                  "%",
                width: (n * 100) / cam.width + "%",
                aspectRatio: "1",
                borderRadius: "50%",
                background: "#161e25",
                display: "grid",
                gridTemplateColumns: "100%",
                textAlign: "center",
                overflow: "hidden",
                boxSizing: "border-box",
                color: "white",
                outline: group.includes(t.id)
                  ? "3px solid #ffcd67"
                  : t.id === selected
                    ? "2px solid white"
                    : "none",
                border:
                  "1px solid " + (t.kind === "enemy" ? "#f46254" : "#ffd281"),
                filter:
                  publicView && shade === 4
                    ? "grayscale(1)"
                    : publicView && shade === 6
                      ? "brightness(.25) saturate(0)"
                      : undefined,
                opacity: !publicView && t.hidden ? 0.55 : 1,
              }}
            >
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  position: "relative",
                  display: "grid",
                  placeItems: "center",
                  rotate: -q * 90 + "deg",
                }}
              >
                {file ? (
                  <ImageToken t={t} key={file.id} file={file} />
                ) : t.look ? (
                  <Hunter look={t.look} />
                ) : (
                  <svg viewBox="0 0 20 20">
                    <text
                      x="10"
                      y="15"
                      fontSize="14"
                      textAnchor="middle"
                      fill="white"
                    >
                      {t.kind === "light"
                        ? "✦"
                        : t.kind === "enemy"
                          ? "☠"
                          : "◆"}
                    </text>
                  </svg>
                )}
                {publicView &&
                  t.name &&
                  (t.kind === "hunter" || t.kind === "enemy") && (
                    <span
                      style={{
                        position: "absolute",
                        bottom: "12%",
                        width: "82%",
                        background: "#070908df",
                        color: "#fff3d6",
                        fontSize: "clamp(9px,1cqw,18px)",
                        whiteSpace: "nowrap",
                        textOverflow: "ellipsis",
                        overflow: "hidden",
                        pointerEvents: "none",
                      }}
                    >
                      {t.name}
                    </span>
                  )}
              </div>
              {badge && (
                <svg
                  viewBox="0 0 40 40"
                  className="dv-badge"
                  style={{
                    rotate: -q * 90 + "deg",
                    position: "absolute",
                    inset: 0,
                    pointerEvents: "none",
                  }}
                >
                  <circle
                    cx="20"
                    cy="20"
                    r="18"
                    fill="none"
                    stroke={badge.active ? "#88ffeb" : "#e9c57d"}
                    strokeWidth={badge.active ? 4 : 1}
                  />
                  <circle
                    cx="20"
                    cy="28"
                    r="11"
                    fill={badge.active ? "#156358" : "#120f0c"}
                  />
                  <text
                    x="20"
                    y="33"
                    fill="white"
                    fontSize="15"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    {badge.number}
                  </text>
                </svg>
              )}
              {!publicView && defeated?.has(t.id) && (
                <svg
                  aria-label="Defeated"
                  viewBox="0 0 20 20"
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: "#14060988",
                    pointerEvents: "none",
                  }}
                >
                  <path
                    stroke="#ff8274"
                    strokeWidth="2"
                    d="M4 4L16 16M16 4L4 16"
                  />
                </svg>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
