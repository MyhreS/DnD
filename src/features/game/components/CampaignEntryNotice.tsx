import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { CampaignPlay } from "../hooks/useCampaignPlay";

/** Under the campaign name: one short line saying what went wrong, then its actions. */
function Notice({ children, action, full }: { children: ReactNode; action?: ReactNode; full?: string }) {
  return <div role="alert" className="hunter-waiting-notice">
    <p title={full}>{children}</p>
    {action && <p className="hunter-waiting-notice-actions">{action}</p>}
  </div>;
}

/** Your one seat is held by a session you're running in another campaign. */
function RunningElsewhere({ play }: { play: CampaignPlay }) {
  const [confirming, setConfirming] = useState(false);
  const conflict = play.issue!.conflict!;
  const where = conflict.worldName ? ` in ${conflict.worldName}` : "";
  const text = play.issue?.endError ?? `You’re still running “${conflict.title || "a session"}”${where}.`;
  return <>
    <Notice full={text} action={<>
      <button type="button" disabled={play.joining} onClick={() => setConfirming(true)}>
        {play.joining ? "Ending…" : "End that session"}
      </button>
      {conflict.worldId && <> · <Link to={`/play/dm?world=${encodeURIComponent(conflict.worldId)}`}>
        Open {conflict.worldName || "that campaign"}
      </Link></>}
    </>}>
      {text}
    </Notice>
    {confirming && <ConfirmDialog
      title={`End “${conflict.title || "that session"}”${where}?`}
      description="Players there will be returned to the campaign."
      confirmLabel={conflict.started ? "End session" : "Discard session"} cancelLabel="Keep it"
      onCancel={() => setConfirming(false)}
      onConfirm={() => { setConfirming(false); void play.endConflict(); }}
    />}
  </>;
}

/** The short notice under the campaign name, or the quiet status when all is well. */
export function CampaignEntryNotice({ play, missing, bound, status }: {
  play: CampaignPlay; missing: boolean; bound: string | undefined; status: ReactNode;
}) {
  const { issue, campaign } = play;
  const retry = <button type="button" onClick={play.retry}>Try again</button>;
  if (play.failure) return <Notice action={retry}>{play.failure}</Notice>;
  if (issue?.conflict) return <RunningElsewhere play={play} />;
  if (issue?.change) {
    return <Notice action={<button type="button" disabled={play.joining} onClick={play.switchTable}>Leave that session</button>}>
      You’re playing “{issue.change.title}”{issue.change.worldName ? ` in ${issue.change.worldName}` : ""}.
    </Notice>;
  }
  if (play.other && campaign) {
    return <Notice action={<>
      <button type="button" disabled={play.joining} onClick={play.replaceMissingHunter}>Play as {play.other.chosen}</button>
      {bound && <> · <button type="button" onClick={play.keepBound}>Keep {bound}</button></>}
    </>}>
      {campaign.hunterName} is in this campaign. {issue?.error}
    </Notice>;
  }
  if (missing && campaign) {
    return <Notice action={<>
      <Link to="/play/hunter">Choose a Hunter</Link>
      {play.card && play.card.id !== campaign.characterId && <> · <button type="button" disabled={play.joining}
        onClick={play.replaceMissingHunter}>Play as {play.card.name}</button></>}
    </>}>
      {issue?.error || (campaign.characterId ? "This Hunter is unavailable." : "Choose a Hunter to bring into this campaign.")}
    </Notice>;
  }
  return issue?.error ? <Notice action={retry}>{issue.error}</Notice> : status;
}
