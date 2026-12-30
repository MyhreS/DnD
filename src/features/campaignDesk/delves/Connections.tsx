import { encodePlan } from "./planCodec";
import { useRef, useState } from "react";
import { Chart, type Camera } from "./Chart";
import { key, type Point, type Plan } from "./model";
import type { Edit } from "./Track";
import type { usePlans } from "./store";
import {
  kinds,
  routes,
  transferPlans,
  validateLink,
  type Passage,
} from "./passages";

type Props = {
  p: Plan;
  id: string;
  plans: Record<string, Plan>;
  edit: Edit;
  commitPair: ReturnType<typeof usePlans>["commitPair"];
  fit: (p: Plan) => Camera;
  selected: string[];
  clear: () => void;
  go: (id: string, pt: Point) => void;
};
function Landing({
  p,
  fit,
  at,
  set,
}: {
  p: Plan;
  fit: Props["fit"];
  at?: Point;
  set: (pt: Point) => void;
}) {
  const [cam, move] = useState(() => fit(p));
  return (
    <div style={{ minWidth: 0, flex: "1 1 280px" }}>
      <strong>
        {p.name} · {at ? key(at) : "Pick a square"}
      </strong>
      <div style={{ aspectRatio: "5 / 3", overflow: "hidden" }}>
        <Chart
          p={p}
          cam={cam}
          move={move}
          pick={(_, b) => {
            if (p.floor[key(b)]) set({ x: b.x, y: b.y });
          }}
          markings={{ pending: at ? [key(at)] : [], vertices: [], hide: false }}
        />
      </div>
    </div>
  );
}
export function Connections({
  p,
  id,
  plans,
  edit,
  commitPair,
  fit,
  selected,
  clear,
  go,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const links = routes(plans, id),
    others = Object.keys(plans).filter((k) => k !== id);
  const [dest, choose] = useState(""),
    [kind, change] = useState<Passage["kind"]>("Stairs"),
    [title, name] = useState(""),
    [both, toggle] = useState(true);
  const [from, start] = useState<Point>(),
    [to, end] = useState<Point>();
  const [ids, mark] = useState<string[]>([]),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const hunters = p.pieces.filter((t) => t.kind === "hunter");
  function create() {
    if (!from || !to) return;
    const link = {
      id: crypto.randomUUID(),
      from,
      to,
      kind,
      title: title.trim() || kind,
      both,
      destination: dest,
    };
    try {
      validateLink(p, plans[dest], link);
      const passages = [...(p.passages ?? []), link];
      if (
        new TextEncoder().encode(encodePlan({ ...p, passages })).length >
        800000
      )
        throw Error("Map exceeds save limit.");
      edit({ passages });
      choose("");
      warn("");
    } catch (e) {
      warn(String(e));
    }
  }
  async function travel(link: Passage, transfer: boolean) {
    const target = plans[link.destination];
    try {
      validateLink(p, target, link);
      if (transfer) {
        const [a, b] = transferPlans(p, target, link, ids);
        wait(true);
        clear();
        if (!(await commitPair(id, a, link.destination, b))) return;
      }
      dialog.current?.close();
      go(link.destination, link.to);
    } catch (e) {
      warn(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <button
        onClick={() => {
          const marked = hunters.filter((t) => selected.includes(t.id));
          mark((marked.length ? marked : hunters).map((t) => t.id));
          warn("");
          choose("");
          dialog.current?.showModal();
        }}
      >
        Connections · {links.length}
      </button>
      <dialog
        className="delve-reference delve-ui"
        aria-label="Dungeon connections"
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <header>
          <strong>{p.name} · Connections</strong>
          <button disabled={busy} onClick={() => dialog.current?.close()}>
            Close
          </button>
        </header>
        {error && <p role="alert">{error}</p>}
        {busy && <p role="status">Saving both maps…</p>}
        <fieldset style={{ minWidth: 0 }} disabled={busy}>
          {dest && plans[dest] ? (
            <>
              <div className="delve-row">
                <select
                  aria-label="Connection type"
                  value={kind}
                  onChange={(e) => change(e.target.value as Passage["kind"])}
                >
                  {kinds.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
                <input
                  placeholder="Connection name"
                  value={title}
                  onChange={(e) => name(e.target.value)}
                />
                <select
                  aria-label="Destination"
                  value={dest}
                  onChange={(e) => {
                    choose(e.target.value);
                    end(undefined);
                  }}
                >
                  {others.map((k) => (
                    <option key={k} value={k}>
                      {plans[k].name}
                    </option>
                  ))}
                </select>
                <label>
                  <input
                    type="checkbox"
                    checked={both}
                    onChange={(e) => toggle(e.target.checked)}
                  />
                  Two-way
                </label>
              </div>
              <p>
                Pick the departure and arrival floor squares. These views are
                private.
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                <Landing p={p} fit={fit} at={from} set={start} />
                <Landing
                  key={dest}
                  p={plans[dest]}
                  fit={fit}
                  at={to}
                  set={end}
                />
              </div>
              <div className="delve-row">
                <button disabled={!from || !to} onClick={create}>
                  Save connection
                </button>
                <button onClick={() => choose("")}>Cancel</button>
              </div>
            </>
          ) : (
            <>
              {others.length ? (
                <button
                  onClick={() => {
                    start(undefined);
                    end(undefined);
                    name("");
                    choose(others[0]);
                    warn("");
                  }}
                >
                  + Connection
                </button>
              ) : (
                <p>Create a second dungeon map to connect floors.</p>
              )}
              {!!links.length && (
                <>
                  <h3>Travelling Hunters</h3>
                  <div className="delve-row">
                    {hunters.map((t) => (
                      <label key={t.id}>
                        <input
                          type="checkbox"
                          checked={ids.includes(t.id)}
                          onChange={(e) =>
                            mark(
                              e.target.checked
                                ? [...ids, t.id]
                                : ids.filter((v) => v !== t.id),
                            )
                          }
                        />
                        {t.name}
                      </label>
                    ))}
                  </div>
                  <p>
                    View leaves everyone in place. Moving takes the checked
                    Hunters from anywhere on this floor. The player map closes
                    until you show it again.
                  </p>
                </>
              )}
              {links.map((l) => (
                <section key={l.owner + l.id}>
                  <h3>
                    {l.title === l.kind ? l.kind : l.title + " · " + l.kind}{" "}
                    {key(l.from)} {l.both ? "↔" : "→"}{" "}
                    {plans[l.destination]?.name ?? "Unavailable"} · {key(l.to)}
                  </h3>
                  <div className="delve-row">
                    <button onClick={() => void travel(l, false)}>
                      View destination
                    </button>
                    <button
                      disabled={!ids.length}
                      onClick={() => void travel(l, true)}
                    >
                      Move selected ({ids.length})
                    </button>
                    {l.owner === id && (
                      <button
                        onClick={() => {
                          if (
                            window.confirm(
                              "Remove this connection in both directions?",
                            )
                          )
                            edit({
                              passages: p.passages?.filter(
                                (v) => v.id !== l.id,
                              ),
                            });
                        }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </section>
              ))}
            </>
          )}
        </fieldset>
      </dialog>
    </>
  );
}
