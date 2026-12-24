import { SessionDialog } from "./SessionDialog";
import { useEffect, useState, type FormEvent } from "react";

import { claimSessionLoot, createSessionLoot, subscribeSessionLoot, type SessionItemDraft } from "@/api/sessionLoot";
import type { Combatant, Game, SessionLoot } from "@/types";
import { RealmSelect } from "@/components/RealmSelect";

export function SessionRequests({
  invitations,
  busy,
  onRespond,
}: {
  invitations: Game[];
  busy: boolean;
  onRespond: (game: Game, action: "accept" | "decline") => Promise<void>;
}) {
  if (invitations.length === 0) return null;
  return (
    <section className="game-switch-requests" aria-labelledby="session-requests-title">
      <h2 id="session-requests-title">Session requests</h2>
      {invitations.map((game) => (
        <article key={game.id}>
          <div>
            <strong>{game.worldName && game.worldName + " · "}{game.title}</strong>
            <span>{game.dmName} invited you.</span>
          </div>
          <div>
            <button data-haptic="success" className="btn btn-primary" type="button" disabled={busy} onClick={() => void onRespond(game, "accept")}>
              Join
            </button>
            <button data-haptic className="game-text-button" type="button" disabled={busy} onClick={() => void onRespond(game, "decline")}>Decline</button>
          </div>
        </article>
      ))}
    </section>
  );
}

export function CreateItemDialog({ gameId, onClose }: { gameId: string; onClose: () => void }) {
  const [category, setCategory] = useState<SessionItemDraft["category"]>("Weapon");
  const [name, setName] = useState("");
  const [carry, setCarry] = useState<SessionItemDraft["carry"]>("Significant");
  const [weight, setWeight] = useState("0");
  const [armorCategory, setArmorCategory] = useState<"Main Armor" | "Add-on Armor">("Main Armor");
  const [acValue, setAcValue] = useState("10");
  const [attackBonus, setAttackBonus] = useState("");
  const [damage, setDamage] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true); setError("");
    try {
      await createSessionLoot(gameId, {
        name: name.trim(), category, carry, weightLb: Math.max(0, Number(weight) || 0), note: note.trim() || undefined,
        armorCategory: category === "Armor" ? armorCategory : undefined,
        acValue: category === "Armor" ? Math.max(0, Number(acValue) || 0) : undefined,
        attackBonus: category === "Weapon" ? attackBonus.trim() || undefined : undefined,
        damage: category === "Weapon" ? damage.trim() || undefined : undefined,
        weaponNotes: category === "Weapon" ? note.trim() || undefined : undefined,
      });
      onClose();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not create the item."); }
    finally { setBusy(false); }
  }

  return <SessionDialog titleId="create-item-title" onClose={onClose} busy={busy}><form className="game-dialog" onSubmit={submit}>
    <header><div><p className="eyebrow">Session item</p><h2 id="create-item-title">Create an item</h2></div><button className="game-dialog-close" type="button" onClick={onClose} aria-label="Close">×</button></header>
    <p className="game-note">Players will see this immediately and one Hunter can take it.</p>
    {error && <div className="game-alert" role="alert">{error}</div>}
    <div className="game-dialog-grid">
      <label className="game-field game-dialog-wide"><span>Name</span><input className="input" value={name} maxLength={100} onChange={(event) => setName(event.target.value)} autoFocus /></label>
      <label className="game-field"><span>Type</span><RealmSelect className="input" value={category} onChange={(event) => setCategory(event.target.value as SessionItemDraft["category"])}><option>Weapon</option><option>Armor</option><option>Gear</option></RealmSelect></label>
      <label className="game-field"><span>Carrying</span><RealmSelect className="input" value={carry} onChange={(event) => setCarry(event.target.value as SessionItemDraft["carry"])}><option>Insignificant</option><option>Significant</option><option>Oversized</option></RealmSelect></label>
      <label className="game-field"><span>Weight (lb)</span><input className="input" type="number" min="0" max="999" step="0.1" value={weight} onChange={(event) => setWeight(event.target.value)} /></label>
      {category === "Armor" && <><label className="game-field"><span>Armor type</span><RealmSelect className="input" value={armorCategory} onChange={(event) => setArmorCategory(event.target.value as typeof armorCategory)}><option>Main Armor</option><option>Add-on Armor</option></RealmSelect></label><label className="game-field"><span>{armorCategory === "Main Armor" ? "Base AC" : "AC bonus"}</span><input className="input" type="number" min="0" max="30" value={acValue} onChange={(event) => setAcValue(event.target.value)} /></label></>}
      {category === "Weapon" && <><label className="game-field"><span>Attack bonus</span><input className="input" value={attackBonus} maxLength={80} onChange={(event) => setAttackBonus(event.target.value)} placeholder="e.g. +1" /></label><label className="game-field"><span>Damage</span><input className="input" value={damage} maxLength={120} onChange={(event) => setDamage(event.target.value)} placeholder="e.g. 1d8 piercing" /></label></>}
      <label className="game-field game-dialog-wide"><span>Notes</span><textarea className="input" value={note} maxLength={1000} onChange={(event) => setNote(event.target.value)} /></label>
    </div>
    <footer><button className="btn btn-ghost" type="button" onClick={onClose}>Cancel</button><button data-haptic="success" className="btn btn-primary" type="submit" disabled={busy || !name.trim()}>{busy ? "Creating…" : "Create item"}</button></footer>
  </form></SessionDialog>;
}

