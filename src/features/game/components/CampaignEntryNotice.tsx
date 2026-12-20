import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { CampaignPlay } from "../hooks/useCampaignPlay";

/** A calm card in the content area: what needs attention, then its actions.
 * The campaign header only holds the title and navigation. */
function Notice({ children, action, tone = "alert" }: { children: ReactNode; action?: ReactNode; tone?: "alert" | "info" }) {
  return <div role={tone === "alert" ? "alert" : "status"} className="campaign-entry-notice" data-tone={tone}>
    <p>{children}</p>
    {action && <div className="campaign-entry-notice-actions">{action}</div>}
  </div>;
}

/** What is keeping this player from the table, or the quiet status when all is well. */
export function CampaignEntryNotice({ play, missing, bound, status }: {
  play: CampaignPlay; missing: boolean; bound: string | undefined; status: string;
}) {
  const { issue, campaign } = play;
  const retry = <button type="button" className="btn btn-ghost" onClick={play.retry}>Try again</button>;
  if (play.failure) return <Notice action={retry}>{play.failure}</Notice>;
  if (play.other && campaign) {
    return <Notice tone="info" action={<>
      <button type="button" className="btn btn-primary" disabled={play.joining} onClick={play.replaceMissingHunter}>
        Play as {play.other.chosen}
      </button>
      {bound && <button type="button" className="btn btn-ghost" onClick={play.keepBound}>Keep {bound}</button>}
    </>}>
      {campaign.hunterName} is in this campaign. {issue?.error}
    </Notice>;
  }
  if (missing && campaign) {
    return <Notice tone="info" action={<>
      <Link className="btn btn-primary" to="/play/hunter">Choose a Hunter</Link>
      {play.card && play.card.id !== campaign.characterId && <button type="button" className="btn btn-ghost"
        disabled={play.joining} onClick={play.replaceMissingHunter}>Play as {play.card.name}</button>}
    </>}>
      {issue?.error || (campaign.characterId ? "This Hunter is unavailable." : "Choose a Hunter to bring into this campaign.")}
    </Notice>;
  }
  if (issue?.error) return <Notice action={retry}>{issue.error}</Notice>;
  // Keyed so each new status shows again before it fades.
  return <p role="status" className="campaign-entry-status" key={status}>{status}</p>;
}
