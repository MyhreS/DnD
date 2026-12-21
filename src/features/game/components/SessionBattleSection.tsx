import type { PublicBattle, PublicFighter, PublicWound } from "@/features/campaignDesk/types";
import { useBattleFeed } from "@/features/campaignDesk/display/hooks/useBattleFeed";
import "./session-battle.css";

const wounds: Record<PublicWound, string> = {
  unhurt: "Unhurt", hurt: "Hurt", bloodied: "Bloodied", "near-death": "Near death", down: "Down",
};

/** The battle at a glance in the player's session panel: always there, and
 * just "No battle" outside one. During a battle it shows the round, whose
 * turn it is (highlighted when it is this hunter's), who is up next and the
 * initiative order. Public fields only: an enemy's HP shows only when the DM
 * shows it (HP and AC), and a hidden one shows neither, nor a health word. */
export function SessionBattleSection({ battle, characterId }: { battle: PublicBattle | null; characterId?: string }) {
  return (
    <section className="session-section" data-section="battle" aria-labelledby="session-battle-title">
      <header className="session-section-head">
        <h3 id="session-battle-title">Battle</h3>
        {battle && <span className="session-battle-round">Round {battle.round}</span>}
      </header>
      {battle ? <BattleSummary battle={battle} characterId={characterId} />
        : <p className="session-battle-none">No battle</p>}
    </section>
  );
}

function BattleSummary({ battle, characterId }: { battle: PublicBattle; characterId?: string }) {
  const events = useBattleFeed(battle.rows).slice(0, 3);
  const { rows, activeIndex } = battle;
  const current = rows[activeIndex];
  const next = rows.length > 1 ? rows[(activeIndex + 1) % rows.length] : null;
  const mine = (row?: PublicFighter | null) => !!row && !!characterId && row.characterId === characterId;
  return (
    <div className="session-battle">
      <p className="session-battle-turn" data-up={mine(current) || undefined} aria-live="polite" aria-atomic="true">
        {mine(current) ? <strong>You’re up</strong>
          : <><span>Now acting</span> <strong>{current?.name}</strong></>}
        {next && <small>{mine(next) ? "You’re up next" : <>Up next: {next.name}</>}</small>}
      </p>
      <ol className="session-battle-order" aria-label="Initiative order">
        {rows.map((row, i) => <Row key={row.id} row={row} now={i === activeIndex} mine={mine(row)} />)}
      </ol>
      {events.length > 0 && <ul className="session-battle-feed" aria-label="Recent events">
        {events.map(event => <li key={event.id} data-tone={event.tone}>{event.text}</li>)}
      </ul>}
    </div>
  );
}

function Row({ row, now, mine }: { row: PublicFighter; now: boolean; mine: boolean }) {
  const out = row.defeated || row.wound === "down";
  // Only what the public selectors expose: a Hunter's HP, an enemy's when shown.
  const hp = row.health && row.health.current !== null ? row.health : null;
  const max = hp && hp.max && hp.max > 0 ? hp.max : null;
  const share = hp && max !== null && hp.current !== null ? Math.max(0, Math.min(1, hp.current / max)) : null;
  return (
    <li data-kind={row.kind} data-now={now || undefined} data-mine={mine || undefined} data-out={out || undefined}
      aria-current={now ? "step" : undefined}>
      <span className="session-battle-init">{row.initiative}</span>
      <span className="session-battle-name">{row.name}{mine && <span className="visually-hidden"> (you)</span>}</span>
      <span className="session-battle-ac" title={row.ac === undefined ? undefined : "Armor class"}>
        {row.ac !== undefined && `AC ${row.ac}`}
      </span>
      {hp ? <span className="session-battle-vitals">
        <span className="session-battle-hp" title="Hit points">
          {share !== null && <i style={{ width: `${share * 100}%` }} data-wound={row.wound} />}
          <b>{hp.current ?? "?"}{max !== null && ` / ${max}`}</b>
        </span>
        {hp.temp > 0 && <small title="Temporary hit points">+{hp.temp}</small>}
      </span>
        : <span className="session-battle-state" data-wound={row.wound}>
          {out ? "Down" : row.wound ? wounds[row.wound] : ""}
        </span>}
    </li>
  );
}
