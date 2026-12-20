import { useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { SelectedHunterSheet } from "@/features/hunter/components/LiveHunterSheet";
import { usePlayerStore } from "@/features/hunter/store/playerStore";
import type { CampaignPlay } from "../hooks/useCampaignPlay";
import type { Game } from "@/types";
import { editCampaignCode } from "../lib/campaignCode";
import { previousSessions } from "../lib/previousSessions";
import { JoinFound } from "./JoinFound";
import { LeaveCampaign } from "./LeaveCampaign";
import { PreviousSessions } from "./PreviousSessions";
import { ScreenStage } from "./ScreenStage";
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

/** One short line under the campaign name: what went wrong and a small inline action. */
function Notice({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <p role="alert" className="hunter-waiting-notice">{children}{action && <> {action}</>}</p>;
}

export function HunterWaiting({ play, games, preview }: { play: CampaignPlay; games: Game[]; preview: boolean }) {
  const { campaign, issue } = play;
  const cards = usePlayerStore(state => state.characters);
  const loaded = usePlayerStore(state => state.status === "loaded");
  const bound = cards.find(item => item.id === campaign?.characterId && item.ownerUid === campaign?.uid);
  // Never show the bound Hunter while the chosen one is replacing it.
  const card = play.rebinding ? undefined : bound;
  const missing = !!campaign && loaded && !bound && !play.rebinding;
  const pending = !campaign?.table || campaign.table.status === "active";
  const retry = <button type="button" onClick={play.retry}>Try again</button>;
  const notice = play.failure ? <Notice action={retry}>{play.failure}</Notice>
    : issue?.change ? <Notice action={<button type="button" disabled={play.joining} onClick={play.switchTable}>Switch session</button>}>
      You’re playing {issue.change.title}.
    </Notice>
      : play.other && campaign ? <Notice action={<>
        <button type="button" disabled={play.joining} onClick={play.replaceMissingHunter}>Play as {play.other.chosen}</button>
        {bound && <> · <button type="button" onClick={play.keepBound}>Keep {bound.name}</button></>}
      </>}>
        {campaign.hunterName} is in this campaign. {issue?.error}
      </Notice>
      : missing ? <Notice action={<>
        <Link to="/play/hunter">Choose a Hunter</Link>
        {play.card && play.card.id !== campaign.characterId && <> · <button type="button" disabled={play.joining}
          onClick={play.replaceMissingHunter}>Play as {play.card.name}</button></>}
      </>}>
        {issue?.error || (campaign.characterId ? "This Hunter is unavailable." : "Choose a Hunter to bring into this campaign.")}
      </Notice>
        : issue?.error ? <Notice action={retry}>{issue.error}</Notice> : null;
  const status = play.list && !campaign && !play.joining ? "This campaign is unavailable."
    : play.rebinding ? `Bringing ${play.card?.name} to the table…`
      : pending ? "Joining the table…" : "The session hasn’t started yet.";
  // Every state shares one slim row: the campaign, then its status or a short notice.
  const heading = <header className="hunter-waiting-heading" aria-live="polite">
    {campaign && <h1>{campaign.name}</h1>}
    {notice ?? <p role="status">{status}</p>}
    <PreviousSessions sessions={previousSessions(games, campaign, preview)} />
  </header>;
  return (
    <div className="game-page hunter-waiting">
      {/* Players only read the screen during a live session, so it stays dark here. */}
      <ScreenStage gameId={null} heading={heading} actions={campaign && <LeaveCampaign play={play} hunter={bound?.name ?? campaign.hunterName} />}>
        {card && <SelectedHunterSheet characterId={card.id} />}
      </ScreenStage>
    </div>
  );
}
