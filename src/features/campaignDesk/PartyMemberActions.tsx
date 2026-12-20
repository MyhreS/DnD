import { useState } from "react";
import { removeFromCampaign, type CampaignMember } from "@/api/campaignAccess";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { isPreviewActive } from "@/dev/preview";
import "./party-actions.css";

type Action = "hunter" | "player";

function reason(error: unknown) {
  const code = (error as { code?: string })?.code;
  return error instanceof Error && code && ["functions/failed-precondition", "functions/not-found",
    "functions/permission-denied"].includes(code) ? error.message : "Couldn’t update the campaign. Try again.";
}

/** DM-only: take a player's Hunter out, or remove the player from the campaign. */
export function PartyMemberActions({ member, hunter }: { member: CampaignMember; hunter: string }) {
  const [asking, setAsking] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function confirm(action: Action) {
    setAsking(null);
    setBusy(true);
    setError("");
    try {
      if (!isPreviewActive()) {
        await removeFromCampaign({ tableId: member.tableId, playerUid: member.uid, remove: action === "player" });
      }
    } catch (failure) {
      setError(reason(failure));
    } finally {
      setBusy(false);
    }
  }
  const who = member.playerName || "this player";
  return <div className="party-member-actions">
    {member.characterId && <button type="button" disabled={busy} onClick={() => setAsking("hunter")}
      aria-label={`Remove ${hunter || "Hunter"} from the campaign`}>Remove hunter</button>}
    <button type="button" className="is-danger" disabled={busy} onClick={() => setAsking("player")}
      aria-label={`Remove ${who} from the campaign`}>Remove player</button>
    {error && <p role="alert">{error}</p>}
    {asking === "hunter" && <ConfirmDialog
      title={`Remove ${hunter || "this Hunter"}?`}
      description={`${who} stays in the campaign and can bring a Hunter back from their campaigns.`}
      confirmLabel="Remove hunter" cancelLabel="Cancel"
      onConfirm={() => void confirm("hunter")} onCancel={() => setAsking(null)} />}
    {asking === "player" && <ConfirmDialog
      title={`Remove ${who} from the campaign?`}
      description={`${who} loses access to this campaign and its sessions${hunter ? `, and ${hunter} leaves the table` : ""}. They can only return with the campaign code.`}
      confirmLabel={`Remove ${who}`} cancelLabel="Cancel"
      onConfirm={() => void confirm("player")} onCancel={() => setAsking(null)} />}
  </div>;
}
