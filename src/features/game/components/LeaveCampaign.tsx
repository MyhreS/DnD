import { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { CampaignPlay } from "../hooks/useCampaignPlay";
import "./leave-campaign.css";

/** A quiet "Leave campaign" above the screen toggle: the player leaves, also mid-session. */
export function LeaveCampaign({ play, hunter }: { play: CampaignPlay; hunter: string }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const campaign = play.campaign;
  if (!campaign || !campaign.characterId) return null;
  async function confirm() {
    setBusy(true);
    setError("");
    try {
      await play.leave();
      setAsking(false);
    } catch (reason) {
      // Stay in the dialog so the reason shows beside the choice, never over the sheet.
      setError(reason instanceof Error ? reason.message : "Couldn’t leave the campaign.");
    } finally {
      setBusy(false);
    }
  }
  return <>
    <button type="button" className="leave-campaign" disabled={busy} onClick={() => { setError(""); setAsking(true); }}>
      {busy ? "Leaving…" : "Leave campaign"}
    </button>
    {asking && <ConfirmDialog
      title={`Leave ${campaign.name}?`}
      description={`${hunter || "Your Hunter"} leaves the table, even mid-session. You can rejoin any time with the campaign code.`}
      confirmLabel={busy ? "Leaving…" : "Leave campaign"}
      confirmDisabled={busy}
      cancelLabel="Stay"
      onConfirm={() => void confirm()}
      onCancel={() => setAsking(false)}
    >{error && <p role="alert" className="leave-campaign-error">{error}</p>}</ConfirmDialog>}
  </>;
}
