import { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { EnemyTemplate, Game } from "@/types";
import type { useEncounterPlans } from "./hooks/useEncounterPlans";
import { maxOpponents, resolveMatchups, validEncounter, type EncounterDraft, type EncounterPlan } from "./lib/encounters";

interface Props {
  game: Game | null;
  catalogue: ReturnType<typeof useEncounterPlans>;
  enemies: EnemyTemplate[];
  onPrepare: (planId: string) => void;
  onBestiary: () => void;
}

export function EncounterPlanner({ game, catalogue, enemies, onPrepare, onBestiary }: Props) {
  const { plans, save, busy, error, retry, clear } = catalogue;
  const [editing, setEditing] = useState<{ original: EncounterPlan | null; draft: EncounterDraft } | null>(null);
  const [id, setId] = useState<string>();
  const [query, setQuery] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [detail, setDetail] = useState(false);
  const current = plans?.find(plan => plan.id === id) ?? plans?.[0];
  const active = editing?.draft ?? current;
  const available = enemies.filter(enemy => !enemy.archived);
  const results = available.filter(enemy => enemy.name.toLowerCase().includes(query.trim().toLowerCase()));
  const party = (game?.participantRoster ?? []).filter(pc => pc.characterId);
  const rows = resolveMatchups(active?.slots ?? [], enemies, party);
  const missing = rows.some(row => !row.enemy);
  const ready = game?.status === "active" && !game.combat?.active;
  const canSave = editing && validEncounter(editing.draft) && !missing;

  function open(plan: EncounterPlan | null) {
    clear();
    setQuery("");
    setEditing({ original: plan, draft: plan ?? { title: "", slots: [], notes: "" } });
    setDetail(true);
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
  }

  if (!plans) return <section className="desk-panel desk-empty">
    {error ? <><p role="alert">{error}</p><button type="button" className="btn btn-ghost" onClick={retry}>Try again</button></>
      : <p role="status">Opening encounters…</p>}
  </section>;

  return (
    <div className="cs-encounters desk-panel" data-detail={detail} data-editing={!!editing}>
      <section className="cs-encounter-index">
        <header>
          <p className="eyebrow">{editing ? "Bestiary" : "DM only"}</p>
          <h2>{editing ? "Choose enemies" : "Encounters"}</h2>
        </header>
        {editing && !!available.length && <input className="input" type="search" value={query} aria-label="Find an enemy"
          placeholder="Find an enemy…" onChange={event => setQuery(event.target.value)} />}
        <nav className="desktop-list" aria-label={editing ? "Available enemies" : "Prepared encounters"}>
          {editing ? results.map(enemy => (
            <button key={enemy.id} type="button" disabled={busy || rows.length >= maxOpponents}
              onClick={() => change({ slots: [...editing.draft.slots, { enemyId: enemy.id, targetId: null }] })}>
              <span><strong>{enemy.name}</strong><small>{enemy.maxHp ?? "?"} HP · {enemy.ac ?? "—"} AC · {enemy.initiative} initiative</small></span>
              <span aria-hidden="true">＋</span>
            </button>
          )) : plans.map(plan => (
            <button key={plan.id} type="button" aria-current={current?.id === plan.id ? "true" : undefined}
              onClick={() => { setId(plan.id); setDetail(true); clear(); }}>
              <span><strong>{plan.title}</strong><small>{plan.slots.length === 1 ? "1 enemy" : plan.slots.length + " enemies"}</small></span>
              <span aria-hidden="true">›</span>
            </button>
          ))}
          {editing && !results.length && <p>{query ? "No enemies match." : "Create an enemy in the bestiary to add it here."}</p>}
          {!editing && !plans.length && <p>Choose a group of enemies and save it for a future battle.</p>}
        </nav>
        {editing ? <button type="button" className="game-text-button" onClick={onBestiary}>Open bestiary ›</button>
          : <button type="button" className="btn btn-primary" onClick={() => open(null)}>New encounter</button>}
      </section>
      {active ? (
        <section className="cs-lineup">
          <header>
            {!editing && <button type="button" className="game-text-button cs-plans-back" onClick={() => setDetail(false)}>‹ Encounters</button>}
            {editing ? <label>Encounter name<input className="input" maxLength={100} value={active.title} autoComplete="off"
              onChange={event => change({ title: event.target.value })} disabled={busy} /></label> : <h2>{active.title}</h2>}
          </header>
          <div className="cs-lineup-label">
            <h3>Matchups</h3>
            <span>{rows.length} / {maxOpponents}</span>
          </div>
          <ol className="desktop-list">
            {rows.map(({ enemy, target, targetId }, index) => (
              <li key={index}>
                <strong>{index + 1}. {enemy?.name ?? "Unavailable enemy"}</strong>
                {editing ? <>
                  <select className="input" aria-label={"Opponent for enemy " + (index + 1)} value={targetId ?? ""}
                    disabled={busy || (!party.length && !targetId)} onChange={event => change({
                      slots: active.slots.map((slot, i) => i === index ? { ...slot, targetId: event.target.value || null } : slot),
                    })}>
                    <option value="">Whole party</option>
                    {targetId && !target && <option disabled value={targetId}>Absent Hunter</option>}
                    {party.map(pc => <option key={pc.uid} value={pc.characterId!}>{pc.name}</option>)}
                  </select>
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
            : editing && !party.length ? <p>Open a session with Hunters to assign individual matchups.</p>
            : !editing && !ready && <p>{game?.combat?.active
              ? "Finish the current battle to use this encounter." : "Start or resume a session to use this encounter."}</p>}
          {error && <p role="alert">{error}</p>}
          <footer>
            {editing ? <>
              <button className="game-text-button" type="button" disabled={busy} onClick={() => { setEditing(null); clear(); setDetail(!!current); }}>Cancel</button>
              <button className="btn btn-primary" type="button" disabled={busy || !canSave} onClick={() => void submit()}>
                {busy ? "Saving…" : "Save encounter"}
              </button>
            </> : current && <>
              <button className="game-text-button" type="button" disabled={busy} onClick={() => setDeleting(true)}>Delete</button>
              <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => open(current)}>Edit</button>
              {ready && <button className="btn btn-primary" disabled={busy || missing} type="button"
                onClick={() => onPrepare(current.id)}>Review battle</button>}
            </>}
          </footer>
        </section>
      ) : <section className="cs-plan-empty">
        <svg viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="60" cy="60" r="52" opacity=".45"/><circle cx="60" cy="60" r="46" opacity=".35"/>
          <path d="M20 18l16 5 57 63-7 7-61-59zM18 88l10 10m-5-5 17-17m-10-8 18 18M100 18l-16 5-57 63 7 7 61-59zM102 88 92 98m5-5L80 76m10-8L72 86" />
        </svg>
        <h2>Prepare a battle</h2>
        <p>Plans stay private until you start a battle. The table sees only the combatants you put in play.</p>
      </section>}
      {deleting && current && <ConfirmDialog title="Delete encounter?" description="The enemies and past battles will stay in the campaign."
        confirmLabel="Delete encounter" cancelLabel="Cancel" onCancel={() => setDeleting(false)}
        onConfirm={async () => { setDeleting(false); if (await save(current, null)) setDetail(false); }} />}
    </div>
  );
}
