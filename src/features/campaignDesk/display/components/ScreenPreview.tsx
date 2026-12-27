import { hunterArt } from "@/world/hunterArt";
import type { PublicBattle } from "../../types";
import { arrangeHunters } from "../lib/hall";
import type { Player } from "../lib/player";
import type { Presentation } from "../lib/session";

interface Props {
  scene: Presentation["scene"];
  screen: ReturnType<Player["snapshot"]>;
  text: string;
  looks: string[];
  battle: PublicBattle | null;
}

/** The hall in miniature: the party standing where the session screen puts them. */
export function Hall({ looks }: { looks: string[] }) {
  return <div className="desk-session-screen-hall">
    {arrangeHunters(looks, 16 / 9).map(({ x, feet, height }, i) =>
      <i key={i} style={{
        top: feet * 100 + "%", left: x * 100 + "%", height: height * 100 + "%",
        backgroundImage: "url(" + hunterArt(looks[i]) + ")",
      }} />)}
  </div>;
}

function Initiative({ battle }: { battle: PublicBattle }) {
  const start = Math.max(0, Math.min(battle.activeIndex - 1, battle.rows.length - 4));
  return (
    <div className="desk-session-screen-battle">
      <small>Round {battle.round}</small>
      <ol start={start + 1}>
        {battle.rows.slice(start, start + 4).map((row, i) => (
          <li key={start + i} data-current={start + i === battle.activeIndex || undefined}>
            <b>{row.initiative}</b><span>{row.name}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** A miniature of what the table sees, drawn from the same presentation state. */
export function ScreenPreview({ scene, screen, text, looks, battle }: Props) {
  const { artwork, loading, kind, playing } = screen;
  if (artwork) {
    return <>
      <img className="desk-session-screen-art" src={artwork} alt="" draggable={false} />
      {kind === "video" && !playing && <span className="desk-session-screen-badge">{loading ? "Loading" : "Paused"}</span>}
    </>;
  }
  if (loading) return <span className="desk-session-screen-badge">Loading</span>;
  if (scene === "delve") return <span className="desk-session-screen-badge">Dungeon map</span>;
  if (scene === "shop") return <span className="desk-session-screen-badge">Shop</span>;
  if (scene === "handout") return <p className="desk-session-screen-handout" dir="auto">{text}</p>;
  if (scene === "battle") return battle?.rows.length ? <Initiative battle={battle} /> : null;
  if (scene === "ready") return <Hall looks={looks} />;
  return null;
}
