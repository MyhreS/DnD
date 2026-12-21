import { useRef, type ReactNode } from "react";
import type { PublicBattle } from "@/features/campaignDesk/types";
import type { Game, HunterCard } from "@/types";
import { useCompactEquipment } from "@/features/hunter/hooks/useCompactEquipment";
import { useSessionScreenFeed } from "../hooks/useSessionScreenFeed";
import { useSessionScreenNudge } from "../hooks/useSessionScreenNudge";
import { useSessionPanel } from "../hooks/useSessionPanel";
import { useShopFocus } from "../hooks/useShopFocus";
import { SessionPanel } from "./SessionPanel";
import { SessionRail } from "./SessionRail";
import "./session-stage.css";

/** The player's view and the session panel beside it: the optional session
 * screen, the shop and notes (disabled until a session starts), the Players
 * Card and the Rules. On desktop the panel docks
 * on the right with its rail; on phones the rail sits in the top bar and the
 * panel slides up as a sheet. */
export function SessionStage({ game, hunter, live: online = true, heading, actions, battle = null, children }: {
  /** The live session, or null when there is none. */
  game: Game | null;
  /** The player's Hunter at this table: their notes and purse. */
  hunter?: HunterCard;
  /** False in preview: nothing is sent to the server. */
  live?: boolean;
  heading?: ReactNode;
  /** Quiet extras in the bar's corner, e.g. Leave campaign. */
  actions?: ReactNode;
  /** The public battle, for the session screen tile. */
  battle?: PublicBattle | null;
  children: ReactNode;
}) {
  const session = game?.status === "active" ? game : null;
  const body = useRef<HTMLDivElement>(null);
  const panel = useSessionPanel(body, !!session);
  const compact = useCompactEquipment();
  useShopFocus(panel, compact);
  const gameId = session && online ? session.id : null;
  const table = useSessionScreenFeed(gameId);
  const fresh = useSessionScreenNudge(gameId, table.feed, table.ready, panel.screen);
  const playing = !!table.feed.screen || (table.feed.music?.kind === "audio" && table.feed.music.playing);
  return (
    <div className="session-stage" data-live={session ? "" : undefined} data-collapsed={panel.collapsed ? "" : undefined}>
      <div className="session-stage-bar">
        {heading}
        <div className="session-stage-actions">{actions}</div>
      </div>
      <div className="session-stage-main">{children}</div>
      <SessionRail panel={panel} compact={compact} live={!!session} fresh={fresh} playing={playing} shopOpen={!!session?.shop?.open}
        fighting={!!session && !!battle} up={!!session && !!hunter && battle?.rows[battle.activeIndex]?.characterId === hunter.id} />
      <SessionPanel panel={panel} body={body} compact={compact} game={session} dm={game?.dmName} hunter={hunter} gameId={gameId} table={table}
        live={online} fresh={fresh} battle={battle} />
    </div>
  );
}
