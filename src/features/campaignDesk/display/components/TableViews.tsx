import type { PublicBattle, TableMessage } from "../../types";
import { useFollowTable, useHandoutPages } from "../hooks/useTableLayout";

export function Battle({ battle }: { battle: PublicBattle }) {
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

  const current = battle.rows[battle.activeIndex];
  const next = battle.rows.length > 1 ? battle.rows[(battle.activeIndex + 1) % battle.rows.length] : null;
  return (
    <article className="table-scene table-battle">
      <header>
        <h1>{battle.title}</h1>
        <div className="table-acting" aria-live="polite" aria-atomic="true">
          <span className="table-round">Round {battle.round}</span>
          <span>Current turn</span>
          <strong data-long={current?.name.length > 22 || undefined}>{current?.name}</strong>
          {next && <div className="table-next">
            <span>Up next</span>
            <strong>{next.name}</strong>
          </div>}
        </div>
      </header>
      <div className="table-order">
        <div className="table-order-heading">
          <span>Initiative order</span>
          <span>Turn {battle.activeIndex + 1} of {battle.rows.length}</span>
        </div>
        <section aria-label="Initiative order">
          {battle.rows.map((row, index) => (
            <div className="table-turn" key={index} ref={index === battle.activeIndex ? followCurrent : undefined}
              aria-current={index === battle.activeIndex ? "step" : undefined}>
              <span className="table-initiative" aria-label={`Initiative ${row.initiative}`}>{row.initiative}</span>
              <div>
                <strong>{row.name}</strong>
                {row.conditions.length > 0 && <small>{row.conditions.join(" · ")}</small>}
              </div>
              {(row.hp != null || row.ac != null) && <div className="table-vitals">
                {row.hp != null && <span>{row.hp}{row.hp.endsWith(" damage") ? "" : " HP"}</span>}
                {row.ac != null && <span>{row.ac} AC</span>}
              </div>}
            </div>
          ))}
        </section>
      </div>
    </article>
  );
}

export function Chat({ messages }: { messages: TableMessage[] }) {
  const list = useFollowTable(messages, true);
  return (
    <article className="table-scene table-chat">
      <h1>Table chat</h1>
      <section ref={list} role="log" aria-live="polite">
        {messages.slice(-8).map(({ id, author, text }) => (
          <div key={id}>
            <strong>{author}</strong>
            <p>{text}</p>
          </div>
        ))}
      </section>
    </article>
  );
}

export function Handout({ text, page, countPages }: {
  text: string;
  page: number;
  countPages: (pages: number) => void;
}) {
  const leaf = useHandoutPages(text, page, countPages);
  return (
    <article className="table-scene table-handout">
      <div ref={leaf} data-short={text.length < 110 || undefined}>{text}</div>
    </article>
  );
}
