import type { CSSProperties } from "react";
import type { PublicBattle } from "../../types";
import { useBattleFeed } from "../hooks/useBattleFeed";
import { Fighter, Portrait, StatusLine } from "./BattleFighter";

/** The public battle on the session screen: who acts, who is next, the
 * initiative order with each combatant's public state, and a short feed.
 * `compact` is the player's small session-screen tile. */
export function Battle({ battle, compact = false }: { battle: PublicBattle; compact?: boolean }) {
  // Observe in the presentation window. An observer created by the workshop
  // misses a resize or rotation when only the TV changes size.
  function followCurrent(turn: HTMLDivElement | null) {
    const list = turn?.closest("section");
    const tv = list?.ownerDocument.defaultView;
    if (!turn || !list || !tv) return;
    const center = () => {
      list.scrollTop = turn.offsetTop - Math.max(0, (list.clientHeight - turn.offsetHeight) / 2);
    };
    center();
    const observer = new tv.ResizeObserver(center);
    observer.observe(list);
    observer.observe(turn);
    return () => observer.disconnect();
  }

  const events = useBattleFeed(battle.rows);
  const current = battle.rows[battle.activeIndex];
  const next = battle.rows.length > 1 ? battle.rows[(battle.activeIndex + 1) % battle.rows.length] : null;
  return (
    <article className={compact ? "table-battle is-compact" : "table-scene table-battle"}
      data-many={battle.rows.length > 8 || undefined} data-dense={battle.rows.length > 18 || undefined}
      style={{ "--turns": battle.rows.length, "--half": Math.ceil(battle.rows.length / 2) } as CSSProperties}>
      <header>
        <h1>{battle.title}</h1>
        <div className="table-acting" aria-live="polite" aria-atomic="true">
          <span className="table-round">Round {battle.round}</span>
          {current && <div className="table-now" key={current.id} data-kind={current.kind}>
            <Portrait fighter={current} />
            <div>
              <span>Now acting</span>
              <strong data-long={current.name.length > 22 || undefined}>{current.name}</strong>
              <StatusLine fighter={current} />
            </div>
          </div>}
          {next && <div className="table-next" key={next.id}>
            <Portrait fighter={next} />
            <div>
              <span>Up next</span>
              <strong>{next.name}</strong>
            </div>
          </div>}
        </div>
        {!compact && events.length > 0 && <ol className="table-feed" aria-label="Recent events">
          {events.map(event => <li key={event.id} data-tone={event.tone}>{event.text}</li>)}
        </ol>}
      </header>
      <div className="table-order">
        <div className="table-order-heading">
          <span>Initiative order</span>
          <span>Turn {battle.activeIndex + 1} of {battle.rows.length}</span>
        </div>
        <section aria-label="Initiative order">
          {battle.rows.map((row, index) => (
            <Fighter key={row.id} fighter={row} acted={index < battle.activeIndex}
              current={index === battle.activeIndex}
              follow={index === battle.activeIndex && !compact ? followCurrent : undefined} />
          ))}
        </section>
      </div>
    </article>
  );
}
