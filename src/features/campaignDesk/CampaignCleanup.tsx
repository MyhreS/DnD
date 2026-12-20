import { useState } from "react";
import type { Blocker } from "./hooks/useCampaignCleanup";

/** The list of what keeps a campaign from being empty, each with its own clear button and confirm. */
export function CampaignCleanup({ blockers, busy, onClear }: {
  blockers: Blocker[]; busy: string | null; onClear: (kind: string) => void;
}) {
  const [asking, setAsking] = useState<string | null>(null);
  return (
    <ul className="campaign-cleanup" aria-label="Still in this campaign">
      {blockers.map(item => (
        <li key={item.kind}>
          <span className="campaign-cleanup-label">{item.label}{item.note && <small>{item.note}</small>}</span>
          {asking === item.kind ? (
            <span className="campaign-cleanup-ask" role="group" aria-label={`Confirm: ${item.action}`}>
              <span>Sure? This can’t be undone.</span>
              <button type="button" className="btn btn-ghost" onClick={() => setAsking(null)}>No</button>
              <button type="button" className="btn campaign-cleanup-yes" disabled={!!busy}
                onClick={() => { setAsking(null); onClear(item.kind); }}>Yes, {item.action.toLocaleLowerCase()}</button>
            </span>
          ) : (
            <button type="button" className="btn btn-ghost" disabled={!!busy || !!item.note}
              onClick={() => setAsking(item.kind)}>{busy === item.kind ? "Clearing…" : item.action}</button>
          )}
        </li>
      ))}
    </ul>
  );
}
