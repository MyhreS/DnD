import { RoomTile, TablesTile, CombatTile } from "./DeskTiles";
import { DungeonViews } from "./dungeonContext";
import { useContext, useState } from "react";
import { Chart, type Camera } from "./Chart";
import { MarchContext, Track } from "./Track";
import { BoardContext } from "../board/context";

const views = {
  "delve-room": "Room details",
  "delve-tables": "Encounter tables",
  "delve-combat": "Combat tracker",
  "delve-overview": "Dungeon overview",
  "delve-detail": "Encounter map",
  "delve-preview": "Player map preview",
  "delve-stretches": "Stretch tracker",
};

export function ViewMenu() {
  const board = useContext(BoardContext);
  const available = useAvailable();
  if (!board || !available) return null;
  return (
    <select
      aria-label="Add dungeon view to GM screen"
      value=""
      onChange={(e) => {
        const id = e.target.value;
        if (Object.hasOwn(views, id))
          board.open({ id, title: views[id as keyof typeof views] });
      }}
    >
      <option value="" disabled>
        Dungeon · GM screen…
      </option>
      {Object.entries(views).map(([id, title]) => (
        <option key={id} value={id}>
          {title}
        </option>
      ))}
    </select>
  );
}
function useAvailable() {
  return !!useContext(DungeonViews);
}

export function DungeonTile({ id }: { id: string }) {
  const current = useContext(DungeonViews);
  const ctx = useContext(MarchContext);
  if (!current || !ctx) return <p>Select a dungeon in Delves.</p>;
  if (id === "delve-room") return <RoomTile />;
  if (id === "delve-tables") return <TablesTile />;
  if (id === "delve-combat") return <CombatTile />;
  if (id === "delve-stretches")
    return (
      <div className="delve-ui">
        <Track {...ctx} />
      </div>
    );
  if (id === "delve-preview")
    return <div style={{ pointerEvents: "none" }}>{current.preview}</div>;
  return (
    <PrivateMap
      key={current.id}
      initial={id === "delve-overview" ? current.overview : current.cam}
    />
  );
}

function PrivateMap({ initial }: { initial: Camera }) {
  const [camera, move] = useState(initial);
  const current = useContext(DungeonViews);
  const ctx = useContext(MarchContext);
  if (!current || !ctx) return null;
  return (
    <>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", padding: 4 }}>
        <button onClick={() => move(current.overview)}>Fit</button>
        <button onClick={() => move(current.cam)}>Match GM desk</button>
        <button
          aria-label="Zoom in"
          onClick={() =>
            move({ ...camera, width: Math.max(3, camera.width / 1.4) })
          }
        >
          +
        </button>
        <button
          aria-label="Zoom out"
          onClick={() =>
            move({ ...camera, width: Math.min(600, camera.width * 1.4) })
          }
        >
          −
        </button>
      </div>
      <Chart p={ctx.p} cam={camera} move={move} pick={() => {}} panOnly />
    </>
  );
}
