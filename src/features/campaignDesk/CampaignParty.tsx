import { useState } from "react";
import { SessionDialog } from "@/features/game/components/SessionDialog";
import { formatCampaignCode } from "@/features/game/lib/campaignCode";
import { PaperSheetModal } from "@/features/hunter/components/papersheet/PaperSheetModal";
import { cardClassName, portraitLook } from "@/features/hunter/lib/papersheet";
import type { Game, HunterCard } from "@/types";
import { hunterArt } from "@/world/hunterArt";
import type { CampaignRoster } from "./hooks/useCampaignRoster";
import "./party.css";

interface Props {
  code?: string;
  roster: CampaignRoster;
  cards: HunterCard[];
  active?: Game;
}

export function CampaignParty({ code, roster, cards, active }: Props) {
  const [opened, setOpened] = useState(false);
  const [viewing, setViewing] = useState<string>();
  const [copy, setCopy] = useState("");
  const formatted = code && formatCampaignCode(code);
  const { members } = roster;
  const selected = cards.find(card => card.id === viewing);
  const count = members ? String(members.length) : "…";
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
      <button type="button" aria-label={`Campaign players (${count})`} title="View players and character sheets"
        aria-haspopup="dialog" onClick={() => setOpened(true)}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
          <circle cx="8" cy="8" r="3.3" /><path d="M2 20v-1a6 6 0 0 1 12 0v1M15 5a3 3 0 1 1 0 6m1 3a6 6 0 0 1 6 6" />
        </svg>
        <span>Players</span> {count}
      </button>
      <button type="button" className="desk-code" disabled={!formatted && !roster.failed}
        aria-label={formatted ? "Copy campaign code " + formatted : "Get campaign code"}
        title="Copy campaign code" onClick={copyCode}>
        <small aria-live="polite">{copy || "Join code"}</small>
        <strong>{formatted || (roster.failed ? "Retry" : "…")}</strong>
      </button>
      {opened && (selected ? <PaperSheetModal readOnly card={selected} onClose={() => setViewing(undefined)} />
        : <SessionDialog titleId="party-title" busy={false} onClose={() => setOpened(false)}>
          <section className="game-dialog desk-party">
            <header>
              <div><p className="eyebrow">Campaign · {formatted}</p><h2 id="party-title">Players</h2></div>
              <button className="game-dialog-close" type="button" onClick={() => setOpened(false)} aria-label="Close">×</button>
            </header>
            {roster.failed ? <p role="alert">Couldn’t load the party. <button className="game-text-button" onClick={roster.retry}>Try again</button></p>
              : !members ? <p>Loading players…</p> : !members.length
                ? <p>No players yet. Share the code above so they can join from Play as Hunter.</p>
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
                            <strong>{card?.name || player.hunterName}</strong>
                            <small>{card?.ownerName || player.playerName} · {card
                              ? `${cardClassName(card) || "Hunter"} · Level ${card.level}` : "Sheet unavailable"}</small>
                            {active?.participantUids.includes(player.uid) && <em>In session</em>}
                          </span>
                          <span aria-hidden="true">›</span>
                        </button>
                      </li>;
                    })}
                  </ul>
                </>}
          </section>
        </SessionDialog>)}
    </div>
  );
}
