import { useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { SelectedHunterSheet } from "@/features/hunter/components/LiveHunterSheet";
import { usePlayerStore } from "@/features/hunter/store/playerStore";
import type { CampaignPlay } from "../hooks/useCampaignPlay";
import type { Game } from "@/types";
import { editCampaignCode } from "../lib/campaignCode";
import { previousSessions } from "../lib/previousSessions";
import { CampaignEntryNotice } from "./CampaignEntryNotice";
import { JoinFound } from "./JoinFound";
import { LeaveCampaign } from "./LeaveCampaign";
import { PreviousSessions } from "./PreviousSessions";
import { SessionStage } from "./SessionStage";
import "./hunter-campaigns.css";
import "./campaign-hunter.css";
import "./leave-campaign.css";

export function HunterCampaigns({ play, hasSessions }: { play: CampaignPlay; hasSessions: boolean }) {
  const [code, setCode] = useState("");
  const input = useRef<HTMLInputElement>(null);
  function change(event: ChangeEvent<HTMLInputElement>) {
    const field = event.currentTarget;
    const edit = editCampaignCode(code, field.value, field.selectionStart ?? field.value.length);
    setCode(edit.code);
    play.clearError();
    queueMicrotask(() => input.current?.setSelectionRange(edit.cursor, edit.cursor));
  }
  const found = play.found;
  // The campaign being joined is shown in the form's place; adding it to the
  // list too would make everything below jump just before the page turns.
  const list = play.rows;
  return <>
    <div className="hunter-join-slot">
    {found && <JoinFound found={found} />}
    <form className="hunter-join" inert={!!found} aria-hidden={!!found || undefined} onSubmit={event => { event.preventDefault(); void play.join(code); }}>
      <label htmlFor="join-campaign">Campaign code</label>
      <div>
        <input ref={input} className="input" id="join-campaign" value={code} placeholder="3DE-393" autoCorrect="off"
          spellCheck={false} autoComplete="off" autoCapitalize="characters" inputMode="text" enterKeyHint="go"
          aria-invalid={!!play.error} onChange={change} disabled={play.joining} />
        <button className="btn btn-primary" type="submit" disabled={!play.card || code.length !== 7 || play.joining}>
          {play.joining ? "Joining…" : "Join campaign"}
        </button>
      </div>
      {play.error && <p role="alert">{play.error}</p>}
    </form>
    </div>
    {play.failure && <ConnectionError play={play} />}
    {play.removed && <p role="status" className="hunter-removed">{play.removed}</p>}
    <nav aria-label="Joined campaigns" className="hunter-tables desktop-list">
      {!list ? <p role="status">Loading campaigns…</p> : list.length === 0
        ? !hasSessions && <p>Ask your DM for the code. After you join, your campaign will stay here.</p>
        : list.map(({ tableId, name, hunterName, table }) => (
          <button type="button" className="hunter-table" onClick={() => play.choose(tableId)} key={tableId}>
            <span>
              <small className={table?.status === "active" ? "is-live" : ""}>
                {table?.status === "active" ? "Live session" : table ? "Waiting for the DM" : "Connecting…"}
              </small>
              <strong>{name}</strong>
              <span>{hunterName || "No Hunter"}{table?.status === "active" && " · " + table.title}</span>
            </span>
            <span aria-hidden="true">›</span>
          </button>
        ))}
    </nav>
  </>;
}

function ConnectionError({ play }: { play: CampaignPlay }) {
  return <div role="alert" className="table-error">
    <p>{play.failure || play.issue?.error}</p>
    <button className="btn btn-ghost" type="button" onClick={play.retry}>Try again</button>
  </div>;
}

export function HunterWaiting({ play, games, preview, session = null, battle = null, alert = "", loot = null, onReturnToBattle }: {
  play: CampaignPlay; games: Game[]; preview: boolean;
  /** The live session at this campaign's table, if one is running. */
  session?: Game | null;
  /** The live battle view, shown in the sheet's place. */
  battle?: ReactNode;
  alert?: string;
  /** Items the DM put on the table (and a new threat), to take from the sheet. */
  loot?: ReactNode;
  onReturnToBattle?: () => void;
}) {
  const { campaign } = play;
  const cards = usePlayerStore(state => state.characters);
  const loaded = usePlayerStore(state => state.status === "loaded");
  const bound = cards.find(item => item.id === campaign?.characterId && item.ownerUid === campaign?.uid);
  // Never show the bound Hunter while the chosen one is replacing it.
  const card = play.rebinding ? undefined : bound;
  const missing = !!campaign && loaded && !bound && !play.rebinding;
  const pending = !campaign?.table || campaign.table.status === "active";
  const status = play.list && !campaign && !play.joining ? "This campaign is unavailable."
    : play.rebinding ? `Bringing ${play.card?.name} to the table…`
      : session ? `Live session · ${session.title}`
        : pending ? "Joining the table…" : "The session hasn’t started yet.";
  // The header holds the title and navigation; anything to act on sits in the content.
  const heading = <header className="hunter-waiting-heading">
    {campaign && <h1>{campaign.name}</h1>}
    <PreviousSessions sessions={previousSessions(games, campaign, preview)} />
  </header>;
  const actions = campaign && <>
    <LeaveCampaign play={play} hunter={bound?.name ?? campaign.hunterName} />
    {onReturnToBattle && <button type="button" className="hunter-battle-return" onClick={onReturnToBattle}>Return to battle</button>}
  </>;
  return (
    <div className={battle ? "hunter-session-battle" : "game-page hunter-waiting"}>
      {/* The session panel (notes, shop and the optional screen) only joins a live session. */}
      <SessionStage game={session} hunter={card} live={!preview} heading={battle ? undefined : heading} actions={actions}>
        {battle ?? <>
          <div className="campaign-entry" aria-live="polite">
            {alert ? <p role="alert" className="campaign-entry-notice" data-tone="alert">{alert}</p>
              : <CampaignEntryNotice play={play} missing={missing} bound={bound?.name} status={status} />}
            {loot && <div className="campaign-entry-loot">{loot}</div>}
          </div>
          {card && <SelectedHunterSheet characterId={card.id} />}
        </>}
      </SessionStage>
    </div>
  );
}
