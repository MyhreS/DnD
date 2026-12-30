import { effects, type Effect } from "./atmosphere";
import { Chart } from "./Chart";
import { frameCells } from "./framing";
import { useContext, useLayoutEffect, useRef, useState } from "react";
import { BoardButton } from "../board/Board";
import { Sources } from "../board/Find";
import { useShelf } from "../reference/model";
import { JournalReader } from "../journal/components/JournalReader";
import { profile } from "../bestiary/lib/profile";
import {
  type Room,
  roomTitle,
  stateLine,
  flags,
  sections,
  roomCells,
  saveRoom,
  rooms,
} from "./rooms";
import type { Plan } from "./model";
import type { Edit } from "./Track";

function toggle<T>(list: T[], v: T) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}
export function RoomPanel({
  room,
  p,
  map,
  edit,
  close,
  visit,
  draw,
  stage,
  frame,
  fog,
}: {
  room: Room;
  p: Plan;
  map: string;
  edit: Edit;
  close: () => void;
  visit: (r: Room) => void;
  draw: (r: Room) => void;
  stage: (id: string) => void;
  frame?: (cells: string[]) => void;
  fog?: (cells: string[], hide: boolean) => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [r, set] = useState(room),
    [editing, change] = useState(
      !p.roomBook?.some((old) => old.id === room.id) &&
        !room.name &&
        !room.links.length &&
        !Object.values(room.notes).some(Boolean),
    );
  const [error, report] = useState(""),
    [query, search] = useState("");
  const src = useContext(Sources)!,
    { data } = useShelf();
  useLayoutEffect(() => {
    modal.current?.showModal();
  }, []);
  const all = rooms(p).filter((x) => x.id !== r.id);
  const formation = p.formations?.find((f) => f.id === r.encounter);
  const cells = roomCells(p, r);
  const [preview, show] = useState(false);
  const text = [
    stateLine(r),
    ...sections.flatMap((k) => (r.notes[k] ? [k + "\n" + r.notes[k]] : [])),
  ].join("\n\n");
  function patch(delta: Partial<Room>) {
    set({ ...r, ...delta });
  }
  function save(next = r) {
    try {
      edit({ roomBook: saveRoom(p, next) });
      set(next);
      report("");
      change(false);
      return true;
    } catch (e) {
      report((e as Error).message);
      return false;
    }
  }
  function leave() {
    if (
      !editing ||
      JSON.stringify(r) ===
        JSON.stringify(p.roomBook?.find((x) => x.id === r.id) ?? room) ||
      window.confirm("Discard unsaved room edits?")
    )
      close();
  }
  const choices = [
    ...Array.from(src.saved.values(), (v) => ({
      id: "journal:" + v.id,
      title: v.title,
      type: "Journal",
    })),
    ...src.enemies
      .filter((v) => !v.archived)
      .map((v) => ({ id: "enemy:" + v.id, title: v.name, type: "Bestiary" })),
    ...data.items.map((v) => ({
      id: "item:" + v.id,
      title: v.name,
      type: "Gear",
    })),
  ];
  return (
    <dialog
      className="delve-reference room-panel"
      ref={modal}
      aria-label="Room reference"
      onCancel={(e) => {
        e.preventDefault();
        leave();
      }}
    >
      <header>
        <strong>{roomTitle(r)}</strong>
        {editing ? (
          <button onClick={() => save()}>Save room</button>
        ) : (
          <button onClick={() => change(true)}>Edit room</button>
        )}
        <button onClick={leave}>Close</button>
      </header>
      {error && <p role="alert">{error}</p>}
      {editing && (
        <div className="delve-row">
          <input
            aria-label="Room number"
            style={{ width: 95 }}
            value={r.number}
            onChange={(e) => patch({ number: e.target.value })}
          />
          <input
            placeholder="Room name"
            aria-label="Room name"
            value={r.name}
            onChange={(e) => patch({ name: e.target.value })}
          />
        </div>
      )}
      <div className="delve-row">
        {flags.map((f) => (
          <button
            key={f}
            aria-pressed={r.flags.includes(f)}
            onClick={() => {
              const delta = { flags: toggle(r.flags, f) };
              if (editing) patch(delta);
              else save({ ...r, ...delta });
            }}
          >
            {f === "Explored" && !r.flags.includes(f) ? "Unexplored" : f}
          </button>
        ))}
      </div>
      <small>Room status does not change player visibility.</small>
      {editing ? (
        <div className="delve-row">
          <label>
            Atmosphere{" "}
            <select
              value={r.effect ?? ""}
              onChange={(e) => {
                patch({
                  effect: (e.target.value || undefined) as Effect | undefined,
                });
                show(true);
              }}
            >
              <option value="">None</option>
              {effects.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          {r.effect && (
            <label>
              Intensity{" "}
              <select
                value={r.strength ?? 2}
                onChange={(e) => patch({ strength: Number(e.target.value) })}
              >
                <option value="1">Subtle</option>
                <option value="2">Normal</option>
                <option value="3">Strong</option>
              </select>
            </label>
          )}
          {r.effect && (
            <small>
              {cells.length
                ? "Private preview. Save room to apply to visible squares."
                : "Draw a boundary to place this effect."}
            </small>
          )}
        </div>
      ) : (
        r.effect && <p>Atmosphere · {r.effect}</p>
      )}
      {cells.length > 0 && (
        <div>
          {frame &&
            (!editing || JSON.stringify(r) === JSON.stringify(room)) && (
              <button
                onClick={() => frame(cells)}
                title="Hold the player camera and fit the room on the GM map"
              >
                Fit room · GM only
              </button>
            )}{" "}
          <button aria-expanded={preview} onClick={() => show(!preview)}>
            {preview ? "Close boundary preview" : "Preview boundary"} ·{" "}
            {cells.length} {cells.length === 1 ? "square" : "squares"}
          </button>
          {preview && (
            <>
              <Chart
                p={
                  editing
                    ? {
                        ...p,
                        roomBook: [r],
                        atmosphere:
                          p.atmosphere === "Off" ? "Still" : p.atmosphere,
                      }
                    : p
                }
                cam={frameCells(cells)}
                markings={{ pending: cells, vertices: [], hide: false }}
              />
              {!editing && fog && (
                <div className="delve-row">
                  <button onClick={() => fog(cells, false)}>
                    Reveal highlighted area
                  </button>
                  <button onClick={() => fog(cells, true)}>
                    Hide highlighted area
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
      {editing &&
        r.id.startsWith("custom:") &&
        p.roomBook?.some((v) => v.id === r.id) && (
          <button
            onClick={() => {
              if (
                window.confirm(
                  "Remove this marker and its private room notes? Linked material and exploration stay intact.",
                )
              ) {
                edit({
                  roomBook: p.roomBook
                    ?.filter((v) => v.id !== r.id)
                    .map((v) => ({
                      ...v,
                      connections: v.connections.filter((k) => k !== r.id),
                    })),
                });
                close();
              }
            }}
          >
            Remove marker
          </button>
        )}
      <div className="delve-row">
        {editing ? (
          <>
            <button
              onClick={() => {
                if (save()) draw(r);
              }}
            >
              Draw boundary
            </button>
            <button
              onClick={() =>
                patch({
                  bounds: undefined,
                  zone: p.floor[Math.floor(r.x) + "," + Math.floor(r.y)],
                })
              }
            >
              Use detected area
            </button>
          </>
        ) : (
          <BoardButton
            label="Room · GM screen"
            tile={{ id: "room:" + map + ":" + r.id, title: roomTitle(r), text }}
          />
        )}
        {editing ? (
          <select
            aria-label="Encounter formation"
            value={r.encounter ?? ""}
            onChange={(e) => patch({ encounter: e.target.value })}
          >
            <option value="">No encounter</option>
            {p.formations?.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        ) : formation ? (
          <button onClick={() => stage(formation.id)}>
            Place concealed · {formation.name}
          </button>
        ) : r.encounter ? (
          <small>Encounter unavailable</small>
        ) : null}
      </div>
      {editing && (
        <>
          <h3>Link existing material</h3>
          <input
            type="search"
            aria-label="Search room material"
            placeholder="Journal, Bestiary or Gear"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {query.trim() && (
            <div className="delve-row">
              {choices
                .filter(
                  (v) =>
                    !r.links.includes(v.id) &&
                    (v.title + " " + v.type)
                      .toLowerCase()
                      .includes(query.trim().toLowerCase()),
                )
                .slice(0, 15)
                .map((v) => (
                  <button
                    key={v.id}
                    onClick={() => {
                      patch({ links: [...r.links, v.id] });
                      search("");
                    }}
                  >
                    + {v.title} · {v.type}
                  </button>
                ))}
            </div>
          )}
        </>
      )}
      {r.links.map((k) => {
        const id = k.slice(k.indexOf(":") + 1),
          page = k.startsWith("journal:") && src.saved.get(id),
          enemy =
            k.startsWith("enemy:") && src.enemies.find((x) => x.id === id),
          item = k.startsWith("item:") && data.items.find((x) => x.id === id);
        const tile = page
          ? {
              id: k,
              title: page.title,
              journal: true,
              text: [page.notes, page.handout].filter(Boolean).join("\n\n"),
            }
          : enemy
            ? {
                id: k,
                title: enemy.name,
                sheet: profile(src.tactics.get(id), enemy.note),
                pictures: data.links[id]?.images,
              }
            : item
              ? {
                  id: k,
                  title: item.name,
                  text: item.rules.join("\n"),
                  pictures: item.images,
                }
              : null;
        return (
          <div key={k}>
            <div className="delve-row">
              {tile ? (
                <BoardButton label={tile.title + " · GM screen"} tile={tile} />
              ) : (
                <small>Missing {k.split(":")[0]} link</small>
              )}
              {editing && (
                <button onClick={() => patch({ links: toggle(r.links, k) })}>
                  Unlink
                </button>
              )}
            </div>
            {page && (
              <details>
                <summary>{page.title}</summary>
                <JournalReader notes={page.notes} />
              </details>
            )}
          </div>
        );
      })}
      {sections.map((k) =>
        editing ? (
          <label key={k}>
            {k}
            <textarea
              rows={2}
              value={r.notes[k] ?? ""}
              onChange={(e) =>
                patch({ notes: { ...r.notes, [k]: e.target.value } })
              }
            />
          </label>
        ) : r.notes[k] ? (
          <section key={k}>
            <h3>{k}</h3>
            <p style={{ whiteSpace: "pre-wrap" }}>{r.notes[k]}</p>
          </section>
        ) : null,
      )}
      {(editing || r.connections.length > 0) && (
        <>
          <h3>Connected rooms</h3>
          <div className="delve-row">
            {all
              .filter((x) => editing || r.connections.includes(x.id))
              .map((x) => (
                <button
                  key={x.id}
                  aria-pressed={r.connections.includes(x.id)}
                  onClick={() =>
                    editing
                      ? patch({ connections: toggle(r.connections, x.id) })
                      : visit(x)
                  }
                >
                  {roomTitle(x)}
                </button>
              ))}
          </div>
        </>
      )}
    </dialog>
  );
}
