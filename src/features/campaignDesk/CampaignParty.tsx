import { useState } from "react";
import { formatCampaignCode } from "@/features/game/lib/campaignCode";
import { PaperSheetModal } from "@/features/hunter/components/papersheet/PaperSheetModal";
import { cardClassName, portraitLook } from "@/features/hunter/lib/papersheet";
import type { Game, HunterCard } from "@/types";
import { hunterArt } from "@/world/hunterArt";
import type { CampaignRoster } from "./hooks/useCampaignRoster";
import { PartyMemberActions } from "./PartyMemberActions";
import "./party.css";

export function CampaignCode({ code, roster }: { code?: string; roster: CampaignRoster }) {
  const [copy, setCopy] = useState("");
  const formatted = code && formatCampaignCode(code);
  async function copyCode() {
    if (!formatted) return roster.retry();
    try {
      await navigator.clipboard.writeText(formatted);
      setCopy("Copied");
    } catch {
      setCopy("Select to copy");
    }
    window.setTimeout(() => setCopy(""), 2300);
  }
  return (
    <div className="campaign-party">
      <button type="button" className="desk-code" disabled={!formatted && !roster.failed}
        aria-label={formatted ? "Copy campaign code " + formatted : "Get campaign code"}
        title="Copy campaign code" onClick={copyCode}>
        <small aria-live="polite">{copy || "Join code"}</small>
        <strong>{formatted || (roster.failed ? "Retry" : "…")}</strong>
      </button>
    </div>
  );
}

export function CampaignParty({ roster, cards, active }: {
  roster: CampaignRoster;
  cards: HunterCard[];
  active?: Game;
}) {
  const [viewing, setViewing] = useState<string>();
  const { members } = roster;
  const selected = cards.find(card => card.id === viewing && members?.some(p => p.uid === card.ownerUid && p.characterId === viewing));
  return (
    <section className="desk-party" aria-label="Players">
      {roster.failed ? <p role="alert">Couldn’t load the party. <button className="game-text-button" onClick={roster.retry}>Try again</button></p>
        : !members ? <p>Loading players…</p> : !members.length
          ? <p>No players yet. Share the campaign code so they can join from Play as Hunter.</p>
          : <>
            <p>{members.length} joined{active && ` · ${active.participantRoster.length} in this session`}</p>
            <ul aria-label="Joined players">
              {members.map(player => {
                const card = cards.find(c => c.id === player.characterId && c.ownerUid === player.uid);
                const art = card && hunterArt(portraitLook(card)?.id);
                return <li key={player.uid}>
                  <button type="button" disabled={!card} onClick={() => setViewing(card?.id)}
                    aria-label={`View ${card?.name ?? player.hunterName} character sheet`}>
                    {art ? <img src={art} alt="" /> : <span aria-hidden="true">◇</span>}
                    <span>
                      <strong>{card?.name || player.hunterName || "No Hunter"}</strong>
                      <small>{card?.ownerName || player.playerName} · {card
                        ? `${cardClassName(card) || "Hunter"} · Level ${card.level}` : player.characterId ? "Sheet unavailable" : "Waiting to bring a Hunter"}</small>
                      {active?.participantUids.includes(player.uid) && <em>In session</em>}
                    </span>
                    <span aria-hidden="true">›</span>
                  </button>
                  <PartyMemberActions member={player} hunter={card?.name ?? player.hunterName} />
                </li>;
              })}
            </ul>
          </>}
      {selected && <PaperSheetModal readOnly card={selected} onClose={() => setViewing(undefined)} />}
    </section>
  );
}
