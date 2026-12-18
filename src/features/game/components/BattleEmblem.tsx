import { BeastMark } from "@/features/campaignDesk/bestiary/components/BeastMark";
import { portraitLook } from "@/features/hunter/lib/papersheet";
import { hunterArt } from "@/world/hunterArt";
import type { HunterCard } from "@/types";

/** A pair of engraved blades, used wherever the DM can start an encounter. */
export function BattleEmblem() {
  return (
    <svg className="battle-emblem" viewBox="0 0 100 100" stroke="currentColor" strokeWidth="1.5"
      strokeLinejoin="round" fill="none" aria-hidden="true">
      <circle cx="50" cy="50" r="41" opacity=".45" />
      <circle cx="50" cy="50" r="37" strokeDasharray="1 4" opacity=".8" />
      <path d="M50 1 54 9 50 17 46 9ZM50 83l4 8-4 8-4-8ZM1 50l8-4 8 4-8 4ZM83 50l8-4 8 4-8 4Z" />
      {[1, -1].map(sign => (
        <g key={sign} transform={sign < 0 ? "translate(100) scale(-1 1)" : undefined}>
          <path d="m17 17 12 5 38 39-6 6-39-38Z" fill="var(--bg)" />
          <path d="M18 18 64 64m-9 6-2 3 5-1 14-14 1-5-3 2M63 67l11 11 4-4-11-11" />
          <path d="m72 78 6-6 5 4-1 6-6 1Z" fill="var(--blood)" />
        </g>
      ))}
      <path d="M50 22l3 9-3 9-3-9ZM50 60l3 9-3 9-3-9Z" fill="currentColor" />
    </svg>
  );
}

export function BattlePortrait({ monster, card }: { monster: boolean; card?: HunterCard }) {
  const src = card && hunterArt(portraitLook(card)?.id);
  return <span className="battle-portrait" aria-hidden="true">
    {monster ? <BeastMark /> : src ? <img alt="" src={src} /> : <BattleEmblem />}
  </span>;
}

export function RoundSeal({ round }: { round: number }) {
  return <div className="round-seal" aria-label={`Round ${round}`}>
    <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" aria-hidden="true">
      <circle cx="50" cy="50" r="44" fill="#120e11" fillOpacity=".84" />
      <circle cx="50" cy="50" r="39" opacity=".5" />
      {[0, 90, 180, 270].map(angle => (
        <g key={angle} transform={`rotate(${angle} 50 50)`}>
          <path d="M16 20Q29 8 44 7L50 0 56 7Q71 8 84 20M27 10l8-4 8-1M73 10l-8-4-8-1M50 0l5 8-5 8-5-8Z" />
          <path d="M50 4l2 4-2 4-2-4Z" fill="currentColor" />
        </g>
      ))}
    </svg>
    <span>Round</span>
    <b>{round}</b>
  </div>;
}
