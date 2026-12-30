import { seatGrid } from "../lib/seatGrid";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  delveSeat,
  offset,
  permissions,
  type Answer,
  type Intent,
  type View,
} from "../lib/delveSeat";
export function Grid({
  view,
  choose,
  selected,
  shape = "",
  radius = 0,
}: {
  view: View;
  choose?: (n: number) => void;
  selected?: number;
  shape?: string;
  radius?: number;
}) {
  const aim = offset(selected ?? 312);
  const cells = new Set(view.cells);
  const { side, indices } = seatGrid(view.cells);
  const [zoom, setZoom] = useState(false);
  const pane = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLButtonElement>(null);
  function center() {
    const box = pane.current,
      button = target.current;
    if (!box || !button) return;
    box.scrollLeft =
      button.offsetLeft + (button.offsetWidth - box.clientWidth) / 2;
    box.scrollTop =
      button.offsetTop + (button.offsetHeight - box.clientHeight) / 2;
  }
  useLayoutEffect(() => {
    if (zoom) center();
  }, [zoom]);
  return (
    <>
      {choose && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            className="btn"
            aria-pressed={zoom}
            onClick={() => setZoom(!zoom)}
          >
            {zoom ? "Fit grid" : "Zoom in"}
          </button>
          {zoom && (
            <button className="btn" onClick={center}>
              Center selection
            </button>
          )}
          <span role="status">
            {aim.x === 0 && aim.y === 0
              ? "Your hunter"
              : [
                  aim.x && Math.abs(aim.x) + (aim.x > 0 ? " east" : " west"),
                  aim.y && Math.abs(aim.y) + (aim.y > 0 ? " south" : " north"),
                ]
                  .filter(Boolean)
                  .join(" · ")}
          </span>
        </div>
      )}
      <div
        ref={pane}
        style={{
          position: "relative",
          width: "min(100%,560px)",
          aspectRatio: "1",
          overflow: "auto",
          margin: "8px auto",
          background: "#050608",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(" + side + ",minmax(0,1fr))",
            gridTemplateRows: "repeat(" + side + ",minmax(0,1fr))",
            width: zoom ? "max(150%, " + side * 44 + "px)" : "100%",
            aspectRatio: "1",
            background: "#050608",
          }}
        >
          {indices.map((i) => {
            if (!cells.has(i)) return <span key={i} />;
            const { x, y } = offset(i),
              distance = Math.hypot(x, y),
              dot = x * aim.x + y * aim.y;
            const lit =
              shape === "Sphere"
                ? Math.hypot(x - aim.x, y - aim.y) * 5 <= radius
                : shape === "Cone" &&
                  distance * 5 <= radius &&
                  dot > 0 &&
                  Math.abs(x * aim.y - y * aim.x) * 2 <= dot;
            const style = {
              background:
                i === 312
                  ? "#a17e40"
                  : i === selected
                    ? "#ce6242"
                    : lit
                      ? "#36766d"
                      : "#393839",
              border: "1px solid #17171a",
              color: "white",
              padding: 0,
              minWidth: 0,
              minHeight: 0,
              fontSize: zoom || side <= 9 ? "16px" : "10px",
              lineHeight: 1,
            };
            return choose ? (
              <button
                key={i}
                ref={i === (selected ?? 312) ? target : undefined}
                aria-pressed={i === selected}
                type="button"
                aria-label={"Square " + x + ", " + y}
                style={style}
                onClick={() => choose(i)}
              >
                {i === 312 ? "◆" : ""}
              </button>
            ) : (
              <span key={i} style={style} />
            );
          })}
        </div>
      </div>
    </>
  );
}
export function DelveSeat({
  gameId,
  characterId,
}: {
  gameId: string;
  characterId: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Online delve</summary>
      {open && (
        <Seat
          key={gameId + ":" + characterId}
          gameId={gameId}
          characterId={characterId}
        />
      )}
    </details>
  );
}
function Seat({
  gameId,
  characterId,
}: {
  gameId: string;
  characterId: string;
}) {
  const [data, set] = useState<Answer>(),
    [message, tell] = useState("Checking access…"),
    [retry, refresh] = useState(0);
  useEffect(() => {
    let stopped = false,
      timer = 0;
    let current = "",
      expiry = 0;
    async function load() {
      const start = Date.now();
      try {
        const { data: next } = await delveSeat({
          op: "read",
          gameId,
          characterId,
        });
        if (stopped) return;
        const remaining = next.remaining - (Date.now() - start);
        if (remaining <= 0) throw Error("Share expired");
        if (current !== next.version) {
          current = next.version;
          set(next);
        } else if (next.request) {
          set(next);
        }
        clearTimeout(expiry);
        expiry = window.setTimeout(() => {
          current = "";
          set(undefined);
          tell("Share expired.");
        }, remaining);
        timer = window.setTimeout(
          load,
          Math.min(15000, Math.max(250, next.remaining)),
        );
      } catch {
        if (!stopped) {
          set(undefined);
          tell("No current share. Ask your GM to share your hunter’s view.");
        }
      }
    }
    void load();
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearTimeout(expiry);
    };
  }, [gameId, characterId, retry]);
  if (!data)
    return (
      <p>
        {message}{" "}
        <button onClick={() => refresh(retry + 1)}>Check again</button>
      </p>
    );
  return (
    <SharedGrid
      key={data.version}
      data={data}
      gameId={gameId}
      characterId={characterId}
    />
  );
}
function SharedGrid({
  data,
  gameId,
  characterId,
}: {
  data: Answer;
  gameId: string;
  characterId: string;
}) {
  const [cell, choose] = useState(data.request?.cell ?? 312),
    [shape, draw] = useState(""),
    [radius, size] = useState(15),
    [busy, wait] = useState(false),
    [sent, remember] = useState<Intent>(),
    [error, tell] = useState("");
  const pending = data.request ?? sent;
  const { view, version } = data;
  const aim = view.cells.includes(cell) ? cell : 312;
  const { x, y } = offset(aim);
  async function send(kind: Intent["kind"]) {
    if (busy || pending || aim === 312) return;
    wait(true);
    try {
      await delveSeat({
        op: "request",
        gameId,
        characterId,
        version,
        kind,
        cell: aim,
      });
      remember({ kind, cell: aim });
    } catch {
      tell("Could not confirm delivery. Reopen Online delve to check.");
    } finally {
      wait(false);
    }
  }
  return (
    <section>
      <p>
        Gold marks your hunter. Select a visible square. Each square is 5 ft.
      </p>
      {view.note && <p style={{ whiteSpace: "pre-wrap" }}>{view.note}</p>}
      {view.conditions.length > 0 && <p>{view.conditions.join(" · ")}</p>}
      <Grid
        view={view}
        selected={aim}
        choose={choose}
        shape={view.grants.includes("rite") ? shape : ""}
        radius={radius}
      />
      {view.grants.includes("measure") && (
        <p>{Math.round(Math.hypot(x, y) * 50) / 10} ft from you</p>
      )}
      {view.grants.includes("rite") && (
        <>
          <select
            aria-label="Rite shape"
            value={shape}
            onChange={(e) => draw(e.target.value)}
          >
            <option value="">No preview</option>
            <option>Sphere</option>
            <option>Cone</option>
          </select>
          <label>
            {" "}
            Feet{" "}
            <input
              type="number"
              min={5}
              max={120}
              step={5}
              value={radius}
              onChange={(e) =>
                size(Math.max(5, Math.min(120, +e.target.value)))
              }
            />
          </label>
          <p>Range guide only. Check cover with the GM.</p>
        </>
      )}
      {(["move", "rotate", "ping"] as const)
        .filter((k) => view.grants.includes(k))
        .map((k) => (
          <button
            className="btn"
            key={k}
            disabled={aim === 312 || busy || !!pending}
            onClick={() => void send(k)}
          >
            {permissions[k]}
          </button>
        ))}
      <p role="status">
        {pending
          ? permissions[pending.kind] +
            " sent · awaiting GM review (square " +
            offset(pending.cell).x +
            ", " +
            offset(pending.cell).y +
            ")."
          : busy
            ? "Sending…"
            : error || "One request per shared view."}
      </p>
    </section>
  );
}
