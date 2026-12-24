import { useRef, useState } from "react";
import { conditionName } from "@/data/conditions";
import { isPreviewActive } from "@/dev/preview";
import { followBattleTurn } from "@/features/game/lib/followBattleTurn";
import { useAuthStore } from "@/features/auth/store/authStore";
import type { Combatant, Game } from "@/types";
import { BattleEmblem } from "@/features/game/components/BattleEmblem";
import { DeskChoice } from "../DeskChoice";
import { useBattleHistory } from "./hooks/useBattleHistory";
import { initiativeOrder, type BattleRecord } from "./lib/battle";
import "./battle-history.css";

interface Props { game: Game; preview: boolean }

export function BattleHistory({ game, preview }: Props) {
  const uid = useAuthStore(state => state.user?.uid);
  const [attempt, setAttempt] = useState(0);
  const synthetic = preview || Boolean(isPreviewActive());
  if (!synthetic && (!uid || game.dmUid !== uid)) return null;
  return (
    <HistoryView key={`${game.id}:${uid}:${synthetic}:${attempt}`} game={game}
      preview={synthetic} retry={() => setAttempt(value => value + 1)} />
  );
}

function HistoryView({ game, preview, retry }: Props & { retry: () => void }) {
  const { records, failed } = useBattleHistory(game, preview);
  const [chosen, setChosen] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const root = useRef<HTMLElement>(null);
  if (failed || !records?.length) {
    return (
      <section ref={root} className="cs-history-empty desk-panel">
        <p className="eyebrow" title={game.title}>{game.title}</p>
        <h2>Battle history</h2>
        {failed ? (
          <>
            <p role="alert">Couldn’t load this session’s battles. Check your connection and try again.</p>
            <button type="button" className="btn btn-ghost" onClick={retry}>Try again</button>
          </>
        ) : (
          <p role="status">{!records ? "Loading battles…" : game.status === "ended"
            ? "No battles were recorded in this session."
            : "No battles recorded yet."}</p>
        )}
      </section>
    );
  }

  const index = Math.max(0, records.findIndex(record => record.id === chosen));
  const selected = records[index];

  function choose(id: string | null) {
    if (id) setChosen(id);
    setReading(Boolean(id));
    if (window.matchMedia("(min-width: 980px)").matches) return;
    requestAnimationFrame(() => {
      const target = root.current?.querySelector<HTMLElement>(id ? ".cs-history-back" : '[aria-pressed="true"]');
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "nearest" });
    });
  }

  return (
    <section ref={root} className="cs-history" aria-label="Battle history" data-detail={reading}>
      <div className="cs-history-index desk-panel">
        <header>
          <p className="eyebrow" title={game.title}>{game.title}</p>
          <h2>Battle history</h2>
        </header>
        <nav className="desktop-list desk-choices" aria-label="Battles in this session">
          {records.map((record, i) => {
            const enemies = initiativeOrder(record.combatants, record.combat).filter(row => row.kind === "monster");
            const state = game.status === "active" && record.combat.active ? "Live" : i === 0 && !record.archivedAt ? "Latest" : "Archived";
            const lead = enemies[0]?.name ?? (record.combatants.length ? "Hunters" : "No combatants");
            const title = "Battle " + (records.length - i);
            const caption = record.combat.round > 0 ? state + " · Round " + record.combat.round : state;
            const detail = lead + (enemies.length > 1 ? " + " + (enemies.length - 1) : "");
            return (
              <DeskChoice key={record.id} title={title} art={<BattleEmblem />} caption={caption} detail={detail}
                aria-label={"View " + title} aria-description={caption + " · " + detail}
                aria-pressed={selected.id === record.id} onClick={() => choose(record.id)} />
            );
          })}
        </nav>
      </div>
      <div className="cs-history-detail desk-panel">
        <button className="cs-history-back game-text-button" type="button" onClick={() => choose(null)}>
          <span aria-hidden="true">‹</span> All battles
        </button>
        <BattleReport key={selected.id} record={selected} number={records.length - index} latest={index === 0} />
      </div>
    </section>
  );
}

function BattleReport({ record, number, latest }: { record: BattleRecord; number: number; latest: boolean }) {
  const { combat, combatants } = record;
  const turn = combatants.find(row => row.id === combat.turnId);
  const order = initiativeOrder(combatants, combat);
  const archived = record.archivedAt > 0 && Number.isFinite(new Date(record.archivedAt).valueOf());
  return (
    <>
      <header aria-live="polite">
        <div>
          <p className="eyebrow">Battle {number}{combat.active ? " · Live" : ""}</p>
          <h3>{combat.round > 0 ? `Round ${combat.round}` : "Initiative"}</h3>
          <small>{combatants.length} combatant{combatants.length === 1 ? "" : "s"}</small>
        </div>
        {turn && <p className="cs-history-turn">{combat.active ? "Current turn" : "Last turn"}<strong title={turn.name}>{turn.name}</strong></p>}
      </header>
      {order.length ? (
        <ol className="cs-history-order desktop-list" tabIndex={0} aria-label="Initiative order">
          {order.map(row => (
            <CombatantRow key={row.id} row={row} active={row.id === turn?.id}
              target={row.targetId ? order.find(pc => pc.characterId === row.targetId)?.name : undefined} />
          ))}
        </ol>
      ) : <p className="cs-history-note">No combatants recorded.</p>}
      <footer>{archived
        ? `Archived ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(record.archivedAt)}`
        : combat.active ? "Live battle" : latest ? "Latest battle" : "Archived battle"} · GM only</footer>
    </>
  );
}

function CombatantRow({ row, active, target }: { row: Combatant; active: boolean; target?: string }) {
  const labels = row.conditions.map(id => {
    const since = row.conditionSince?.[id];
    const label = conditionName(id);
    return since ? `${label} since round ${since}` : label;
  });
  const kind = row.kind === "monster" ? "Enemy" : "Hunter";
  if (row.defeated) labels.unshift("Defeated");
  if (row.tempHp) labels.push(`${row.tempHp} temporary HP`);
  return (
    <li aria-current={active ? "step" : undefined} ref={active ? followBattleTurn : undefined}>
      <div>
        <strong>{row.name}</strong>
        <p>{[kind, ...labels].join(" · ")}{target && <span className="battle-target">vs. {target}</span>}</p>
      </div>
      <dl>
        <div><dt>Initiative</dt><dd>{row.initiative}</dd></div>
        {row.maxHp != null && <div><dt>HP</dt><dd>{row.currentHp ?? row.maxHp} / {row.maxHp}</dd></div>}
        {row.maxHp == null && row.damageTaken != null && <div><dt>Damage</dt><dd>{row.damageTaken}</dd></div>}
        {row.ac != null && <div className="cs-history-ac"><dt>AC</dt><dd>{row.ac}</dd></div>}
      </dl>
      {row.note && <p className="cs-history-note"><span>GM note</span> {row.note}</p>}
    </li>
  );
}
