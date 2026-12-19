import type { CampaignPlay } from "../hooks/useCampaignPlay";

type Found = NonNullable<CampaignPlay["found"]>;

/** "Campaign found": confirms the code before the page turns into the campaign. */
export function JoinFound({ found }: { found: Found }) {
  const { campaign, turning, skip } = found;
  const table = campaign?.table;
  const status = !table ? "Opening the campaign…"
    : table.status === "active" ? "Live session · " + table.title : "Waiting for the DM";
  return (
    <div className="hunter-found" role="status" aria-live="polite">
      <small>Campaign found</small>
      <strong className={campaign ? "is-known" : ""}>{campaign?.name || "Opening…"}</strong>
      <div>
        <span>{campaign && <>As {campaign.hunterName} · </>}{status}</span>
        <button type="button" className="hunter-found-skip" onClick={skip} disabled={!table || turning}>
          {turning ? "Entering…" : "Enter now ›"}
        </button>
      </div>
    </div>
  );
}
