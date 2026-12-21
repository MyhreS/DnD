import type { CSSProperties } from "react";
import type { PublicBattle } from "../../types";
import { useHandoutPages } from "../hooks/useSessionScreenLayout";

export function Battle({ battle }: { battle: PublicBattle }) {
  // Observe in the presentation window. An observer created by the workshop
  // misses a resize or rotation when only the session screen changes size.
  function followCurrent(turn: HTMLDivElement | null) {
    const list = turn?.closest("section");
    const screenWindow = list?.ownerDocument.defaultView;
    if (!turn || !list || !screenWindow) return;
    const center = () => {
      list.scrollTop = turn.offsetTop - Math.max(0, (list.clientHeight - turn.offsetHeight) / 2);
    };
    center();
    const observer = new screenWindow.ResizeObserver(center);
    observer.observe(list);
    observer.observe(turn);
    return () => observer.disconnect();
  }

  const current = battle.rows[battle.activeIndex];
  const next = battle.rows.length > 1 ? battle.rows[(battle.activeIndex + 1) % battle.rows.length] : null;
  return (
    <article className="table-scene table-battle" data-many={battle.rows.length > 8 || undefined}
      data-dense={battle.rows.length > 18 || undefined}
      style={{ "--turns": battle.rows.length, "--half": Math.ceil(battle.rows.length / 2) } as CSSProperties}>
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
              <div className="table-fighter">
                <strong>{row.name}</strong>
                {row.conditions.length > 0 && <small>{row.conditions.join(" · ")}</small>}
              </div>
              {(row.health || row.madness || row.ac != null) && <Vitals row={row} />}
            </div>
          ))}
        </section>
      </div>
    </article>
  );
}

function Vitals({ row: { health, madness, ac } }: { row: PublicBattle["rows"][number] }) {
  return (
    <div className="table-vitals">
      {health && <div className="table-health">
        {health.current !== null && health.max !== null ? <>
          <span>{health.current} / {health.max} HP</span>
          <Gauge value={health.current} max={health.max} temp={health.temp} />
        </> : health.damage !== null && <span>{health.damage} damage</span>}
        {health.temp > 0 && <em>+{health.temp} temp</em>}
      </div>}
      {madness && <div className="table-madness">
        <span>{madness.value} / {madness.max ?? "–"} Madness</span>
        {madness.max !== null && <Gauge value={madness.value} max={madness.max} />}
        {madness.insane && <em>Insane</em>}
      </div>}
      {ac != null && <span className="table-ac">{ac} AC</span>}
    </div>
  );
}

function Gauge({ value, max, temp = 0 }: { value: number; max: number; temp?: number }) {
  const scale = Math.max(1, max, temp ? Math.max(0, value) + temp : 0);
  return <i aria-hidden="true">
    <span style={{ width: Math.max(0, Math.min(100, 100 * value / scale)) + "%" }} />
    {temp > 0 && <span style={{ width: 100 * temp / scale + "%" }} />}
  </i>;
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
