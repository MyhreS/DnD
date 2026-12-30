import { useRef, useState } from "react";
import { BattleEmblem } from "@/features/game/components/BattleEmblem";
import { DeskChoice } from "../DeskChoice";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { EnemyTemplate, Game } from "@/types";
import type { useEncounterPlans } from "./hooks/useEncounterPlans";
import { maxOpponents, resolveMatchups, validEncounter, type EncounterDraft, type EncounterPlan } from "./lib/encounters";
import { RealmSelect } from "@/components/RealmSelect";
import { RealmCheckbox } from "@/components/RealmCheckbox";
import { EncounterStart, type TableActions } from "./EncounterStart";

interface Props {
  game: Game | null;
  catalogue: ReturnType<typeof useEncounterPlans>;
  enemies: EnemyTemplate[];
  onPrepare: (planId: string) => void;
  onBestiary: () => void;
  table: TableActions;
}

export function EncounterPlanner({ game, catalogue, enemies, onPrepare, onBestiary, table }: Props) {
  const { plans, save, busy, error, retry, clear } = catalogue;
  const [editing, setEditing] = useState<{ original: EncounterPlan | null; draft: EncounterDraft } | null>(null);
  const [id, setId] = useState<string>();
  const [query, setQuery] = useState("");
  const [deleting, setDeleting] = useState<EncounterPlan | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const [detail, setDetail] = useState(false);
  const current = plans?.find(plan => plan.id === id) ?? plans?.[0];
  const active = editing?.draft ?? current;
  const available = enemies.filter(enemy => !enemy.archived);
  const names = new Map(available.map(enemy => [enemy.id, enemy.name]));
  const results = available.filter(enemy => enemy.name.toLowerCase().includes(query.trim().toLowerCase()));
  const party = (game?.participantRoster ?? []).filter(pc => pc.characterId);
  const rows = resolveMatchups(active?.slots ?? [], enemies, party);
  const missing = rows.some(row => !row.enemy);
  const live = game?.status === "active";
  const fighting = live && !!game.combat?.active;
  const canSave = editing && validEncounter(editing.draft) && !missing;

  function choose(plan: EncounterPlan | null) {
    clear();
    if (plan) setId(plan.id);
    setDetail(!!plan);
    if (window.matchMedia("(min-width: 980px)").matches) return;
    requestAnimationFrame(() => {
      const target = root.current?.querySelector<HTMLElement>(plan ? ".cs-plans-back" : ".desk-choice-slot[aria-current]");
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "nearest" });
    });
  }

  function open(plan: EncounterPlan | null) {
    clear();
    setQuery("");
    if (plan) setId(plan.id);
    setEditing({ original: plan, draft: plan ?? { title: "", slots: [], notes: "" } });
  }

  function change(patch: Partial<EncounterDraft>) {
    if (editing) setEditing({ ...editing, draft: { ...editing.draft, ...patch } });
  }

  async function submit() {
    if (!editing || !canSave) return;
    const saved = await save(editing.original, editing.draft);
    if (!saved) return;
    setId(saved);
    setEditing(null);
    setDetail(true);
  }

  if (!plans) return <section className="desk-panel desk-empty">
    {error ? <><p role="alert">{error}</p><button type="button" className="btn btn-ghost" onClick={retry}>Try again</button></>
      : <p role="status">Opening encounters…</p>}
  </section>;

  return (
    <div ref={root} className="cs-encounters desk-panel" data-detail={detail || !!editing} data-editing={!!editing}>
      <section className="cs-encounter-index">
        <header>
          <p className="eyebrow">{editing ? "Bestiary" : "GM only"}</p>
          <h2>{editing ? "Choose enemies" : "Encounters"}</h2>
        </header>
        {editing && !!available.length && <input className="input" type="search" value={query} aria-label="Find an enemy"
          placeholder="Find an enemy…" onChange={event => setQuery(event.target.value)} />}
        <nav className={editing ? "desktop-list cs-enemy-list" : "desktop-list desk-choices"} aria-label={editing ? "Available enemies" : "Prepared encounters"}>
          {editing ? results.map(enemy => (
            <button key={enemy.id} type="button" disabled={busy || rows.length >= maxOpponents}
              onClick={() => change({ slots: [...editing.draft.slots, { enemyId: enemy.id, targetId: null }] })}>
              <span><strong>{enemy.name}</strong><small>{enemy.maxHp ?? "?"} HP · {enemy.ac ?? "—"} AC · {enemy.initiative} initiative</small></span>
              <span aria-hidden="true">＋</span>
            </button>
          )) : plans.map(plan => {
            const selected = current?.id === plan.id;
            const foes = plan.slots.map(slot => names.get(slot.enemyId));
            const count = plan.slots.length === 1 ? "1 enemy" : plan.slots.length + " enemies";
            const detail = foes.includes(undefined) ? "Unavailable enemy" : [...new Set(foes)].join(" · ");
            return (
              <DeskChoice key={plan.id} title={plan.title} art={<BattleEmblem />} caption={count} detail={detail}
                aria-label={"Open " + plan.title} aria-description={count + " · " + detail}
                aria-current={selected ? "true" : undefined} onClick={() => choose(plan)}>
                {fighting ? <button type="button" className="cs-card-start" aria-label={"Go to battle, " + plan.title}
                  title="A battle is in progress" onClick={table.onGoToBattle}>Go to battle</button>
                  : <button type="button" className="cs-card-start" disabled={!live || busy || table.busy || foes.includes(undefined)}
                    aria-label={"Start battle, " + plan.title}
                    aria-description={live ? "Review the lineup, then start" : "Start a session first"}
                    title={live ? "Review the lineup, then start" : "Start a session first"}
                    onClick={() => { setId(plan.id); onPrepare(plan.id); }}>Start</button>}
                <button type="button" disabled={busy} aria-label={selected ? "Edit" : "Edit " + plan.title}
                  aria-description={plan.title} onClick={() => open(plan)}>Edit</button>
                <button type="button" disabled={busy} aria-label={selected ? "Delete" : "Delete " + plan.title}
                  aria-description={plan.title} onClick={() => setDeleting(plan)}>Delete</button>
              </DeskChoice>
            );
          })}
          {editing && !results.length && <p>{query ? "No enemies match." : "Create an enemy in the bestiary to add it here."}</p>}
          {!editing && !plans.length && <p>Choose a group of enemies and save it for a future battle.</p>}
        </nav>
        {!editing && !detail && error && <p role="alert">{error}</p>}
        {editing ? <button type="button" className="game-text-button" onClick={onBestiary}>Open bestiary ›</button>
          : <button type="button" className="btn btn-primary" onClick={() => open(null)}>New encounter</button>}
      </section>
      {active ? (
        <section className="cs-lineup">
          <header>
            {!editing && <button type="button" className="game-text-button cs-plans-back" onClick={() => choose(null)}>‹ Encounters</button>}
            {editing ? <label>Encounter name<input className="input" maxLength={100} value={active.title} autoComplete="off"
              onChange={event => change({ title: event.target.value })} disabled={busy} /></label> : <h2>{active.title}</h2>}
          </header>
          <div className="cs-lineup-label">
            <h3>Matchups</h3>
            <span>{rows.length} / {maxOpponents}</span>
          </div>
          <ol className="desktop-list">
            {rows.map(({ enemy, target, targetId, hidden }, index) => (
              <li key={index}>
                <strong>{index + 1}. {enemy?.name ?? "Unavailable enemy"}
                  {!editing && hidden && <small className="cs-stats-hidden">Stats hidden</small>}</strong>
                {editing ? <>
                  <RealmSelect className="input" aria-label={"Opponent for enemy " + (index + 1)} value={targetId ?? ""}
                    disabled={busy || (!party.length && !targetId)} onChange={event => change({
                      slots: active.slots.map((slot, i) => i === index ? { ...slot, targetId: event.target.value || null } : slot),
                    })}>
                    <option value="">Whole party</option>
                    {targetId && !target && <option disabled value={targetId}>Absent Hunter</option>}
                    {party.map(pc => <option key={pc.uid} value={pc.characterId!}>{pc.name}</option>)}
                  </RealmSelect>
                  <RealmCheckbox className="cs-hide-stats" checked={hidden} disabled={busy}
                    aria-label={"Hide HP and AC of enemy " + (index + 1) + " from players"}
                    title="Players see only the name and conditions" onChange={event => change({
                      slots: active.slots.map((slot, i) => i === index ? { ...slot, hidden: event.target.checked } : slot),
                    })}>Hide stats</RealmCheckbox>
                  <button className="game-text-button" type="button" disabled={busy} aria-label={"Remove enemy " + (index + 1)}
                    onClick={() => change({ slots: active.slots.filter((_, i) => i !== index) })}>×</button>
                </> : <span>vs. {target ?? (targetId ? "Absent Hunter" : "Whole party")}</span>}
              </li>
            ))}
            {!rows.length && <li>Choose an enemy for each place in the encounter. Pick it again to add another.</li>}
          </ol>
          {editing ? <label>Private notes<textarea className="input" rows={3} maxLength={4000} value={active.notes}
            onChange={event => change({ notes: event.target.value })} disabled={busy} placeholder="Timing, reinforcements, terrain…" /></label>
            : active.notes && <p className="cs-plan-notes desktop-list">{active.notes}</p>}
          {missing ? <p role="alert">Restore archived enemies or remove them from this plan.</p>
            : editing && !party.length && <p>Open a session with Hunters to assign individual matchups.</p>}
          {(editing || detail) && error && <p role="alert">{error}</p>}
          <footer>
            {editing ? <>
              <button className="game-text-button" type="button" disabled={busy} onClick={() => { setEditing(null); clear(); }}>Cancel</button>
              <button className="btn btn-primary" type="button" disabled={busy || !canSave} onClick={() => void submit()}>
                {busy ? "Saving…" : "Save encounter"}
              </button>
            </> : current && <>
              <button className="game-text-button cs-detail-action" type="button" disabled={busy} onClick={() => setDeleting(current)}>Delete</button>
              <button className="btn btn-ghost cs-detail-action" type="button" disabled={busy} onClick={() => open(current)}>Edit</button>
            </>}
          </footer>
          {!editing && current && <EncounterStart game={game} title={current.title} blocked={busy || missing}
            onStart={() => onPrepare(current.id)} {...table} />}
        </section>
      ) : <section className="cs-plan-empty">
        <BattleEmblem />
        <h2>Prepare a battle</h2>
        <p>Build a lineup from the bestiary and assign opponents. Only you see the matchups and notes.</p>
      </section>}
      {deleting && <ConfirmDialog title="Delete encounter?"
        description={`Remove “${deleting.title}”? This removes the plan from all your campaigns. Enemies and past battles are kept.`}
        confirmLabel="Delete encounter" cancelLabel="Cancel" onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          setDeleting(null);
          if (await save(deleting, null) && deleting.id === current?.id) setDetail(false);
        }} />}
    </div>
  );
}
