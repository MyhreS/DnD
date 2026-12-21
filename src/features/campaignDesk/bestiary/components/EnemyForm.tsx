import { useState, type FormEvent } from "react";
import type { EnemyStats, EnemyTemplate } from "@/types";
import { duplicateName, examples, tacticsLimit, type EnemyLibrary } from "../lib/enemies";
import { LibraryStatus } from "./LibraryStatus";
import { RealmCheckbox } from "@/components/RealmCheckbox";

export type EditChoice =
  | { kind: "new" }
  | { kind: "edit" | "duplicate"; template: EnemyTemplate };

function draft(enemy?: Partial<EnemyStats>, tactics?: string) {
  return {
    name: enemy?.name ?? "",
    maxHp: enemy?.maxHp == null ? "" : String(enemy.maxHp),
    ac: enemy?.ac == null ? "" : String(enemy.ac),
    initiative: String(enemy?.initiative ?? 10),
    note: enemy?.note ?? "",
    revealHp: enemy?.revealHp ?? false,
    revealStats: enemy?.revealStats ?? false,
    tactics: tactics ?? "",
  };
}

const numbers = [
  { key: "maxHp", label: "Max HP", min: 1, max: 9999 },
  { key: "ac", label: "AC", min: 0, max: 99 },
  { key: "initiative", label: "Initiative", min: -99, max: 99 },
] as const;

export function EnemyForm({ choice, library, onSaved, onCancel }: {
  choice: EditChoice;
  library: EnemyLibrary;
  onSaved: (item: EnemyTemplate) => void;
  onCancel: () => void;
}) {
  const [fields, setFields] = useState(() => {
    if (choice.kind === "new") return draft();
    const enemy = choice.template;
    const initial = draft(enemy, library.tactics.get(enemy.id));
    if (choice.kind === "duplicate") initial.name = duplicateName(enemy.name, library.templates);
    return initial;
  });
  const [customized, setCustomized] = useState(false);
  const [replacement, setReplacement] = useState<typeof examples[number] | null>(null);
  const [attempted, setAttempted] = useState(false);
  const { busy } = library;
  const lost = choice.kind === "edit" && !library.templates.some((item) => item.id === choice.template.id);
  const canSave = !busy && !lost && !library.failed && !library.loading && !!fields.name.trim();

  function change(patch: Partial<typeof fields>) {
    setCustomized(true);
    setReplacement(null);
    setFields({ ...fields, ...patch });
  }

  function applyExample(item: typeof examples[number]) {
    setFields(!customized && fields.name === item.name ? draft() : draft(item, item.tactics));
    setCustomized(false);
    setReplacement(null);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!canSave) return;
    setAttempted(true);
    const stats: EnemyStats = {
      name: fields.name.trim(),
      maxHp: fields.maxHp === "" ? null : Number(fields.maxHp),
      initiative: Number(fields.initiative),
      ac: fields.ac === "" ? null : Number(fields.ac),
      note: fields.note.trim() || null,
      revealHp: fields.revealHp,
      revealStats: fields.revealStats,
    };
    const tactics = fields.tactics.trim() || null;
    if (choice.kind === "edit") {
      if (await library.update(choice.template, stats, tactics)) onSaved(choice.template);
    } else {
      const saved = await library.create(stats, tactics);
      if (saved) onSaved(saved);
    }
  }

  return (
    <form className="desk-panel bestiary-form" onSubmit={save} autoComplete="off" aria-labelledby="bestiary-edit">
      <header className="bestiary-title">
        <h2 id="bestiary-edit">{choice.kind === "edit" ? "Edit enemy" : choice.kind === "duplicate" ? "Duplicate enemy" : "New enemy"}</h2>
        {choice.kind === "new" && (replacement ? (
          <div className="bestiary-examples" role="group" aria-label="Replace draft">
            <span>Replace this draft?</span>
            <button type="button" className="game-text-button" disabled={busy} onClick={() => setReplacement(null)}>Keep draft</button>
            <button type="button" className="game-text-button" disabled={busy} onClick={() => applyExample(replacement)}>Use {replacement.name}</button>
          </div>
        ) : (
          <div className="bestiary-examples" role="group" aria-label="Optional examples">
            <span>Try an example</span>
            {examples.map((item) => (
              <button type="button" className="game-text-button" key={item.name} disabled={busy}
                aria-pressed={!customized && fields.name === item.name}
                onClick={() => customized ? setReplacement(item) : applyExample(item)}>
                {item.name}
              </button>
            ))}
          </div>
        ))}
      </header>
      <div className="bestiary-fields">
        <label>Name
          <input className="input" required maxLength={80} autoFocus value={fields.name} disabled={busy}
            onChange={(event) => change({ name: event.target.value })} />
        </label>
        <div className="bestiary-numbers">
          {numbers.map(({ key, label, min, max }) => (
            <label key={key}>{label}
              <input className="input" type="number" min={min} max={max} required={key === "initiative"}
                value={fields[key]} placeholder={key === "maxHp" ? "e.g. 45, or blank" : key === "ac" ? "e.g. 14" : "e.g. 10"}
                title={key === "maxHp" ? "Leave blank to tally damage instead" : undefined} disabled={busy}
                onChange={(event) => change({ [key]: event.target.value })} />
            </label>
          ))}
        </div>
        <div className="bestiary-note">
          <label htmlFor="bestiary-note">Battle note</label>
          <textarea className="input" id="bestiary-note" value={fields.note} maxLength={240} disabled={busy}
            placeholder="Attacks, damage or effects on the combatant"
            onChange={(event) => change({ note: event.target.value })} />
        </div>
        <div className="bestiary-reveal">
          <RealmCheckbox disabled={busy} checked={fields.revealHp}
            onChange={(event) => change({ revealHp: event.target.checked })}>
            {fields.maxHp === "" ? "Show damage tally to players" : "Show exact HP to players"}
          </RealmCheckbox>
          <RealmCheckbox disabled={busy} checked={fields.revealStats}
            onChange={(event) => change({ revealStats: event.target.checked })}>
            Show AC to players
          </RealmCheckbox>
        </div>
      </div>
      <div className="bestiary-tactics">
        <label htmlFor="bestiary-tactics">DM tactics</label>
        <p id="bestiary-private">Private to you. Never copied to a combatant or the session screen.</p>
        <textarea className="input" id="bestiary-tactics" aria-describedby="bestiary-private" maxLength={tacticsLimit}
          placeholder="Ambushes, weaknesses, phase changes or when to flee…"
          value={fields.tactics} disabled={busy} onChange={(event) => change({ tactics: event.target.value })} />
        <small>{fields.tactics.length} / {tacticsLimit}</small>
      </div>
      <footer className="bestiary-actions">
        <LibraryStatus library={library} attempted={attempted}>
          {lost && <p role="alert">This enemy is no longer available.</p>}
        </LibraryStatus>
        <button type="button" className="game-text-button" disabled={busy} onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" type="submit" disabled={!canSave}>
          {busy ? "Saving…" : "Save enemy"}
        </button>
      </footer>
    </form>
  );
}
