import { masterySummary } from "../../lib/weaponMastery";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { useCharacterSheetPageNavigation } from "./characterSheetPageNavigation";
import { CharacterSheetWeaponMasteryChoices } from "./CharacterSheetWeaponMasteryChoices";

/** "Weapon Mastery: Hunter Rifle (Slow), Pistol (Vex) · 2 of 2" — next to the
 * proficiency line; opens the choices (and says when some are unspent). */
export function AttacksMasteryLine() {
  const { card, readOnly } = useCharacterAutomation();
  const navigation = useCharacterSheetPageNavigation();
  const { text, open, allowance } = masterySummary(card);
  const body = <>
    <small>Weapon Mastery</small>
    <span>{allowance.count ? <b>{text}</b> : text}</span>
    {open > 0 && <strong className="attacks-mastery-open">{open} choice{open > 1 ? "s" : ""} left{readOnly ? "" : " — choose ›"}</strong>}
    {open === 0 && allowance.count > 0 && <em>Change after a Long Rest ›</em>}
  </>;
  if (!allowance.count) return <p className="attacks-training attacks-mastery" data-testid="attacks-mastery" data-none>{body}</p>;
  return <button type="button" className="attacks-training attacks-mastery" data-testid="attacks-mastery" data-open={open > 0 || undefined}
    onClick={() => navigation.pushPage({ id: "weapon-mastery", title: "Weapon mastery", content: <CharacterSheetWeaponMasteryChoices /> })}>
    {body}
  </button>;
}
