import { useContext, useMemo, useState } from "react";
import { Sources } from "../board/Find";
import { indexEnemies } from "../bestiary/lib/enemies";
import type { Plan } from "./model";
export const tokenMime = "application/x-delve-token";
export function TokenLibrary({
  p,
  put,npc,
  star,
}: {
  p: Plan;npc:boolean;
  put: (id: string) => void;
  star: (ids: string[]) => void;
}) {
  const { enemies, tactics } = useContext(Sources)!;
  const index = useMemo(
    () =>
      indexEnemies(
        enemies.filter((e) => !e.archived),
        tactics,
      ),
    [enemies, tactics],
  );
  const [query, search] = useState(""),
    [category, filter] = useState("All");
  const stars = p.stars ?? [];
  const hits = index(query).filter((e) => {
    const group = tactics.get(e.id)?.match(/^Group · (.+)$/m)?.[1] ?? "";
    if(/^NPC/i.test(group)!==npc)return false;
    switch (category) {
      case "All":
        return true;
      case "Favourites":
        return stars.includes(e.id);
      case "Recent":
        return p.recent?.includes(e.id);
      case "Summons":
        return /summon/i.test(group);
      case "NPCs":
        return /^NPC/i.test(group);
      default:
        return group.startsWith(category);
    }
  });
  if (category === "Recent")
    hits.sort((a, b) => p.recent!.indexOf(a.id) - p.recent!.indexOf(b.id));
  return (
    <div className="delve-library">

      <div className="delve-row">
        <input
          type="search"
          placeholder="Search Bestiary"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Token category"
          value={category}
          onChange={(e) => filter(e.target.value)}
        >
          {(npc?["All","Recent","Favourites"]:[
            "All",
            "General",
            "Old Ones",
            "Summons",
            "Recent",
            "Favourites",
          ]).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <small>
          {hits.length} · Drag to place or click to add near centre. Starts
          concealed.
        </small>
      </div>
      <div className="delve-roster">
        {hits.map((e) => {
          const fav = stars.includes(e.id);
          return (
            <div key={e.id}>
              <button
                draggable
                onDragStart={(ev) => {
                  ev.dataTransfer.setData(tokenMime, e.id);
                  ev.dataTransfer.effectAllowed = "copy";
                }}
                onClick={() => put(e.id)}
              >
                {e.name}
              </button>
              <button
                aria-label={"Favourite " + e.name}
                aria-pressed={fav}
                onClick={() =>
                  star(
                    fav ? stars.filter((id) => id !== e.id) : [...stars, e.id],
                  )
                }
              >
                {fav ? "★" : "☆"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
