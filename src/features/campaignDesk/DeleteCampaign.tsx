import { useState } from "react";
import type { CampaignMember } from "@/api/campaignAccess";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { CampaignCleanup } from "./CampaignCleanup";
import { useCampaignCleanup } from "./hooks/useCampaignCleanup";
import type { CampaignScope } from "./types";
import "./delete-campaign.css";

interface Props {
  name: string;
  scope: CampaignScope;
  members: CampaignMember[] | null | undefined;
  sessions: number;
  sharedSource?: boolean;
  onDelete: () => Promise<string | null>;
}

/** DM only: a quiet danger area at the foot of the campaign's Sessions page. */
export function DeleteCampaign({ name, onDelete, ...rest }: Props) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  return (
    <footer className="delete-campaign" aria-label="Danger zone">
      <button type="button" className="delete-campaign-button" onClick={() => { setError(""); setAsking(true); }}>
        Delete campaign
      </button>
      {error && <p role="alert">{error}</p>}
      {asking && <DeleteDialog {...rest} name={name} onCancel={() => setAsking(false)}
        onDelete={async () => {
          const failure = await onDelete();
          // On success this page unmounts as the DM is sent back to the campaign list.
          if (failure) { setError(failure); setAsking(false); }
        }} />}
    </footer>
  );
}

function DeleteDialog({ name, scope, sharedSource, members, sessions, onDelete, onCancel }: Omit<Props, "onDelete"> & {
  onDelete: () => Promise<void>; onCancel: () => void;
}) {
  const cleanup = useCampaignCleanup(scope, members, sessions);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const empty = cleanup.blockers?.length === 0;
  const ready = empty && !busy && !cleanup.busy && typed === name;
  async function confirm() {
    if (!ready) return;
    setBusy(true);
    await onDelete();
    setBusy(false);
  }
  return (
    <ConfirmDialog
      title={`Delete ${name}?`}
      description={empty
        ? "The campaign is empty. Deleting it removes the campaign and its join code for good."
        : "Only an empty campaign can be deleted. Clear what’s left below, then delete it."}
      confirmLabel={busy ? "Deleting…" : "Delete forever"}
      cancelLabel="Keep campaign"
      confirmDisabled={!ready}
      onConfirm={() => void confirm()}
      onCancel={() => { if (!busy) onCancel(); }}
    >
      {sharedSource && <p role="alert">This campaign holds your shared library. Clearing its enemies, encounters or reference artwork affects all your campaigns.</p>}
      {cleanup.error && <p className="delete-campaign-error" role="alert">{cleanup.error}</p>}
      {!cleanup.blockers ? !cleanup.error && <p className="delete-campaign-status" role="status">Checking what’s left in the campaign…</p>
        : !empty ? <CampaignCleanup blockers={cleanup.blockers} busy={cleanup.busy} onClear={kind => void cleanup.clear(kind)} />
        : <label className="delete-campaign-confirm"><span>Type <strong>{name}</strong> to confirm.</span>
          <input className="input" autoComplete="off" value={typed} disabled={busy} aria-label="Campaign name"
            onChange={(event) => setTyped(event.currentTarget.value)}
            onKeyDown={(event) => { if (event.key === "Enter") void confirm(); }} />
        </label>}
    </ConfirmDialog>
  );
}
