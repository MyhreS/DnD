import { hunterArt } from "@/world/hunterArt";
import { cardClassName, characterVitals, portraitLook } from "@/features/hunter/lib/papersheet";
import { isBloodied } from "@/lib/character";
import type { HunterCard } from "@/types";
import { StatusPanel } from "./StatusPanel";
import { VitalMeter } from "./VitalMeter";

/** Every hunter's live vitals, as one framed roster. */
export function PartyBoard({ hunters }: { hunters: HunterCard[] }) {
  if (hunters.length === 0) {
    return (
      <section className="status-panel status-party status-empty" aria-label="Party vitals">
        <h2 className="status-panel-title">Party</h2>
        <p>No hunters in this campaign yet.</p>
      </section>
    );
  }
  return (
    <StatusPanel className="status-party" label="Party vitals" title="Party" meta={`${hunters.length} ${hunters.length === 1 ? "hunter" : "hunters"}`}>
      {hunters.map((c) => <VitalsCard key={c.id} card={c} />)}
    </StatusPanel>
  );
}

function VitalsCard({ card }: { card: HunterCard }) {
  // Current Hunters recalculate here from structured decisions; legacy
  // sheet-only records keep their written values. Missing values stay unknown.
  const v = characterVitals(card);
  const hp = v.hpCur;
  const sanMax = v.sanityMax;
  // core-rulebook.txt [page 42]: Madness is the tracked pool; Current Sanity is
  // not tracked. [page 23]: Insane while Madness >= Max Sanity.
  const madness = card.madness ?? 0;
  const dead = hp != null && hp <= 0;
  const transform = card.transformationLevel ?? 0;
  const cls = cardClassName(card);
  const portrait = hunterArt(portraitLook(card)?.id);

  return (
    <article className="status-row status-hunter" data-dead={dead || undefined} data-portrait={portrait ? "" : undefined}>
      {portrait && <img src={portrait} alt="" />}
      <header className="status-row-head">
        <h3>{card.name}</h3>
        {transform > 0 && <span className="status-tag">Transform {transform}</span>}
      </header>
      <p className="status-facts">
        {cls ? `${cls} · Lvl ${card.level}` : "Hunter"}
        {dead ? " · fallen" : ""}
      </p>
      {hp != null && v.hpMax != null ? (
        <VitalMeter name="health" label="HP" value={hp} max={v.hpMax} note={isBloodied(hp, v.hpMax) ? "Bloodied" : undefined} />
      ) : (
        <p className="status-note">Vitals tracked on the shared character sheet.</p>
      )}
      {sanMax != null && (
        <VitalMeter name="madness" label="Madness" value={madness} max={sanMax} note={madness >= sanMax ? "Insane" : undefined} />
      )}
    </article>
  );
}
