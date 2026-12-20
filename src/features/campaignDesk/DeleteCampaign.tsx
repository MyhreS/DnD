import { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import "./delete-campaign.css";

/** DM only: a quiet danger area at the foot of the campaign's Sessions page. */
export function DeleteCampaign({ name, onDelete }: { name: string; onDelete: () => Promise<string | null> }) {
  const [asking, setAsking] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function confirm() {
    if (busy || typed !== name) return;
    setBusy(true);
    setError("");
    const failure = await onDelete();
    // On success this page unmounts as the DM is sent back to the campaign list.
    if (failure) {
      setError(failure);
      setBusy(false);
      setAsking(false);
    }
  }
  return (
    <footer className="delete-campaign" aria-label="Danger zone">
      <button type="button" className="delete-campaign-button" disabled={busy}
        onClick={() => { setError(""); setTyped(""); setAsking(true); }}>
        {busy ? "Deleting…" : "Delete campaign"}
      </button>
      {error && <p role="alert">{error}</p>}
      {asking && <ConfirmDialog
        title={`Delete ${name}?`}
        description="This permanently deletes the campaign, its join code and everything saved in it. It can’t be undone."
        confirmLabel={busy ? "Deleting…" : "Delete forever"}
        cancelLabel="Keep campaign"
        confirmDisabled={busy || typed !== name}
        onConfirm={() => void confirm()}
        onCancel={() => { if (!busy) setAsking(false); }}
      >
        <label className="delete-campaign-confirm"><span>Type <strong>{name}</strong> to confirm.</span>
          <input className="input" autoComplete="off" value={typed} disabled={busy} aria-label="Campaign name"
            onChange={(event) => setTyped(event.currentTarget.value)}
            onKeyDown={(event) => { if (event.key === "Enter") void confirm(); }} />
        </label>
      </ConfirmDialog>}
    </footer>
  );
}
