import { useState } from "react";
import { participantInitiative, encounterCombatants } from "@/features/game/lib/combatPresentation";
import { useCombatStore, useSessionCombatants } from "@/features/play/store/combatStore";
import type { Game, HunterCard } from "@/types";
import type { CampaignScope } from "../types";
import type { JournalEntry } from "../journal/lib/entries";
import { d20, groupOrder, type RestRolls } from "./lib/restOrder";
import { RealmSelect } from "@/components/RealmSelect";

const title = "Initiative after rest";
const valid = (n: number) => Number.isInteger(n) && Math.abs(n) <= 99;
const seq = (n: number) => Array.from({ length: Math.max(2, n) }, (_, i) => i + 1);
export function RestInitiative({ cards, game, rolls, set, show, scope, saved, audience }: {
  cards: HunterCard[]; game: Game | null; rolls: RestRolls | null; set: (r: RestRolls | null) => void;
  show: (text: string) => void; scope: CampaignScope; saved: Map<string, JournalEntry>; audience: string;
}) {
  const [notice, report] = useState("");
  const [busy, wait] = useState(false);
  const [foes, assign] = useState<RestRolls>({});
  const [pending, draft] = useState<Record<string, string>>({});
  const active = game?.combat?.active ? game : null;
  const rows = useSessionCombatants(active?.id ?? null);
  const enemies = active?.combat ? encounterCombatants(rows ?? [], active.combat).filter(r => r.kind === "monster") : [];
  const players = cards.map(c => ({ id: c.id, name: c.name, mod: participantInitiative(c) }));
  const manual = (id: string) => pending[id]?.trim() ? Number(pending[id]) : NaN;
  const checkpoint = [...saved.values()].filter(e => e.kind === "note" && e.title === title).sort((a,b) => b.createdAt - a.createdAt)[0];
  function commit(next: RestRolls | null) { set(next); draft({}); report(""); }
  function roll() {
    commit(Object.fromEntries(players.map(p => [p.id, { group: rolls?.[p.id]?.group ?? 1, total: d20() + p.mod }])));
  }
  async function save() {
    if (!rolls) return;
    wait(true);
    try {
      const { addJournalEntries } = await import("@/api/campaignJournal");
      await addJournalEntries(scope, [{ title, id: crypto.randomUUID().replaceAll("-", "").slice(0,20), kind: "note",
        createdAt: 0, updatedAt: 0, pinned: false, handout: "",
        notes: players.map(p => [rolls[p.id].total, rolls[p.id].group, p.name.replace(/[\r\n]/g, " ")].join(" · ")).join("\n") }]);
      report("Saved to your private journal.");
    } catch { report("Could not save the order. Your rolls are still here."); }
    finally { wait(false); }
  }
  function restore(entry: JournalEntry) {
    const restored: RestRolls = {};
    for (const line of entry.notes.split("\n")) {
      const [value, group, ...name] = line.split(" · ");
      const match = players.filter(p => p.name === name.join(" · "));
      if (match.length !== 1 || !valid(+value) || !seq(players.length).includes(+group)) return report("Check the saved names and rolls.");
      restored[match[0].id] = { total: +value, group: +group };
    }
    if (!players.every(p => restored[p.id])) return report("The party changed. Enter the missing totals by hand.");
    commit(restored);
  }
  const present = players.filter(p => rolls?.[p.id] && valid(rolls[p.id].total));
  const blocks = groupOrder([
    ...present.map(p => ({ id: p.id, name: p.name, total: rolls![p.id].total, hunter: true, key: "Hunters " + rolls![p.id].group })),
    ...enemies.map(e => ({ id: e.id, name: e.name, base: e.baseStats?.initiative, total: foes[e.id]?.total ?? e.initiative, hunter: false, key: "Enemy group " + (foes[e.id]?.group ?? 1) })),
  ]);
  async function arrange() {
    if (!active?.combat || !rows) return;
    const live = encounterCombatants(rows, active.combat);
    const input = live.map(r => {
      const hunter = r.kind === "pc";
      const pick = hunter ? rolls?.[r.characterId ?? ""] : foes[r.id];
      return { id: r.id, base: r.baseStats?.initiative, hunter, key: (hunter ? "P" : "E") + (pick?.group ?? 1), total: pick?.total ?? r.initiative };
    });
    const order = groupOrder(input).flatMap(g => g.members.map(m => m.id));
    report(await useCombatStore.getState().reorder(active, order)
      ? "Order updated. The current turn stays in place." : "The battle changed. Check the order again.");
  }
  return <section className="rest-order desk-panel" aria-label="Rest initiative">
    <h2>Initiative after rest</h2>
    <p>Roll once or enter final totals. Each group stays together. Hunters win tied groups. New battles roll each library enemy once, with all enemies together until you split them here. Quick enemies use the total you enter.</p>
    <div className="rest-actions">
      <button type="button" className="btn btn-primary" disabled={!players.length || !!active} onClick={roll}>Roll after rest</button>
      {checkpoint && <button type="button" className="btn" onClick={() => restore(checkpoint)}>Load last rest</button>}
      {rolls && <button type="button" className="btn" onClick={() => commit(null)}>Use normal initiative</button>}
    </div>
    {!players.length && <p>Join a Hunter to this campaign to begin.</p>}
    {players.map(p => <div className="rest-line" key={p.id}>
      <label>{p.name} ({p.mod >= 0 ? "+" : ""}{p.mod})</label>
      <input type="number" className="input" aria-label={p.name + " total"} min={-99} max={99} placeholder="Total"
        value={pending[p.id] ?? rolls?.[p.id]?.total ?? ""} onChange={e => {
          const v = e.currentTarget.value;
          const next = { ...rolls };
          if (v && valid(+v)) next[p.id] = { group: rolls?.[p.id]?.group ?? 1, total: +v };
          else delete next[p.id];
          set(Object.keys(next).length ? next : null);
          draft({ ...pending, [p.id]: v }); report("");
        }} />
      <RealmSelect className="input" aria-label={p.name + " party"} disabled={!rolls?.[p.id]} value={rolls?.[p.id]?.group ?? 1}
        onChange={e => { set({ ...rolls, [p.id]: { total: manual(p.id) || rolls![p.id].total, group: +e.target.value } }); report(""); }}>
        {seq(players.length).map(i => <option key={i} value={i}>Party {i}</option>)}
      </RealmSelect>
    </div>)}
    {rolls && present.length !== players.length && <p role="alert">Enter all Hunter totals to carry the order into battle.</p>}
    {rolls && present.length === players.length && <div className="rest-actions">
      {!scope.preview && <button type="button" className="btn" disabled={busy} onClick={() => void save()}>Save rest to journal</button>}
      <button type="button" className="btn" onClick={() => show(blocks.map(g => g.key + "   ·   " + g.high + "\n" +
        (g.hunter ? g.members.map(m => m.name + "   " + m.total).join("\n") : "")).join("\n").trim())}>Show order to players</button>
      <small>{audience} · Only Hunter names, totals and enemy group scores.</small>
    </div>}
    {!!enemies.length && <>
      <button type="button" className="btn" onClick={() => assign(Object.fromEntries(enemies.map(e =>
        [e.id, { group: foes[e.id]?.group ?? 1, total: d20() + (e.baseStats?.initiative ?? e.initiative) }])))}>Roll all foes</button>
      <h3>Enemy groups</h3>
      <p>Put reinforcements in a new group. Roll their initiative here, then apply the order. Rolls here affect turn order only.</p>
      {enemies.map(e => {
        const n = foes[e.id]?.group ?? 1;
        const value = foes[e.id]?.total ?? e.initiative;
        return <div className="rest-line" key={e.id}>
          <span>{e.name} · {value}</span>
          <button type="button" className="btn" aria-label={"Roll for " + e.name} onClick={() => assign({ ...foes, [e.id]: { group: n, total: d20() + (e.baseStats?.initiative ?? 0) } })}>Roll</button>
          <RealmSelect className="input" aria-label={e.name + " group"} value={n} onChange={ev => assign({ ...foes, [e.id]: { group: +ev.target.value, total: value } })}>
            {seq(enemies.length).map(i => <option key={i} value={i}>Foes {i}</option>)}
          </RealmSelect></div>;
      })}
      <button className="btn" type="button" onClick={() => void arrange()}>Apply to live turn order</button>
    </>}
    {blocks.map(g => <div key={g.key} className="rest-block"><strong>{g.key} · Beat {g.high}</strong>
      <span>{g.members.map(m => m.name + "  " + m.total).join("  /  ")}</span></div>)}
    <p role="status">{notice}</p>
  </section>;
}
