import type { PublicFighter, PublicWound } from "../../types";

const wounds: Record<PublicWound, string> = {
  unhurt: "Unhurt", hurt: "Hurt", bloodied: "Bloodied", "near-death": "Near death", down: "Down",
};

/** A Hunter's public artwork, or an emblem for an enemy. */
export function Portrait({ fighter }: { fighter: PublicFighter }) {
  return fighter.look
    ? <i className="table-portrait" aria-hidden="true" style={{ backgroundImage: `url("${fighter.look}")` }} />
    : <i className="table-portrait" data-kind={fighter.kind} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        {fighter.kind === "monster"
          ? <path d="M5 4l2.5 6M10 3l1 6.5M14 3l-1 6.5M19 4l-2.5 6M6 13c1 4 3.5 7 6 7s5-3 6-7c-4 1.5-8 1.5-12 0Z" />
          : <path d="M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM4.5 21c.8-4.2 3.8-7 7.5-7s6.7 2.8 7.5 7" />}
      </svg>
    </i>;
}

/** Public tags: health word, defeat, Not Tonight!, or that HP is hidden. */
function tags(fighter: PublicFighter): { text: string; tone: string }[] {
  const out: { text: string; tone: string }[] = [];
  if (fighter.defeated) out.push({ text: "Defeated", tone: "down" });
  else if (fighter.wound === "down") out.push({ text: "Down", tone: "down" });
  else if (fighter.wound && (fighter.kind === "monster" || fighter.wound !== "hurt" && fighter.wound !== "unhurt")) {
    out.push({ text: wounds[fighter.wound], tone: fighter.wound });
  } else if (fighter.kind === "monster" && !fighter.health) out.push({ text: "HP hidden", tone: "hidden" });
  if (fighter.notTonight && !fighter.defeated) out.push({ text: "Not Tonight! ready", tone: "ready" });
  return out;
}

/** Conditions and tags as chips, on one wrapping line. */
export function StatusLine({ fighter }: { fighter: PublicFighter }) {
  const list = tags(fighter);
  if (!list.length && !fighter.conditions.length) return null;
  return (
    <ul className="table-chips">
      {list.map(tag => <li key={tag.text} data-tone={tag.tone}>{tag.text}</li>)}
      {fighter.conditions.map(({ name, rounds }) => (
        <li key={name} data-tone="condition" title={rounds ? `${name} for ${rounds} rounds` : name}>
          {name}{rounds && <small aria-label={`, round ${rounds}`}>{rounds}r</small>}
        </li>
      ))}
    </ul>
  );
}

export function Fighter({ fighter, current, acted, follow }: {
  fighter: PublicFighter; current: boolean; acted: boolean;
  follow?: (turn: HTMLDivElement | null) => (() => void) | undefined;
}) {
  const { health, madness, ac } = fighter;
  return (
    <div className="table-turn" ref={follow} aria-current={current ? "step" : undefined}
      data-kind={fighter.kind} data-acted={acted || undefined} data-out={fighter.defeated || fighter.wound === "down" || undefined}>
      <span className="table-initiative" aria-label={`Initiative ${fighter.initiative}`}>{fighter.initiative}</span>
      <Portrait fighter={fighter} />
      <div className="table-fighter">
        <strong>{fighter.name}</strong>
        <StatusLine fighter={fighter} />
      </div>
      {(health || madness || ac != null) && <div className="table-vitals">
        {health && <div className="table-health" data-wound={fighter.wound}>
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
      </div>}
    </div>
  );
}

function Gauge({ value, max, temp = 0 }: { value: number; max: number; temp?: number }) {
  const scale = Math.max(1, max, temp ? Math.max(0, value) + temp : 0);
  return <i aria-hidden="true">
    <span style={{ transform: `scaleX(${Math.max(0, Math.min(1, value / scale))})` }} />
    {temp > 0 && <span style={{ transform: `scaleX(${temp / scale})`, left: `${100 * Math.max(0, value) / scale}%` }} />}
  </i>;
}