export function SessionLootFeed({ game, characterId, isDm, threats = [] }: { game: Game; characterId?: string | null; isDm: boolean; threats?: Combatant[] }) {
  const [loot, setLoot] = useState<SessionLoot[]>([]);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => subscribeSessionLoot(game.id, setLoot), [game.id]);
  const available = loot.filter((entry) => entry.status === "available");
  const latestThreat = threats.filter((combatant) => combatant.kind === "monster").sort((a, b) => b.createdAt - a.createdAt)[0];
  if (!isDm && available.length === 0 && !message && !latestThreat) return null;
  if (isDm && loot.length === 0) return null;
  const shown = isDm ? loot.slice(0, 5) : available.slice(0, 2);
  const showThreat = Boolean(latestThreat && shown.length === 0 && !message);
  return <section className="game-focus-panel" aria-labelledby="session-items-title"><header><div><p className="eyebrow">{showThreat ? "Encounter" : "Found during play"}</p><h3 id="session-items-title">{isDm ? "Session items" : shown.length > 0 ? "Something was found" : message ? "Item secured" : "A threat appears"}</h3></div>{isDm && <span>{available.length} available</span>}</header>
    {message && <p className="game-success" role="status">{message}</p>}
    {/* The note stays until read; it would otherwise cover the sheet for the rest of the session. */}
    {message && shown.length === 0 && <button type="button" className="game-text-button" onClick={() => setMessage("")}>Got it</button>}
    {shown.length === 0 ? !message && (latestThreat ? <div className="game-threat"><strong>{latestThreat.name}</strong><span>The GM has added this enemy. Details remain hidden until revealed.</span></div> : <p className="game-note">No items created yet.</p>) : <div className="game-loot-list">{shown.map((entry) => <article key={entry.id}><div><strong>{entry.item.name}</strong><span>{entry.item.category} · {entry.item.carry}{entry.item.damage ? ` · ${entry.item.damage}` : ""}</span>{entry.item.note && <small>{entry.item.note}</small>}</div>{isDm ? <span>{entry.status === "claimed" ? `Taken by ${entry.claimedByName || "Hunter"}` : "Available"}</span> : <button data-haptic="success" className="btn btn-primary" type="button" disabled={!characterId || claiming === entry.id} onClick={async () => { if (!characterId) return; setClaiming(entry.id); setMessage(""); try { await claimSessionLoot(game.id, entry.id, characterId); setMessage(`${entry.item.name} was added to your Hunter.`); } catch (reason) { setMessage(reason instanceof Error ? reason.message : "The item could not be taken."); } finally { setClaiming(null); } }}>{claiming === entry.id ? "Taking…" : "Take"}</button>}</article>)}</div>}
  </section>;
}
