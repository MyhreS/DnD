import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { portraitLook } from "@/features/hunter/lib/papersheet";
import { Sources } from "../board/Find";
import { BoardButton } from "../board/Board";
import type { SessionScreenController } from "../display/lib/session";
import { useShelf } from "../reference/model";
import { Chart, type Camera } from "./Chart";
import { March, MarchContext, Track, Light, type Edit } from "./Track";
import { usePlans } from "./store";
import { blank, key, point, type Plan, type Piece, type Point } from "./model";
import { importMap } from "./importMap";
import "./delve.css";

function fit(p: Plan) {
  const all = Object.keys(p.floor).map(point),
    xs = all.map((v) => v.x),
    ys = all.map((v) => v.y);
  const a = Math.min(...xs),
    b = Math.max(...xs),
    c = Math.min(...ys),
    d = Math.max(...ys);
  return { x: (a + b + 1) / 2, y: (c + d + 1) / 2, width: Math.max(12, b - a + 4, (d - c + 4) / 0.6) };
}
type Controls = {
  cam: Camera;
  move: (v: Camera) => void;
  session: SessionScreenController;
  id: string;
  select: (id: string) => void;
  plans: Record<string, Plan>;
  add: (plan?: Plan) => void;
  status: string;
};
const Context = createContext<Controls | null>(null);
export function DelveProvider({ session, children }: { session: SessionScreenController; children: ReactNode }) {
  const { scope } = useShelf(),
    { plans, save, status } = usePlans(scope);
  const [chosen, choose] = useState(""),
    [view, move] = useState<Camera>();
  const id = chosen || Object.keys(plans)[0],
    p = plans[id],
    cam = view || (p ? fit(p) : { x: 0, y: 0, width: 40 });
  const screen = useSyncExternalStore(session.subscribe, session.snapshot);
  function select(next: string) {
    if (screen.scene === "delve") session.ready();
    choose(next);
    move(undefined);
  }
  function add(plan?: Plan) {
    const name = plan?.name || window.prompt("New grid name")?.trim();
    if (!name) return;
    const next = crypto.randomUUID();
    save(next, plan ?? blank(name));
    select(next);
  }
  const edit: Edit = (delta) => save(id, { ...p, ...delta });
  return (
    <Context.Provider value={{ session, cam, move, select, plans, id, add, status }}>
      <MarchContext.Provider value={p ? { p, edit } : null}>
        {children}
        {p &&
          screen.host &&
          screen.scene === "delve" &&
          createPortal(
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "grid",
                placeItems: "center",
                background: "black",
              }}
            >
              <div style={{ width: "min(100vw,166.66vh)" }}>
                <Chart p={p} cam={cam} publicView />
              </div>
            </div>,
            screen.host,
          )}
      </MarchContext.Provider>
    </Context.Provider>
  );
}
export function Delves() {
  const c = useContext(Context)!,
    ctx = useContext(MarchContext);
  if (!ctx) return <p role="status">{c.status}</p>;
  return <Run key={c.id} {...ctx} {...c} />;
}
function Run({ cam, move, p, edit, plans, id, select, add, session, status }: Controls & { p: Plan; edit: Edit }) {
  const [tool, mode] = useState("Move"),
    [search, query] = useState(""),
    [selected, focus] = useState(""),
    [radius, brush] = useState(1);
  const { data } = useShelf(),
    source = useContext(Sources)!;
  const t = p.pieces.find((v) => v.id === selected);
  const live = useSyncExternalStore(session.subscribe, session.snapshot).scene === "delve";
  function patch(delta: Partial<Piece>) {
    edit({ pieces: p.pieces.map((v) => (v === t ? { ...v, ...delta } : v)) });
  }
  function put(kind: Piece["kind"], name: string, look?: string, image?: string) {
    const free = Object.keys(p.floor)
      .map(point)
      .filter((a) => !p.pieces.some((v) => key(v) === key(a)));
    const distance = (a: Point) => Math.hypot(a.x + 0.5 - cam.x, a.y + 0.5 - cam.y);
    const spot = free.sort((a, b) => distance(a) - distance(b))[0];
    if (!spot) return;
    const piece: Piece = {
      ...spot,
      id: crypto.randomUUID(),
      name,
      kind,
      look,
      image,
      angle: 0,
      light: kind === "light" ? "Fixed" : "Unlit",
      fuel: 0,
      condition: "",
      range: 20,
      fatigue: 0,
      hidden: kind === "enemy",
    };
    edit({ pieces: [...p.pieces, piece] });
    focus(piece.id);
    mode("Move");
    query("");
  }
  function pick(a: Point, b: Point, token?: string) {
    const s = key(b),
      zone = p.floor[s];
    if (tool === "Door") {
      const doors = [...p.doors],
        i = doors.findIndex(([x, y]) => Math.hypot(x - a.x - 0.5, y - a.y - 0.5) < 1.5);
      if (i >= 0) {
        const [x, y, h, state] = doors[i];
        doors[i] = [x, y, h, state === "open" ? "closed" : "open"];
        edit({ doors });
      }
      return;
    }
    if (tool === "Move") {
      if (token) {
        focus(token);
        if (zone) edit({ pieces: p.pieces.map((v) => (v.id === token ? { ...v, ...b } : v)) });
      } else if (t && zone) patch(b);
      return;
    }
    if (!zone) return;
    const seen = new Set(p.seen),
      room = tool.endsWith("room");
    for (const [k, r] of Object.entries(p.floor)) {
      const v = point(k);
      if (room ? r === zone : Math.max(Math.abs(v.x - b.x), Math.abs(v.y - b.y)) < radius) {
        if (tool.startsWith("Hide")) seen.delete(k);
        else seen.add(k);
      }
    }
    edit({ seen: [...seen] });
  }
  function zoom(mult: number) {
    move({ ...cam, width: Math.min(300, Math.max(6, cam.width * mult)) });
  }
  return (
    <section className="delve-ui delve-run">
      <div className="delve-row">
        <select aria-label="Dungeon" value={id} onChange={(e) => select(e.target.value)}>
          {Object.entries(plans).map(([k, v]) => (
            <option key={k} value={k}>
              {v.name}
            </option>
          ))}
        </select>
        <button onClick={() => add()}>+ Grid</button>
        <label className="delve-import">
          Import .ds
          <input
            type="file"
            hidden
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              e.target.value = "";
              const unit = Number(prompt("Drawing units per square", "36"));
              if (!unit || unit < 1) return;
              try {
                add(await importMap(file, unit));
              } catch {
                alert("Use a native single-map Dungeon Scrawl file with a visible floor layer.");
              }
            }}
          />
        </label>
        <small role="status">{status}</small>
        <button onClick={() => (live ? session.ready() : session.show("delve"))}>
          {live ? "Clear player map" : "Show player map"}
        </button>
        <BoardButton tile={{ id: "march", title: "Marching order" }} label="Marching order · GM screen" />
      </div>
      <div className="delve-row">
        {["Move", "Reveal room", "Hide room", "Reveal", "Hide", "Door"].map((k) => (
          <button key={k} aria-pressed={tool === k} onClick={() => mode(k)}>
            {k}
          </button>
        ))}
        {["Reveal", "Hide"].includes(tool) && (
          <select value={radius} onChange={(e) => brush(+e.target.value)}>
            {[1, 2, 3, 5].map((n) => (
              <option key={n} value={n}>
                {2 * n - 1} squares
              </option>
            ))}
          </select>
        )}
        <button onClick={() => zoom(0.65)}>＋</button>
        <button onClick={() => zoom(1.5)}>−</button>
        <button onClick={() => move(fit(p))}>Fit</button>
      </div>
      <Chart {...{ p, cam, move, pick, selected }} />
      <details>
        <summary>Map controls & door key</summary>
        <p>
          Pan by dragging the floor. Zoom at the centre. Add a token, then tap its destination or drag it. Enemies
          start concealed. Room boundaries are estimated from the drawing. Use Reveal or Hide for individual
          squares.
        </p>
        <p>
          Green open · red closed · blue specially locked · orange secret. Door toggles an opening. Closing a
          discovered door leaves it visible. Aim starts east and turns clockwise.
        </p>
      </details>
      <div className="delve-row">
        <label>
          <input type="checkbox" checked={p.dark} onChange={() => edit({ dark: !p.dark })} /> Blackout
        </label>
        <select aria-label="Unoccupied rooms" value={p.away} onChange={(e) => edit({ away: e.target.value })}>
          <option value="show">Keep explored</option>
          <option value="black">Blacken unoccupied</option>
          <option value="hide">Hide unoccupied</option>
        </select>
        <span>Drag to pan · 5 ft / square · {p.seen.length} explored</span>
      </div>
      <details>
        <summary>Player preview</summary>
        <Chart p={p} cam={cam} publicView />
      </details>
      <div className="delve-row">
        <select
          aria-label="Add Hunter"
          value=""
          onChange={(e) => {
            const h = source.party?.find((a) => a.hunter.id === e.target.value)?.hunter;
            if (h) put("hunter", h.name, portraitLook(h)?.id.replace(/-watch$/, ""));
          }}
        >
          <option value="">+ Hunter</option>
          {source.party?.map(({ hunter: h }) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </select>
        <button
          onClick={() => {
            const n = prompt("Hunter name");
            if (n) put("hunter", n);
          }}
        >
          + Guest
        </button>
        <input
          type="search"
          placeholder="Search Bestiary"
          value={search}
          onChange={(e) => query(e.target.value)}
        />
        {(["light", "sphere", "cone", "line"] as const).map((k) => (
          <button key={k} onClick={() => put(k, k)}>
            + {k}
          </button>
        ))}
      </div>
      {search && (
        <div className="delve-row">
          {source.enemies
            .filter((e) => e.name.toLowerCase().includes(search.toLowerCase()))
            .slice(0, 14)
            .map((e) => (
              <button key={e.id} onClick={() => put("enemy", e.name, undefined, data.links[e.id]?.images?.[0])}>
                {e.name}
              </button>
            ))}
        </div>
      )}
      <div className="delve-row">
        <select value={selected} aria-label="Selected token" onChange={(e) => focus(e.target.value)}>
          <option value="">Select token</option>
          {p.pieces.map((v, i) => (
            <option key={v.id} value={v.id}>
              {i + 1} · {v.name}
            </option>
          ))}
        </select>
        {t && (
          <>
            <button onClick={() => move({ x: t.x + 0.5, y: t.y + 0.5, width: 20 })}>Locate</button>
            {t.kind !== "hunter" && t.kind !== "light" && (
              <button onClick={() => patch({ hidden: !t.hidden })}>
                {t.hidden ? "Allow players to see" : "Conceal"}
              </button>
            )}
            <Light t={t} patch={patch} />
            <button
              onClick={() => {
                edit({ pieces: p.pieces.filter((v) => v !== t) });
                focus("");
              }}
            >
              Remove token
            </button>
          </>
        )}
      </div>
      <div className="delve-row">
        <label>
          <input type="checkbox" checked={p.tracking} onChange={() => edit({ tracking: !p.tracking })} /> Stretches
        </label>
        <label>
          <input type="checkbox" checked={p.order} onChange={() => edit({ order: !p.order })} /> Marching order
        </label>
      </div>
      {p.tracking && <Track p={p} edit={edit} />}
      {p.order && <March />}
    </section>
  );
}
