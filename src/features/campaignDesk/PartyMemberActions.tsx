import { useState } from "react";
import { removeFromCampaign, type CampaignMember } from "@/api/campaignAccess";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { isPreviewActive } from "@/dev/preview";
import "./party-actions.css";

function reason(error: unknown) {
  const code = (error as { code?: string })?.code;
  return error instanceof Error && code && ["functions/failed-precondition", "functions/not-found",
    "functions/permission-denied"].includes(code) ? error.message : "Couldn’t update the campaign. Try again.";
}

/** DM-only: removes a player and their Hunter from the campaign, also from
 * its live session or lobby. A player brings one Hunter per campaign, so
 * removing it leaves nothing to keep them in; a member without a Hunter is
 * removed the same way. The Hunter itself is kept, and the player can rejoin
 * with the code. Styled like the hunter picker's Edit button
 * (`.hunter-choices`, inside a `.hunter-choice` row). */
export function PartyMemberActions({ member, hunter }: { member: CampaignMember; hunter: string }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function confirm() {
    setAsking(false);
    setBusy(true);
    setError("");
    try {
      if (!isPreviewActive()) await removeFromCampaign({ tableId: member.tableId, playerUid: member.uid, remove: true });
    } catch (failure) {
      setError(reason(failure));
    } finally {
      setBusy(false);
    }
  }
  const who = member.playerName || "this player";
  const name = member.characterId ? hunter || "their Hunter" : "";
  const label = name ? `${name} and ${who}` : who;
  return <>
    <div className="hunter-choices">
      <button type="button" disabled={busy} onClick={() => setAsking(true)}
        aria-label={`Remove ${label} from the campaign`}>Remove</button>
    </div>
    {error && <p className="party-member-error" role="alert">{error}</p>}
    {asking && <ConfirmDialog
      title={`Remove ${label} from the campaign?`}
      description={`${name ? "The Hunter’s sheet is kept. " : ""}They can rejoin with the campaign code.`}
      confirmLabel="Remove" cancelLabel="Cancel"
      onConfirm={() => void confirm()} onCancel={() => setAsking(false)} />}
  </>;
}
