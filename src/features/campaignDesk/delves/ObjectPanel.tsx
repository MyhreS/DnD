import { encodePlan } from "./planCodec";
import { Needle } from "./Needle";
import { closingOn } from "./tokens";
import { leverDoor, pullLever } from "./doors";
import { Chart } from "./Chart";
import { artFootprint } from "./propLinks";
import { covers, footprint, rectangle } from "./fixtures";
import { useContext, useRef, useState, useLayoutEffect } from "react";
import { Sources } from "../board/Find";
import { BoardButton } from "../board/Board";
import { useShelf } from "../reference/model";
import {
  assertFixtures,
  createFixture,
  symbols,
  type Fixture,
  type Kind,
} from "./fixtures";
import { key, type Plan, type Point } from "./model";

export function ObjectPicker({
  p,
  kind,
  set,
  choose,
}: {
  p: Plan;
  kind: Kind;
  set: (k: Kind) => void;
  choose: (v: Point) => void;
}) {
  return (
    <>
      <select
        aria-label="Object type"
        value={kind}
        onChange={(e) => set(e.target.value as Kind)}
      >
        {Object.keys(symbols).map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
      <select
        aria-label="Object directory"
        value=""
        onChange={(e) => {
          const o = p.fixtures?.find((o) => o.id === e.target.value);
          if (o) choose(o);
        }}
      >
        <option value="">Objects · {p.fixtures?.length ?? 0}</option>
        {p.fixtures?.map((o) => (
          <option key={o.id} value={o.id}>
            {o.title} · {key(o)}
            {o.destroyed ? " · destroyed" : o.hidden ? " · hidden" : ""}
          </option>
        ))}
      </select>
      <small>Tap a floor square to add or inspect an object.</small>
    </>
  );
}
export function ObjectPanel({
  p,
  at,
  kind,
  save,
  close,
  draft = false,
}: {
  p: Plan;
  at: Point;
  kind: Kind;
  save: (fixtures: Fixture[], doors?: Plan["doors"]) => void;
  close: () => void;
  draft?: boolean;
}) {
  const old = p.fixtures?.find((o) => covers(o, at));
  const [o, set] = useState(() => old ?? createFixture(kind, at));
  const art = p.drawing?.objects.find((v) => v.fixtureId === o.id);
  const occupied = footprint(o);
  const width = new Set(occupied.map((c) => c.x)).size,
    height = new Set(occupied.map((c) => c.y)).size;
  const [preview, showPreview] = useState(false);
  const proposed = {
    ...p,
    fixtures: [...(p.fixtures ?? []).filter((f) => f.id !== o.id), o],
  };
  let conflict = "";
  try {
    assertFixtures(proposed);
  } catch (e) {
    conflict = (e as Error).message;
  }
  const [error, warn] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  const removeButton=useRef<HTMLButtonElement>(null);
  const { data, files } = useShelf(),
    src = useContext(Sources)!;
  const page = o.journal && src.saved.get(o.journal);
  const picture = o.image && files.get(o.image);
  const patch = (delta: Partial<Fixture>) => {
    warn("");
    set({ ...o, ...delta });
  };
  useLayoutEffect(() => {
    modal.current?.showModal();
  }, []);
  const linked = o.kind === "Lever" && o.doorLink;
  const target = leverDoor(p.doors, o.doorLink);
  function commit(remove = false, operate = false) {
    const fixtures = (p.fixtures ?? []).filter((v) => v.id !== o.id);
    if (!remove) fixtures.push(o);
    try {
      const doors = operate ? pullLever(p.doors, o.doorLink) : p.doors;
      const blocked = operate && closingOn(p, { ...p, doors });
      if (blocked) throw Error(blocked.name + " is in the doorway.");
      assertFixtures({ ...p, fixtures });
      if (
        new TextEncoder().encode(encodePlan({ ...p, fixtures, doors })).length >
        800000
      )
        throw Error("Map exceeds the save limit.");
      save(fixtures, operate ? doors : undefined);
      close();
    } catch (e) {
      warn((e as Error).message);
    }
  }
  const available = !o.locked || o.destroyed;
  const useName =
    o.kind === "Pit" && o.retractable
      ? o.active
        ? "Retract slabs"
        : "Cover pit"
      : ["Chest", "Portal", "Barricade"].includes(o.kind)
        ? o.active
          ? "Close object"
          : "Open object"
        : o.active
          ? "Deactivate"
          : "Activate";
  return (
    <dialog
      ref={modal}
      onKeyDown={e=>{
        if(!draft||!old||e.defaultPrevented||e.key!=="Backspace"||e.nativeEvent.isComposing||
          e.metaKey||e.ctrlKey||e.altKey)return;
        if(e.target instanceof Element&&e.target.closest("input,textarea,select,[contenteditable],[role=textbox]"))return;
        e.preventDefault();
        e.stopPropagation();
        if(!e.repeat)removeButton.current?.click();
      }}
      className="delve-reference"
      aria-label="Object details"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header>
        <strong>
          {o.kind} · {key(o)}
        </strong>
        <button disabled={!!conflict} onClick={() => commit()}>
          {draft ? "Apply to draft" : "Save object"}
        </button>
        <button onClick={close}>Cancel</button>
      </header>
      {(error || (!preview && conflict)) && (
        <p role="alert">{error || conflict}</p>
      )}
      <div className="delve-row">
        {draft && o.kind === "Lever" && (
          <select
            aria-label="Lever door"
            value={target ? p.doors.indexOf(target) : -1}
            onChange={(e) => {
              const d = p.doors[Number(e.target.value)];
              if (d) patch({ doorLink: [d[0], d[1], d[2]] });
              else {
                const copy = { ...o };
                delete copy.doorLink;
                delete copy.needle;
                set(copy);
              }
            }}
          >
            <option value={-1}>No linked door</option>
            {p.doors.map((d, i) => (
              <option key={i} value={i}>
                Door {i + 1} · {d[0].toFixed(1)}, {d[1].toFixed(1)}
              </option>
            ))}
          </select>
        )}
        <input
          aria-label="Object name"
          value={o.title}
          onChange={(e) => patch({ title: e.target.value })}
        />
        <button
          aria-pressed={!o.hidden}
          onClick={() => patch({ hidden: !o.hidden })}
        >
          {o.hidden ? "Hidden · reveal" : "Discovered · hide"}
        </button>
        {draft && (linked || o.kind === "Chest") && (
          <button
            aria-pressed={!!o.needle}
            onClick={() => {
              if (o.needle) {
                const copy = { ...o };
                delete copy.needle;
                set(copy);
              } else patch({ needle: "armed" });
            }}
          >
            {o.needle ? "Remove needle trap" : "Add needle trap"}
          </button>
        )}
        {!o.destroyed && (
          <>
            <button
              aria-pressed={!!o.locked}
              onClick={() => patch({ locked: !o.locked, active: false })}
            >
              {o.locked ? "Unlock" : "Lock"}
            </button>
            {o.kind === "Chest" && o.needle && (
              <fieldset>
                <legend>Needle trap · {o.needle}</legend>
                {o.needle === "armed" && (
                  <p>
                    Check the GM notes before handling the lock or opening the
                    chest. Resolve the trap separately from the lock.
                  </p>
                )}
                <button
                  onClick={() =>
                    patch({
                      needle: o.needle === "armed" ? "disarmed" : "armed",
                    })
                  }
                >
                  {o.needle === "armed" ? "Mark disarmed" : "Rearm needle"}
                </button>
              </fieldset>
            )}
            {linked ? (
              !draft &&
              (o.needle && target && target[3] !== "open" ? (
                <Needle
                  state={o.needle}
                  change={(needle) => patch({ needle })}
                  disabled={!available}
                  open={() => commit(false, true)}
                />
              ) : (
                <button
                  disabled={!available || !target}
                  onClick={() => commit(false, true)}
                >
                  {!target
                    ? "Linked door missing"
                    : target[3] === "open"
                      ? "Pull lever · close passage"
                      : "Pull lever · open passage"}
                </button>
              ))
            ) : (
              <button
                disabled={!available}
                aria-pressed={!!o.active}
                onClick={() => patch({ active: !o.active })}
              >
                {o.kind === "Chest" && o.needle === "armed" && !o.active
                  ? "Open with armed needle"
                  : useName}
              </button>
            )}
          </>
        )}
        {o.searchable && (
          <button
            disabled={!available}
            aria-pressed={!!o.searched}
            onClick={() => patch({ searched: !o.searched })}
          >
            {o.searched ? "Searched" : "Mark searched"}
          </button>
        )}
        {!!o.gear?.length && (
          <button
            disabled={!available}
            aria-pressed={!!o.looted}
            onClick={() => patch({ looted: !o.looted })}
          >
            {o.looted ? "Looted" : "Mark looted"}
          </button>
        )}
        {(o.destroyed || o.destructible) && (
          <button onClick={() => patch({ destroyed: !o.destroyed })}>
            {o.destroyed ? "Restore" : "Destroy"}
          </button>
        )}
      </div>
      <p>
        {o.destroyed
          ? "Destroyed · removed from player view"
          : o.hidden
            ? "Hidden · no public light or shadow. Movement blockers still apply."
            : "Shown only where players can see."}
      </p>
      <details onToggle={(e) => showPreview(e.currentTarget.open)}>
        <summary>
          Footprint · {occupied.length}{" "}
          {occupied.length === 1 ? "square" : "squares"}
          {o.fitArt && art ? " · follows artwork" : ""}
        </summary>
        <p>
          The centre square holds the light. Movement, vision and interaction
          use the full footprint.
        </p>
        <div className="delve-row">
          {(["Width", "Height"] as const).map((label) => (
            <label key={label}>
              {label}{" "}
              <select
                value={label === "Width" ? width : height}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  patch({
                    fitArt: false,
                    footprint: rectangle(
                      label === "Width" ? n : width,
                      label === "Height" ? n : height,
                    ),
                  });
                  warn("");
                }}
              >
                {Array.from({ length: Math.max(24, width, height) }, (_, j) => (
                  <option key={j} value={j + 1}>{(j + 1) * 5} ft · {j + 1} sq</option>
                ))}
              </select>
            </label>
          ))}
          {art && (
            <button
              onClick={() => {
                try {
                  patch({ fitArt: true, footprint: artFootprint(art) });
                  warn("");
                } catch (e) {
                  warn(String(e));
                }
              }}
            >
              Fit to artwork
            </button>
          )}
          <button onClick={() => patch({ fitArt: false, footprint: [] })}>
            Single square
          </button>
        </div>
        <p>
          {width} × {height} · {occupied.filter((c) => !p.floor[key(c)]).length}{" "}
          off the floor
        </p>
        {preview && (
          <div
            style={{ maxWidth: 470, margin: "8px auto" }}
            aria-label="GM footprint preview"
          >
            <Chart
              p={proposed}
              cam={{
                x: o.x + 0.5,
                y: o.y + 0.5,
                width: Math.max(8, width + 3, (height + 3) / 0.6),
              }}
              markings={{
                pending: occupied.map(key),
                vertices: [],
                hide: !!conflict,
              }}
            />
          </div>
        )}
        {conflict && <p role="alert">{conflict}</p>}
      </details>
      <div className="delve-row">
        {(
          [
            ["solid", "Blocks movement"],
            ["opaque", "Blocks vision"],
            ["searchable", "Searchable"],
            ["destructible", "Destructible"],
          ] as const
        ).map(([k, label]) => (
          <label key={k}>
            <input
              type="checkbox"
              checked={!!o[k]}
              onChange={() => patch({ [k]: !o[k] })}
            />
            {label}
          </label>
        ))}
        <label>
          Light radius (ft.){" "}
          <input
            style={{ width: 74 }}
            type="number"
            min={0}
            max={240}
            value={o.light ?? 0}
            onChange={(e) =>
              patch({ light: Math.min(240, Math.max(0, +e.target.value)) })
            }
          />
        </label>
      </div>
      <textarea
        aria-label="Object GM notes"
        placeholder="Private notes, triggers and checks"
        style={{
          width: "100%",
          background: "#0a1118",
          color: "#efe4cf",
          padding: 8,
        }}
        value={o.notes}
        onChange={(e) => patch({ notes: e.target.value })}
      />
      <h3>Private links</h3>
      <div className="delve-row">
        <select
          aria-label="Object Journal"
          value={o.journal ?? ""}
          onChange={(e) => patch({ journal: e.target.value })}
        >
          <option value="">Journal entry</option>
          {[...src.saved.values()].map((v) => (
            <option key={v.id} value={v.id}>
              {v.title}
            </option>
          ))}
        </select>
        {page && (
          <BoardButton
            label="Journal · GM screen"
            tile={{
              id: "journal:" + page.id,
              title: page.title,
              journal: true,
              text: page.notes,
            }}
          />
        )}
        <select
          aria-label="Object artwork"
          value={o.image ?? ""}
          onChange={(e) => patch({ image: e.target.value })}
        >
          <option value="">Artwork</option>
          {[...files.values()]
            .filter((f) => f.kind === "image")
            .map((f) => (
              <option key={f.id} value={f.id}>
                {f.title}
              </option>
            ))}
        </select>
        {picture && (
          <BoardButton
            label="Artwork · GM screen"
            tile={{
              id: "image:" + picture.id,
              title: picture.title,
              pictures: [picture.id],
            }}
          />
        )}
        <select
          aria-label="Add object loot"
          value=""
          onChange={(e) =>
            patch({ gear: [...(o.gear ?? []), e.target.value], looted: false })
          }
        >
          <option value="">Add Gear</option>
          {data.items.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </div>
      {o.gear?.map((id, i) => {
        const item = data.items.find((v) => v.id === id);
        return (
          <div className="delve-row" key={i}>
            {item ? (
              <BoardButton
                label={item.name + " · GM screen"}
                tile={{
                  id: "item:" + id,
                  title: item.name,
                  text: item.rules.join("\n"),
                  pictures: item.images,
                }}
              />
            ) : (
              "Missing Gear"
            )}
            <button
              onClick={() => patch({ gear: o.gear?.filter((_, j) => i !== j) })}
            >
              Unlink
            </button>
          </div>
        );
      })}
      {old && (
        <button ref={removeButton}
          onClick={() => {
            if (
              window.confirm(
                "Remove this object from the map? Linked files stay intact.",
              )
            )
              commit(true);
          }}
        >
          Remove object
        </button>
      )}
    </dialog>
  );
}
