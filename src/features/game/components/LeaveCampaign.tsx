import { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { CampaignPlay } from "../hooks/useCampaignPlay";
import "./leave-campaign.css";

/** A quiet "Leave campaign" above the screen toggle: takes the Hunter out. */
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
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Couldn’t leave the campaign.");
    } finally {
      setBusy(false);
      setAsking(false);
    }
  }
  return <>
    <button type="button" className="leave-campaign" disabled={busy} onClick={() => { setError(""); setAsking(true); }}>
      {busy ? "Leaving…" : "Leave campaign"}
    </button>
    {error && <p role="alert" className="leave-campaign-error">{error}</p>}
    {asking && <ConfirmDialog
      title={`Take ${hunter || "your Hunter"} out of ${campaign.name}?`}
      description="You stay in the campaign and can bring a Hunter back any time from your campaigns."
      confirmLabel="Leave campaign"
      cancelLabel="Stay"
      onConfirm={() => void confirm()}
      onCancel={() => setAsking(false)}
    />}
  </>;
}
