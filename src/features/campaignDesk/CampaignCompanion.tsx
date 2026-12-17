import type { MouseEvent } from "react";
import type { CampaignCompanion as Entry } from "@/api/campaignCompanion";

function openBesideDesk(event: MouseEvent<HTMLAnchorElement>) {
  // Opening a new tab can hide the DM tab and clear an active TV. Request
  // a separate window on a computer, preserving standard modified clicks.
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || window.innerWidth < 980) return;
  event.preventDefault();
  const width = Math.min(1140, Math.floor(window.innerWidth * .86));
  const height = Math.min(900, Math.floor(window.innerHeight * .88));
  window.open(event.currentTarget.href, "_blank", "popup,noopener,noreferrer,width=" + width + ",height=" + height);
}

export function CampaignCompanion({ entry, compact = false }: { entry: Entry; compact?: boolean }) {
  const label = entry.ready ? "Private collection" : "Bring over my workspace";
  return (
    <a className={compact ? "desk-book-link" : "desk-companion"} href={entry.url} rel="noreferrer noopener" target="_blank"
      aria-label={label} title={label + " (opens separately)"} onClick={openBesideDesk}>
      <svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <path d="M8 4h17v24H8a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4ZM4 24q0-4 4-4h17M10 4v16M17 7l4 5-4 5-4-5Z" />
      </svg>
      {!compact && <span><strong>{label}</strong>
        <small>{entry.ready ? "Open the verified copy of your tools and material." : "Unlock the original to copy your tools and material here."}</small>
      </span>}
      {!compact && <span aria-hidden="true">↗</span>}
    </a>
  );
}
