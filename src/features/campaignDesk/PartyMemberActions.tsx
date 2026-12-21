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

/** DM-only: takes a player's Hunter out of the campaign and frees their seat.
 * The player stays a member and the Hunter is kept. Styled like the hunter
 * picker's Edit button (`.hunter-choices`, inside a `.hunter-choice` row). */
export function PartyMemberActions({ member, hunter }: { member: CampaignMember; hunter: string }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!member.characterId) return null;
  async function confirm() {
    setAsking(false);
    setBusy(true);
    setError("");
    try {
      if (!isPreviewActive()) await removeFromCampaign({ tableId: member.tableId, playerUid: member.uid });
    } catch (failure) {
      setError(reason(failure));
    } finally {
      setBusy(false);
    }
  }
  const name = hunter || "this Hunter";
  const who = member.playerName || "this player";
  return <>
    <div className="hunter-choices">
      <button type="button" disabled={busy} onClick={() => setAsking(true)}
        aria-label={`Remove ${name} from the campaign`}>Remove</button>
    </div>
    {error && <p className="party-member-error" role="alert">{error}</p>}
    {asking && <ConfirmDialog
      title={`Remove ${name} (${who}) from this campaign?`}
      description="Their hunter is kept."
      confirmLabel="Remove" cancelLabel="Cancel"
      onConfirm={() => void confirm()} onCancel={() => setAsking(false)} />}
  </>;
}
