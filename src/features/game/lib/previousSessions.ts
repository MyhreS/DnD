import { previewGame } from "@/dev/preview";
import type { JoinedCampaign } from "@/api/campaignAccess";
import type { Game } from "@/types";

const DAY = 86_400_000;

/** Preview only: two finished sessions for the sample campaign. The first id
 * matches the seeded session notes, so its journal page has an entry. */
function sampleHistory(campaign: JoinedCampaign): Game[] {
  const base = { ...previewGame(), campaignId: null, worldId: campaign.worldId, dmUid: campaign.dmUid, status: "ended" as const };
  return [
    { ...base, id: "preview-game-previous", title: "The Chapel Keeper", createdAt: Date.now() - 6 * DAY, endedAt: Date.now() - 6 * DAY },
    { ...base, id: "preview-game-older", title: "Ashes on the Road", createdAt: Date.now() - 13 * DAY, endedAt: Date.now() - 13 * DAY },
  ];
}

export function sessionDay(game: Game) {
  return game.endedAt ?? game.startedAt ?? game.createdAt;
}

/** The campaign's finished sessions this hunter sat in, newest first. They
 * come from the user's own session list, so no further read is needed. */
export function previousSessions(games: Game[], campaign: JoinedCampaign | undefined, preview: boolean): Game[] {
  if (!campaign) return [];
  if (preview) return campaign.tableId === "sample" ? sampleHistory(campaign) : [];
  return games
    .filter(game => game.status === "ended" && game.worldId === campaign.worldId && game.dmUid === campaign.dmUid)
    .sort((a, b) => sessionDay(b) - sessionDay(a));
}
