import { useState } from "react";
import { useCombatStore } from "@/features/play/store/combatStore";
import type { Combatant, EnemyTemplate, GameParticipant } from "@/types";
import { resolveMatchups, type EncounterPlan, type Matchup, type Opponent } from "@/features/campaignDesk/battles/lib/encounters";
import type { MonsterInput } from "@/features/campaignDesk/battles/lib/battle";
import { BattleQuickEnemy } from "./BattleQuickEnemy";
import { SessionDialog } from "./SessionDialog";
import "@/features/campaignDesk/battles/battle-picker.css";
import { RealmSelect } from "@/components/RealmSelect";

interface Props {
  templates: EnemyTemplate[];
  plans: EncounterPlan[];
  initialPlan: string | null;
  participants: GameParticipant[];
  prepared: Combatant[];
  hunterCount: number;
  replacing: boolean;
  busy: boolean;
  disabled: boolean;
  onStart: (opponents: Opponent[], quick: MonsterInput[]) => Promise<boolean>;
  onClose: () => void;
}

export function StartBattleDialog({
  templates, plans, initialPlan, participants, prepared, hunterCount, replacing, busy, disabled, onStart, onClose,
}: Props) {
  const [planId, setPlanId] = useState(initialPlan ?? "");
  const [extras, setExtras] = useState<Matchup[]>([]);
  const [quick, setQuick] = useState<MonsterInput[]>([]);
  const [writing, setWriting] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const plan = plans.find(entry => entry.id === planId);
  const slots = plan?.slots ?? [];
  const rows = resolveMatchups([...slots, ...extras], templates, participants);
  const staged = prepared.filter(row => row.kind === "monster");
  const included = new Set([...staged.map(row => row.enemyTemplateId), ...slots.map(row => row.enemyId)]);
  const available = templates.filter(template => !template.archived);
  const matches = available.filter(enemy => enemy.name.toLowerCase().includes(query.trim().toLowerCase()));
  const invalid = !!(planId && !plan) || rows.some(row => !row.enemy);
  const enemyCount = staged.length + rows.length + quick.length;
  const canStart = !invalid && !writing && !disabled && !busy && hunterCount + enemyCount > 0;

  function add(id: string) {
    setExtras(current => [...current, { enemyId: id, targetId: null }]);
  }

  async function start() {
    if (!canStart) return;
    if (plan?.isCurrent && !plan.isCurrent()) {
      setError("The selected enemies changed. Return to Delves and review the group again.");
      return;
    }
    setError(null);
    const opponents = rows.map((row, index) => ({ ...(plan?.mapRows?.[index] ? {mapRow:plan.mapRows[index], onLinked:index===0 ? plan.onLinked : undefined} : {}), template: row.enemy!, targetId: row.target ? row.targetId : null, hidden: row.hidden }));
    if (!await onStart(opponents, quick)) setError(useCombatStore.getState().error ?? "Check the party and try again.");
  }

  return (
    <SessionDialog className="battle-modal cs-battle-picker" titleId="start-battle-title"
      descriptionId="start-battle-description" busy={busy} onClose={onClose}>
      <section className="game-dialog game-start-battle">
        <header>
          <div>
            <p className="eyebrow">Battle · GM only</p>
            <h2 id="start-battle-title">{replacing ? "Start a new battle" : "Choose enemies"}</h2>
          </div>
          <button className="game-dialog-close" type="button" onClick={onClose} disabled={busy} aria-label="Close">×</button>
        </header>
        <div className="battle-dialog-body">
          <p id="start-battle-description" className={replacing ? "cs-replacing" : undefined}>
            {replacing ? "The saved battle will move to history. You won’t be able to resume it."
              : "The party joins automatically. Add enemies now or during the battle."}
          </p>
          {(!!plans.length || planId) && <label className="cs-encounter-choice">Prepared encounter
            <RealmSelect className="input" value={planId} disabled={busy}
              onChange={event => { setPlanId(event.target.value); setError(null); }}>
              <option value="">Choose enemies individually</option>
              {planId && !plan && <option disabled value={planId}>Unavailable encounter</option>}
              {plans.map(plan => <option key={plan.id} value={plan.id}>{plan.title}</option>)}
            </RealmSelect>
          </label>}
          <div className="cs-battle-choices">
            <section>
              <h3>{writing ? "Battle-only enemy" : "Bestiary"}</h3>
              {writing ? <BattleQuickEnemy busy={busy} onCancel={() => setWriting(false)}
                onAdd={enemy => { setQuick([...quick, enemy]); setWriting(false); }} /> : <>
                {!!available.length && <input className="input" type="search" aria-label="Find an enemy"
                  placeholder="Find an enemy…" value={query} onChange={event => setQuery(event.target.value)} />}
                <div className="cs-enemy-choices">
                  {matches.map(enemy => {
                    const chosen = extras.some(extra => extra.enemyId === enemy.id);
                    const fixed = included.has(enemy.id);
                    return <label key={enemy.id} className="realm-check">
                      <input data-haptic type="checkbox" checked={fixed || chosen} disabled={busy || fixed}
                        onChange={() => chosen ? setExtras(extras.filter(extra => extra.enemyId !== enemy.id)) : add(enemy.id)} />
                      <span><strong>{enemy.name}</strong>
                        <small>{enemy.maxHp ?? "?"} HP · {enemy.ac ?? "—"} AC · {enemy.initiative} initiative</small>
                      </span>
                    </label>;
                  })}
                  {!matches.length && <p>{available.length ? "No matching enemies." : "No saved enemies yet."}</p>}
                </div>
                <button className="game-text-button" type="button" disabled={busy} onClick={() => setWriting(true)}>
                  + Battle-only enemy
                </button>
              </>}
            </section>
            <section>
              <h3>Lineup</h3>
              <div className="cs-battle-lineup">
                {hunterCount > 0 && <p>{participants.filter(pc => pc.characterId).map(pc => pc.name).join(" · ") || "Hunters ready"}</p>}
                {staged.map(row => <p key={row.id}><strong>{row.name}</strong><small>Prepared</small></p>)}
                {rows.map(({ enemy, target, targetId, hidden }, index) => {
                  const extra = index - slots.length;
                  return <div key={index}>
                    <span><strong>{plan?.mapRows?.[index]?.name ?? enemy?.name ?? "Unavailable enemy"}</strong>
                      <small>{targetId && !target ? "Absent Hunter · faces the party" : "vs. " + (target ?? "Whole party")}
                        {plan?.mapRows?.[index]?.hp != null && " · " + plan.mapRows[index].hp + " HP"}{hidden && " · stats hidden"}</small>
                    </span>
                    {extra >= 0 && <button type="button" aria-label={`Remove enemy ${index + 1}`} disabled={busy}
                      onClick={() => setExtras(extras.filter((_, i) => i !== extra))}>−</button>}
                    {enemy && <button type="button" aria-label={`Add another ${enemy.name} from row ${index + 1}`} disabled={busy}
                      onClick={() => add(enemy.id)}>+</button>}
                  </div>;
                })}
                {quick.map((enemy, index) => <div key={index}>
                  <span><strong>{enemy.name}</strong><small>Battle only · {enemy.maxHp ?? "?"} HP · {enemy.ac ?? "–"} AC · {enemy.initiative} init</small></span>
                  <button type="button" aria-label={`Remove ${enemy.name}`} disabled={busy}
                    onClick={() => setQuick(quick.filter((_, i) => i !== index))}>×</button>
                </div>)}
                {!enemyCount && <p>{hunterCount ? "Hunters only" : "Add an enemy or invite a Hunter to start."}</p>}
                {plan?.notes && <p className="cs-private-plan">GM only · {plan.notes}</p>}
              </div>
            </section>
          </div>
        </div>
        {(invalid || error) && <p role="alert">{invalid ? "This encounter or an enemy is unavailable. Check the lineup before starting." : error}</p>}
        <footer>
          <span aria-live="polite">{hunterCount} Hunter{hunterCount === 1 ? "" : "s"} · {enemyCount} {enemyCount === 1 ? "enemy" : "enemies"}</span>
          <button className="btn btn-ghost" type="button" disabled={busy} onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" type="button" disabled={!canStart} data-haptic="success" onClick={() => void start()}>
            {busy ? "Starting…" : replacing ? "Start new battle" : "Start battle"}
          </button>
        </footer>
      </section>
    </SessionDialog>
  );
}
