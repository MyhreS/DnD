import { useState, memo } from "react";
import { studioMap, shape } from "./blueprints";
import { fresh } from "./records";
import { prepareMap } from "./preparation";
import { importMap } from "./importMap";
import type { Plan } from "./model";
const Mini = memo(function Mini({ floor }: { floor: Plan["floor"] }) {
  const cells = Object.keys(floor).map((s) => s.split(",").map(Number));
  if (!cells.length) return <div className="dv-mini">Blank canvas</div>;
  let l = Infinity,
    r = -Infinity,
    t = Infinity,
    b = -Infinity;
  for (const [x, y] of cells) {
    l = Math.min(l, x);
    r = Math.max(r, x);
    t = Math.min(t, y);
    b = Math.max(b, y);
  }
  return (
    <svg
      className="dv-mini"
      aria-hidden
      viewBox={[l - 1, t - 1, r - l + 3, b - t + 3].join(" ")}
    >
      <path
        fill="currentColor"
        d={cells
          .map(([x, y]) => "M" + x + " " + y + "h1.05v1.05h-1.05Z")
          .join("")}
      />
    </svg>
  );
});
export function Library({
  editing,
  plans,
  save,
  open,
  status,
  retry,
}: {
  editing: boolean;
  plans: Record<string, Plan>;
  save: (id: string, p: Plan) => boolean;
  open: (id: string, setup: boolean) => void;
  status: string;
  retry?: () => void;
}) {
  const entries = Object.entries(plans);
  const maps = entries.filter(([, p]) => !p.archived && p.record !== "delve");
  const ready = maps.filter(([, p]) => Object.keys(p.floor).length);
  const runs = entries.filter(
    ([id, p]) =>
      !p.archived &&
      p.record !== "map" &&
      !entries.some(([, v]) => v.legacyOf === id),
  );
  const [tab, set] = useState(
      !editing && runs.length ? "Saved delves" : "Map library",
    ),
    [form, show] = useState(""),
    [name, type] = useState(""),
    [source, pick] = useState(""),
    [prep, attach] = useState<File>(),
    [error, warn] = useState(""),
    [localClock, isolate] = useState(false),
    [busy, wait] = useState(false);
  function start(mode: string, key = "") {
    show(mode);
    isolate(false);
    type("");
    pick(mode === "run" ? key || ready[0]?.[0] || "" : "");
    warn("");
    attach(undefined);
  }
  function create(p: Plan, setup = true) {
    const key = crypto.randomUUID();
    if (save(key, p)) {
      start("");
      open(key, setup);
    } else warn("Could not save. Check the save status before trying again.");
  }
  const archive = entries.filter(([, p]) => p.archived);
  const list =
    tab === "Archive" ? archive : tab === "Map library" ? maps : runs;
  return (
    <section className="delve-ui dv-library">
      <header>
        <h2>Delves</h2>
        <small role="status">{status}</small>
        {retry && <button onClick={retry}>Recover saves</button>}
        <button onClick={() => start("map")}>+ New map</button>
        <button className="dv-primary" onClick={() => start("run")}>
          + New delve
        </button>
      </header>
      <nav>
        {["Saved delves", "Map library", "Archive"].map((s, i) => (
          <button
            key={s}
            aria-pressed={tab === s}
            onClick={() => {
              set(s);
              start("");
            }}
          >
            {s} · {[runs, maps, archive][i].length}
          </button>
        ))}
      </nav>
      {form && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            if (form === "run")
              create({
                ...fresh(plans[source], name.trim(), source),
                localClock,
              });
            else {
              const map = studioMap(name.trim());
              create({
                ...(source === "grid"
                  ? shape(
                      map,
                      "Room",
                      [
                        [0, 0],
                        [36, 24],
                      ],
                      "Stone",
                      1,
                      "closed",
                    )
                  : map),
                record: "map",
              });
            }
          }}
        >
          <strong>
            {form === "run" ? "Start a fresh delve" : "Create a map"}
          </strong>
          {form === "run" ? (
            ready.length ? (
              <label>
                Starting map
                <select value={source} onChange={(e) => pick(e.target.value)}>
                  {ready.map(([k, p]) => (
                    <option key={k} value={k}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p>Build or import a map with a floor first.</p>
            )
          ) : (
            <label>
              Canvas
              <select
                value={source === "grid" ? "grid" : "blank"}
                onChange={(e) => pick(e.target.value)}
              >
                <option value="blank">Blank</option>
                <option value="grid">36 × 24 grid</option>
              </select>
            </label>
          )}
          <label>
            {form === "run" ? "Delve" : "Map"} name
            <input
              autoFocus
              required
              maxLength={80}
              value={name}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          {form === "run" && (
            <label style={{ display: "flex", alignItems: "center" }}>
              <input
                type="checkbox"
                checked={localClock}
                onChange={(e) => isolate(e.target.checked)}
              />
              Keep stretches off the campaign clock
            </label>
          )}
          <button
            className="dv-primary"
            disabled={!name.trim() || (form === "run" && !source)}
          >
            {form === "run" ? "Create & add hunters" : "Open editor"}
          </button>
          <button type="button" onClick={() => start("")}>
            Cancel
          </button>
        </form>
      )}
      {tab === "Map library" && (
        <details>
          <summary>Import a Dungeon Scrawl map</summary>
          <div className="delve-row">
            <label>
              Optional GM preparation
              <input
                type="file"
                onChange={(e) => attach(e.target.files?.[0])}
              />
            </label>
            <label>
              Map (.ds)
              <input
                type="file"
                accept=".ds"
                disabled={busy}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  e.target.value = "";
                  wait(true);
                  try {
                    const p = prep
                      ? await prepareMap(f, prep)
                      : await importMap(f, 0);
                    create(fresh(p, p.name));
                  } catch (err) {
                    warn(String(err));
                  } finally {
                    wait(false);
                  }
                }}
              />
            </label>
          </div>
        </details>
      )}
      {error && <p role="alert">{error}</p>}
      {!list.length && (
        <p>
          {tab === "Archive"
            ? "Nothing archived."
            : tab === "Map library"
              ? "Create a map or import a .ds file."
              : "Choose New delve to start from a map. Each delve has its own party and exploration."}
        </p>
      )}
      <div className="dv-shelf">
        {list.map(([id, p]) => {
          const hunters = p.pieces.filter((t) => t.kind === "hunter").length;
          const design = tab === "Map library" || p.record === "map";
          const clone = () => {
            const copy = fresh(p, p.name.slice(0, 70) + " · copy");
            if (copy.drawing) create(copy);
            else {
              if (save(crypto.randomUUID(), copy)) set("Map library");
            }
          };
          return (
            <article key={id}>
              <Mini floor={p.floor} />
              <h3>{p.name}</h3>
              <small>
                {design
                  ? Object.keys(p.floor).length + " squares"
                  : [
                      plans[p.sourceId || ""]?.name,
                      hunters + (hunters === 1 ? " hunter" : " hunters"),
                      p.history.length +
                        (p.history.length === 1 ? " stretch" : " stretches"),
                      p.localClock ? "Local clock" : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
              </small>
              <footer>
                {p.archived ? (
                  <button onClick={() => save(id, { ...p, archived: false })}>
                    Restore
                  </button>
                ) : (
                  <>
                    {design ? (
                      <>
                        <button
                          className="dv-primary"
                          disabled={!Object.keys(p.floor).length}
                          onClick={() => start("run", id)}
                        >
                          New delve
                        </button>
                        {p.record === "map" && p.drawing && (
                          <button onClick={() => open(id, true)}>Edit</button>
                        )}
                        <button onClick={clone}>
                          {p.record || !p.drawing
                            ? "Duplicate"
                            : "Duplicate & edit"}
                        </button>
                      </>
                    ) : (
                      <button
                        className="dv-primary"
                        onClick={() =>
                          p.record
                            ? open(id, false)
                            : create(
                                {
                                  ...structuredClone(p),
                                  record: "delve",
                                  legacyOf: id,
                                  sourceId: id,
                                  passages: [],
                                },
                                false,
                              )
                        }
                      >
                        Resume
                      </button>
                    )}
                    {p.record && (
                      <button
                        onClick={() => {
                          const title = window
                            .prompt("Rename " + p.name, p.name)
                            ?.trim();
                          if (title && title !== p.name)
                            save(id, { ...p, name: title.slice(0, 80) });
                        }}
                      >
                        Rename
                      </button>
                    )}
                    <button
                      onClick={() => {
                        if (
                          window.confirm(
                            "Archive " +
                              p.name +
                              "? " +
                              (!p.record
                                ? "This legacy map and its original progress will move together. "
                                : "") +
                              "You can restore it later.",
                          )
                        )
                          save(id, { ...p, archived: true });
                      }}
                    >
                      Archive
                    </button>
                  </>
                )}
              </footer>
            </article>
          );
        })}
      </div>
    </section>
  );
}
