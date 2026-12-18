import type { FormEvent } from "react";
import type { MonsterInput } from "@/features/campaignDesk/battles/lib/battle";

/** The same bounds as the bestiary, with both stats private by default. */
export function BattleQuickEnemy({ busy, onAdd, onCancel }: {
  busy: boolean;
  onAdd: (enemy: MonsterInput) => void;
  onCancel: () => void;
}) {
  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get("name")).trim();
    if (!name || busy) return;
    onAdd({
      name,
      maxHp: fields.get("hp") ? Number(fields.get("hp")) : null,
      ac: fields.get("ac") ? Number(fields.get("ac")) : null,
      initiative: Number(fields.get("initiative")),
    });
  }

  return <form className="battle-quick" onSubmit={add}>
    <label>Name<input autoFocus className="input" name="name" required maxLength={80} pattern=".*\S.*" /></label>
    <label>Max HP<input className="input" name="hp" type="number" min="1" max="9999" placeholder="?" inputMode="numeric" /></label>
    <label>AC<input className="input" name="ac" type="number" min="0" max="99" placeholder="?" inputMode="numeric" /></label>
    <label>Initiative<input className="input" name="initiative" type="number" min="-99" max="99" defaultValue="10" required /></label>
    <p>HP and AC stay hidden. Leave HP blank to tally damage.</p>
    <div>
      <button type="button" className="game-text-button" onClick={onCancel}>Discard enemy</button>
      <button type="submit" className="btn btn-ghost" disabled={busy}>Add to lineup</button>
    </div>
  </form>;
}
