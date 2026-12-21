import { useState } from "react";
import { useShopRequests } from "@/features/game/hooks/useShopRequests";
import { GameSessionHeader } from "@/features/game/components/GameSessionHeader";
import { SessionLootFeed } from "@/features/game/components/GameSessionPanels";
import { SessionShopSection } from "@/features/game/components/SessionShopSection";
import { SessionDialog } from "@/features/game/components/SessionDialog";
import type { Game } from "@/types";

export interface SessionActions {
  busy: boolean;
  onStart: () => void;
  onResume?: () => void;
  onDiscard: () => void;
  onEnd: () => void;
  onItem: () => void;
  onEnemies: () => void;
}

export function SessionHeading({ game, actions, back, preview }: {
  game: Game; actions: SessionActions; back: () => void; preview: boolean;
}) {
  const [shop, setShop] = useState(false);
  const live = game.status === "active";
  const lobby = game.status === "lobby";
  const requests = useShopRequests(game.id, live && !preview);
  const waiting = requests.filter(request => request.status === "pending").length;
  const shopLabel = waiting ? "Shop · " + waiting + (waiting === 1 ? " request" : " requests")
    : game.shop?.open ? "Shop open · Manage" : "Shop & loot";

  return (
    <div className="prep-heading">
      <div className="prep-route">
        <button className="game-text-button" type="button" onClick={back}>‹ Sessions</button>
        <div className="prep-route-actions">
          {lobby && <button className="game-text-button" type="button" disabled={actions.busy}
            onClick={actions.onDiscard}>Discard session</button>}
          {lobby && <button type="button" className="prep-session-button is-start" disabled={actions.busy}
            onClick={actions.onStart}>Start session</button>}
          {live && <button className="game-text-button" type="button" onClick={() => setShop(true)}
            aria-live="polite" aria-label={shopLabel}>
            {shopLabel}
          </button>}
          {live && <button type="button" className="prep-session-button is-end" disabled={actions.busy}
            onClick={actions.onEnd}>End session</button>}
        </div>
      </div>
      {live ? (
        <GameSessionHeader game={game} isDm disabled={actions.busy} canCreateItem={game.campaignId === null}
          onCreateItem={actions.onItem} onManageEnemies={actions.onEnemies} />
      ) : (
        <header className="prep-title">
          <div>
            <p className="eyebrow">{lobby ? "Preparing" : "Session history"}</p>
            <h1>{game.title}</h1>
            {lobby ? <p>{game.participantRoster.length} at the table</p>
              : <p>{(game.attendeeRoster ?? game.participantRoster).length} attended · {new Date(game.endedAt || game.createdAt).toLocaleDateString()}</p>}
          </div>
          {lobby ? null
            : actions.onResume ? <button type="button" className="btn btn-primary" disabled={actions.busy}
                onClick={actions.onResume}>Resume session</button>
            : <p>Finish the current session to resume this one.</p>}
        </header>
      )}
      {live && shop && (
        <SessionDialog titleId="prep-shop" className="prep-dialog" busy={false} onClose={() => setShop(false)}>
          <section className="prep-modal">
            <header>
              <h2 id="prep-shop">Shop & loot</h2>
              <button className="game-text-button" type="button" onClick={() => setShop(false)}>Close</button>
            </header>
            <div className="prep-fields">
              <SessionShopSection game={game} disabled={actions.busy} requests={requests} />
              {!preview && game.campaignId === null && <SessionLootFeed game={game} isDm />}
            </div>
          </section>
        </SessionDialog>
      )}
    </div>
  );
}
