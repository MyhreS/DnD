import { useState, memo } from "react";
import { studioMap, shape } from "./blueprints";
import { fresh } from "./records";
import { prepareMap } from "./preparation";
import { importMap } from "./importMap";
import { blank, type Plan } from "./model";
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
import {
  editable,
  exportMap,
  purge,
  readMap,
  shelves,
  type Entry,
} from "./records";
import { useMemo } from "react";

function download(p: Plan) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(
    new Blob([exportMap(p)], { type: "application/json" }),
  );
  a.href = url;
  a.download = p.name.replace(/[^\p{L}\p{N} _.-]/gu, "_") + ".csmap";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function Library({
  editing,
  plans,
  save,
  pair,
  open,
  status,
  retry,
}: {
  editing: boolean;
  plans: Record<string, Plan>;
  save: (id: string, p: Plan) => boolean;
  pair: (a: string, p: Plan, b: string, q: Plan) => Promise<boolean>;
  open: (id: string, setup: boolean) => void;
  status: string;
  retry?: () => void;
}) {
  const { maps, runs, archive } = useMemo(() => shelves(plans), [plans]);
  const [tab, setTab] = useState(editing ? "VTT map library" : "Delves");
  const [selected, pick] = useState(""),
    [form, show] = useState(""),
    [name, type] = useState("");
  const [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [localClock, isolate] = useState(false);
  const [prep, attach] = useState<File>(),
    [grid, setGrid] = useState(false);
  const library = tab === "VTT map library",
    bin = tab === "Deleted";
  const items = library ? maps : bin ? archive : runs;
  const current = items.find((e) => e.id === selected);
  const choosing = form === "run";
  function navigate(next: string, mode = "", id = "") {
    setTab(next);
    pick(id);
    show(mode);
    warn("");
    type("");
    attach(undefined);
    isolate(false);
    setGrid(false);
  }
  async function perform(action: () => Promise<void>) {
    if (busy) return;
    wait(true);
    warn("");
    try {
      await action();
    } catch (e) {
      warn(e instanceof Error ? e.message : "Could not save changes.");
    } finally {
      wait(false);
    }
  }
  function add(p: Plan) {
    const key = crypto.randomUUID();
    if (!save(key, p))
      throw Error("Could not save. Check the save status and map size.");
    return key;
  }
  function change(entry: Entry, next: Plan, launch = false) {
    void perform(async () => {
      const real = (key: string) =>
        key.startsWith("run:") ? crypto.randomUUID() : key;
      const key = real(entry.id),
        other = entry.companion;
      if (other) {
        if (!(await pair(key, next, real(other.id), other.plan)))
          throw Error("Please reload your library.");
      } else if (next !== plans[key] && !save(key, next))
        throw Error("Could not save. Check the save status.");
      if (launch) open(key, next.record === "map");
      else pick("");
    });
  }
  function remove(entry: Entry) {
    const p = entry.plan,
      kind = p.record === "map" ? "map" : "delve";
    if (
      window.confirm(
        bin
          ? "Permanently delete the " +
              kind +
              " “" +
              p.name +
              "”? This cannot be undone."
          : "Move the " +
              kind +
              " “" +
              p.name +
              "” to Deleted? " +
              (library
                ? "Existing delves will keep their copies."
                : "The original map stays in the library."),
      )
    )
      change(entry, bin ? purge(p) : { ...p, archived: true });
  }
  return (
    <section className="delve-ui dv-library">
      <header>
        <h2>{choosing ? "Choose a starting map" : tab}</h2>
        <small role="status">{status}</small>
        {retry && <button onClick={retry}>Recover saves</button>}
      </header>
      <fieldset disabled={busy}>
        <nav>
          {["Delves", "VTT map library", "Deleted"].map((title, i) => (
            <button
              key={title}
              aria-pressed={title === tab}
              onClick={() => navigate(title)}
            >
              {title} · {[runs, maps, archive][i].length}
            </button>
          ))}
          <span style={{ flex: 1 }} />
          {choosing ? (
            <button onClick={() => navigate("Delves")}>Cancel new delve</button>
          ) : library ? (
            <>
              <button onClick={() => navigate(tab, "import")}>Import</button>
              <button
                className="dv-primary"
                onClick={() => navigate(tab, "map")}
              >
                + New map
              </button>
            </>
          ) : (
            !bin && (<>
              <button onClick={()=>navigate(tab,"simple")}>+ Simple delve</button>
              <button
                className="dv-primary"
                onClick={() => navigate("VTT map library", "run")}
              >
                + New VTT delve
              </button></>
            )
          )}
        </nav>
        {error && <p role="alert">{error}</p>}
        {form === "simple" && <form onSubmit={event=>{
          event.preventDefault();
          if(name.trim()) void perform(async()=>open(add({...blank(name.trim()),floor:{},simple:true,record:"delve",localClock}),false));
        }}>
          <input aria-label="Simple delve name" placeholder="Delve name" required maxLength={80} value={name} onChange={e=>type(e.target.value)}/>
          <label><input type="checkbox" checked={!localClock} onChange={e=>isolate(!e.target.checked)}/> Advance campaign clock</label>
          <button disabled={busy||!name.trim()} className="dv-primary">Create simple delve</button>
          <button type="button" onClick={()=>navigate(tab)}>Cancel</button>
        </form>}
        {form === "import" && (
          <form onSubmit={(e) => e.preventDefault()}>
            <label>
              Optional GM preparation for .ds
              <input
                type="file"
                onChange={(e) => attach(e.target.files?.[0])}
              />
            </label>
            <label>
              Import .csmap or Dungeon Scrawl .ds
              <input
                type="file"
                accept=".csmap,.ds"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  void perform(async () => {
                    if (file.size > 1000000 && /\.csmap$/i.test(file.name))
                      throw Error("Map exceeds the import limit.");
                    const p = /\.csmap$/i.test(file.name)
                      ? readMap(await file.text())
                      : prep
                        ? await prepareMap(file, prep)
                        : await importMap(file, 0);
                    const key = add({ ...p, record: "map" });
                    navigate(tab, "", key);
                  });
                }}
              />
            </label>
            <button type="button" onClick={() => navigate(tab)}>
              Cancel
            </button>
          </form>
        )}
        {(form === "map" || (choosing && current)) && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              void perform(async () => {
                if (choosing && current) {
                  if (!Object.keys(current.plan.floor).length) return;
                  open(
                    add({
                      ...fresh(current.plan, name.trim(), current.id),
                      localClock,
                    }),
                    true,
                  );
                } else if (form === "map") {
                  const p = studioMap(name.trim());
                  open(
                    add({
                      ...(grid
                        ? shape(
                            p,
                            "Room",
                            [
                              [0, 0],
                              [36, 24],
                            ],
                            "Stone",
                            1,
                            "closed",
                          )
                        : p),
                      record: "map",
                    }),
                    true,
                  );
                }
              });
            }}
          >
            {choosing ? (
              <strong>{current?.plan.name}</strong>
            ) : (
              <label>
                Canvas
                <select
                  value={grid ? "grid" : "blank"}
                  onChange={(e) => setGrid(e.target.value === "grid")}
                >
                  <option value="blank">Blank</option>
                  <option value="grid">36 × 24 grid</option>
                </select>
              </label>
            )}
            <label>
              {choosing ? "Delve" : "Map"} name
              <input
                required
                maxLength={80}
                autoFocus
                value={name}
                onChange={(e) => type(e.target.value)}
              />
            </label>
            {choosing && (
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
              disabled={
                !name.trim() ||
                !!(
                  choosing &&
                  current &&
                  !Object.keys(current.plan.floor).length
                )
              }
            >
              {choosing ? "Create & add hunters" : "Open editor"}
            </button>
            {!choosing && (
              <button type="button" onClick={() => navigate(tab)}>
                Cancel
              </button>
            )}
          </form>
        )}
        {choosing && !current && (
          <p>Select a map below. The new delve starts with an empty party.</p>
        )}
        {library && !form && current && (
          <div className="dv-actions">
            <strong>{current.plan.name}</strong>
            <button
              className="dv-primary"
              onClick={() => change(current, editable(current.plan), true)}
            >
              Open
            </button>
            <button
              onClick={() =>
                void perform(async () => {
                  const p = current.plan;
                  const title = window
                    .prompt(
                      "Name the duplicate",
                      p.name.slice(0, 70) + " · copy",
                    )
                    ?.trim();
                  if (title)
                    pick(
                      add({ ...structuredClone(p), name: title.slice(0, 80) }),
                    );
                })
              }
            >
              Duplicate
            </button>
            <button onClick={() => download(current.plan)}>Export</button>
            <button
              onClick={() => {
                const title = window
                  .prompt("Rename map", current.plan.name)
                  ?.trim();
                if (title)
                  change(current, {
                    ...current.plan,
                    name: title.slice(0, 80),
                  });
              }}
            >
              Rename
            </button>
            <button onClick={() => remove(current)}>Delete</button>
          </div>
        )}
        {!items.length && (
          <p>
            {bin
              ? "Deleted is empty."
              : library
                ? "Create or import a map in VTT map library."
                : "No saved delves. Choose a simple delve or start from a VTT map."}
          </p>
        )}
        <div className="dv-shelf">
          {items.map((entry) => {
            const { id, plan: p } = entry;
            const hunters = p.pieces.filter((t) => t.kind === "hunter").length;
            const title = (
              <>
                {p.simple?<div className="dv-mini">◷ Simple delve</div>:<Mini floor={p.floor} />}
                <strong>{p.name}</strong>
                <small>
                  {p.record === "map"
                    ? "Map · " + Object.keys(p.floor).length + " squares"
                    : [
                        bin ? "Delve" : "",
                        plans[p.sourceId || ""]?.name,
                        hunters + (hunters === 1 ? " hunter" : " hunters"),
                        p.history.length +
                          (p.history.length === 1 ? " stretch" : " stretches"),
                        p.localClock ? "Local clock" : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                </small>
              </>
            );
            return library ? (
              <button
                className="dv-select"
                key={id}
                aria-pressed={id === selected}
                onClick={() => {
                  pick(id);
                  if (!choosing) show("");
                  warn("");
                }}
              >
                {title}
              </button>
            ) : (
              <article key={id}>
                {title}
                <footer>
                  {bin ? (
                    <button
                      onClick={() => change(entry, { ...p, archived: false })}
                    >
                      Restore
                    </button>
                  ) : (
                    <>
                      <button
                        className="dv-primary"
                        onClick={() => change(entry, p, true)}
                      >
                        Resume
                      </button>
                      <button
                        onClick={() => {
                          const title = window
                            .prompt("Rename delve", p.name)
                            ?.trim();
                          if (title)
                            change(entry, { ...p, name: title.slice(0, 80) });
                        }}
                      >
                        Rename
                      </button>
                    </>
                  )}
                  <button onClick={() => remove(entry)}>
                    {bin ? "Delete permanently" : "Delete"}
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
      </fieldset>
    </section>
  );
}
