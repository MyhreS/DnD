import { useContext, useLayoutEffect, useRef } from "react";
import { useSessionCombatants } from "@/features/play/store/combatStore";
import {
  combatVitals,
  encounterCombatants,
} from "@/features/game/lib/combatPresentation";
import { conditionName } from "@/data/conditions";
import { initiativeOrder } from "../battles/lib/battle";
import { Sources, useMaterials } from "../board/Find";
import { BoardContext } from "../board/context";
import { DungeonViews } from "./dungeonContext";
import { MarchContext } from "./Track";
import { rooms, roomTitle, sections } from "./rooms";
import { tables, drawGroup } from "./encounterTables";

function Queue({ id }: { id: string }) {
  const board = useContext(DungeonViews)!;
  const group = useContext(MarchContext)!.p.formations?.find(
    (g) => g.id === id,
  );
  if (!group) return <small>Formation unavailable</small>;
  const selected = board.queued === id;
  return (
    <div>
      <button onClick={() => board.queue(selected ? "" : id)}>
        {selected ? "Cancel request" : "Send to Delves · " + group.name}
      </button>
      {selected && (
        <p>In Delves, choose Prepare concealed and then a square.</p>
      )}
    </div>
  );
}

export function RoomTile() {
  const { p } = useContext(MarchContext)!;
  const { roomId, selectRoom } = useContext(DungeonViews)!;
  const board = useContext(BoardContext);
  const catalogue = [...rooms(p), ...(p.references ?? [])].sort((a, b) =>
    a.number.localeCompare(b.number, undefined, { numeric: true }),
  );
  const room = catalogue.find((r) => r.id === roomId);
  const hits = useMaterials(!!room?.links.length);
  return (
    <section className="delve-ui reference-tile">
      <select
        aria-label="GM room"
        value={room?.id ?? ""}
        onChange={(e) => selectRoom(e.target.value)}
      >
        <option value="">Select a room…</option>
        {catalogue.map((r) => (
          <option key={r.id} value={r.id}>
            {roomTitle(r)}
            {r.id.startsWith("unplaced:") ? " · Unplaced" : ""}
          </option>
        ))}
      </select>
      {room ? (
        <>
          <h3>{roomTitle(room)}</h3>
          {room.id.startsWith("unplaced:") && (
            <p>Reference only · no confirmed map position.</p>
          )}
          {!!room.flags.length && <p>{room.flags.join(" · ")}</p>}
          {room.encounter && <Queue id={room.encounter} />}
          {sections.map(
            (k) =>
              room.notes[k] && (
                <div key={k}>
                  <strong>{k}</strong>
                  <p style={{ whiteSpace: "pre-wrap" }}>{room.notes[k]}</p>
                </div>
              ),
          )}
          {room.links.map((k) => {
            const hit = hits.find((h) => h.tile.id === k);
            return hit ? (
              <button key={k} onClick={() => board?.open(hit.tile)}>
                {hit.tile.title}
              </button>
            ) : (
              <small key={k}>Linked material unavailable</small>
            );
          })}
          {catalogue
            .filter((r) => room.connections.includes(r.id))
            .map((r) => (
              <button key={r.id} onClick={() => selectRoom(r.id)}>
                → {roomTitle(r)}
              </button>
            ))}
          {!room.links.length &&
            !room.encounter &&
            !Object.values(room.notes).some(Boolean) && (
              <p>No saved notes for this room.</p>
            )}
        </>
      ) : (
        <p>Choose here or inspect a room on the GM desk.</p>
      )}
    </section>
  );
}

export function TablesTile() {
  const { p, edit } = useContext(MarchContext)!;
  const groups = p.formations ?? [];
  return (
    <section className="delve-ui reference-tile">
      <small>
        Each entry has an equal chance. Repeat a group to increase its odds.
      </small>
      {!groups.length && (
        <p>Select enemies in Delves and save a formation first.</p>
      )}
      {tables.map((k) => {
        const entries = p.tables?.[k] ?? [];
        const target = k === "random" ? p.chance : p.odds;
        const last = p.draws?.[k];
        const change = (ids: string[]) =>
          edit({ tables: { ...p.tables, [k]: ids } });
        return (
          <div key={k}>
            <h3>
              {k === "random" ? "Random encounters" : "Wandering monsters"}
            </h3>
            <p>
              {p[k]
                ? "Every " +
                  p[k] +
                  " stretch" +
                  (p[k] === 1 ? "" : "es") +
                  " · d6 ≥ " +
                  target
                : "Automatic checks off"}
            </p>
            {entries.map((id, i) => (
              <div key={i} className="delve-row">
                {i + 1}.{" "}
                {groups.find((g) => g.id === id)?.name ?? "Missing formation"}{" "}
                <button
                  aria-label={"Remove " + k + " entry " + (i + 1)}
                  onClick={() => change(entries.filter((_, n) => n !== i))}
                >
                  ×
                </button>
              </div>
            ))}
            <select
              aria-label={"Add " + k + " formation"}
              value=""
              disabled={!groups.length || entries.length >= 100}
              onChange={(e) => change([...entries, e.target.value])}
            >
              <option value="" disabled>
                Add formation…
              </option>
              {groups.map((g) => (
                <option value={g.id} key={g.id}>
                  {g.name} · {g.members.length}
                </option>
              ))}
            </select>
            <button
              disabled={!entries.some((id) => groups.some((g) => g.id === id))}
              onClick={() => {
                const draw = drawGroup(p, k);
                if (draw) edit({ draws: { ...p.draws, [k]: draw } });
              }}
            >
              Roll {k === "random" ? "random" : "wandering"} table
            </button>
            {last && (
              <div role="status">
                <p>
                  Stretch {last.stretch} · {last.slot}/{last.total} ·{" "}
                  {last.name}
                </p>
                <Queue id={last.id} />
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}

export function CombatTile() {
  const { game } = useContext(DungeonViews)!;
  const combat = game?.combat;
  const rows = useSessionCombatants(combat?.active ? (game?.id ?? null) : null);
  const cards = useContext(Sources)?.party?.map((v) => v.hunter) ?? [];
  const active = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    active.current?.scrollIntoView({ block: "nearest" });
  }, [combat?.turnId, rows?.length]);
  if (!combat?.active) return <p>No active battle in the selected session.</p>;
  if (!rows) return <p>Loading combatants…</p>;
  const order = initiativeOrder(encounterCombatants(rows, combat), combat);
  return (
    <section className="delve-ui reference-tile">
      <strong>Round {combat.round} · Initiative</strong>
      <ol>
        {order.map((r) => {
          const v = combatVitals(r, cards),
            current = r.id === combat.turnId;
          return (
            <li
              key={r.id}
              aria-current={current ? "step" : undefined}
              ref={current ? active : null}
            >
              <strong>
                {current ? "▶ " : ""}
                {r.name} · {r.initiative}
              </strong>
              <div>
                {r.defeated
                  ? "Defeated"
                  : v.maxHp == null
                    ? "Damage taken " + (v.damageTaken ?? "—")
                    : "HP " + (v.currentHp ?? "—") + " / " + v.maxHp}
                {v.tempHp > 0 ? " + " + v.tempHp + " temporary" : ""} · AC{" "}
                {v.ac ?? "—"}
              </div>
              {r.conditions.map(conditionName).join(" · ")}
            </li>
          );
        })}
      </ol>
      <small>Manage turns and damage in Battles.</small>
    </section>
  );
}
