import { armorClassFor, maxAddonPieces, withClassAbilityBonuses } from "@/lib/character";
import { itemFor } from "@/lib/customItems";
import { computeSlots } from "@/lib/slots";
import { automationFor } from "../../lib/characterAutomation";
import { equipmentPatch, type EquipmentChange } from "../../lib/equipmentChanges";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";

function direction(a: string, b: string, invert = false) {
  const difference = (parseFloat(b) - parseFloat(a)) * (invert ? -1 : 1);
  return !difference ? "" : difference > 0 ? "better" : "worse";
}

export function EquipmentStats({ change }: { change?: EquipmentChange }) {
  const { card, result } = useCharacterAutomation();
  const next = change ? { ...card, ...equipmentPatch(card, change) } : card;
  const before = result.fields;
  const after = change ? automationFor(next).fields : before;
  const stats = [["ac", "Armor class"], ["weight", "Weight"], ["speed", "Speed"], ["weightCondition", "Load"]];
  const limit = maxAddonPieces(next.mainArmorId, next.customItems);
  const excess = (next.addonArmorIds ?? []).length < (card.addonArmorIds ?? []).length && change?.kind === "main";
  const hunter = withClassAbilityBonuses(next);
  const base = armorClassFor(hunter).baseArmorAc;
  const needs = base >= 17 ? 15 : base >= 16 ? 13 : 0;
  const slots = computeSlots(next);
  const unassigned = slots.unstowed.reduce((count, entry) => count + entry.count, 0);
  const carrying = change?.kind === "storage" || change?.kind === "gear";
  const displaced = carrying && Object.entries(computeSlots(card).placedAssignments).some(([id, entries]) =>
    entries.some((location, index) => location && !slots.placedAssignments[id]?.[index]));
  return <div className="loadout-stats" aria-label="Hunter stats" role="group">
    <dl>
      {change && <div className="loadout-head"><dt>Hunter</dt><dd>Now</dd><dd>After</dd></div>}
      {stats.map(([field, title]) => {
        const a = String(before[field] ?? "—");
        const b = String(after[field] ?? "—");
        if (field === "speed" && a === "—" && b === "—") return null;
        return <div key={field} data-unchanged={a === b} data-stat={field}><dt>{title}</dt><dd>{a}</dd>
          {change && <dd data-trend={direction(a, b, field === "weight")}>{b}</dd>}
        </div>;
      })}
    </dl>
    {excess && <p className="loadout-warning">Only {limit} add-ons fit. This removes {itemFor(card, card.addonArmorIds?.[limit] ?? "")?.name ?? "the last piece"}.</p>}
    {needs > hunter.abilities.str && <p className="loadout-warning">This armor requires {needs} Strength. You have {hunter.abilities.str}.</p>}
    {before.shieldArm !== after.shieldArm && <p className="loadout-warning">{after.shieldArm ? "Completes" : "Breaks"} a Shield Arm.</p>}
    {displaced && <p className="loadout-warning">Displaced gear stays in your pack. {unassigned} unassigned after the change.</p>}
  </div>;
}
