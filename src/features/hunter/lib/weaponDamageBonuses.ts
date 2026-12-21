import { abilityModifier } from "@/data/abilities";
import { WEAPON_FACTS } from "@/data/weapons";
import { featsOf } from "@/lib/character";
import type { HunterCard, HunterClass } from "@/types";

interface DamageBonus {
  label: string;
  value: string;
  detail: string;
}

function signed(value: number): string {
  return value >= 0 ? `+${value}` : String(value);
}

/** Conditional damage bonuses from this hunter's class, subclass, progression
 * and feats, shown on a weapon's item page. */
export function weaponDamageBonuses(card: HunterCard, klass: HunterClass): DamageBonus[] {
  const progression = klass.progression.find((row) => row.level === card.level);
  const bonuses: DamageBonus[] = [
    {
      label: "Ability modifier",
      value: "Add to each hit",
      detail: `Melee weapons normally use Strength (${signed(abilityModifier(card.abilities.str))}); Finesse weapons may instead use Dexterity (${signed(abilityModifier(card.abilities.dex))}), which ranged weapons use.`,
    },
  ];
  // Blood-Tense — core-rulebook.txt [pages 16, 22]. Available to every hunter.
  bonuses.push({
    label: "Blood-Tensed",
    value: "×3 weapon dice",
    detail: "Main Action. Your next melee hit rolls normal weapon dice three times (four with chosen Disadvantage); modifiers added once.",
  });
  // Light — core-rulebook.txt [page 17]: the Bonus Action attack needs a second,
  // different Light melee weapon.
  const lightMelee = new Set(
    (card.inventory ?? [])
      .map((line) => line.itemId)
      .filter((id) => {
        const facts = WEAPON_FACTS[id];
        return !!facts && facts.attack === "Melee" && /\bLight\b/.test(facts.properties);
      }),
  );
  if (lightMelee.size >= 2) bonuses.push({ label: "Off-hand Attack", value: "Bonus Action", detail: "Attacking with a Light weapon lets you make one extra attack with a different Light weapon as a Bonus Action. Do not add a positive ability modifier to its damage." });
  if (klass.id === "scout") bonuses.push({ label: "Hunter's Mark", value: card.level >= 20 ? "+1d10" : "+1d6", detail: "On each hit against your marked quarry." });
  if (klass.id === "stalker") bonuses.push({ label: "Sneak Attack", value: `+${progression?.extras["Sneak Attack"] ?? "1d6"}`, detail: "Once per turn with a Finesse or Ranged weapon when its conditions are met." });
  // Blood Frenzy Damage — core-rulebook.txt [page 80]: a flat bonus to
  // Strength attacks while Blood Frenzy is active, from the class table.
  if (klass.id === "bloodbound") bonuses.push({ label: "Blood Frenzy", value: `+${progression?.extras["Blood Frenzy Damage"] ?? "2"}`, detail: "While Blood Frenzy is active, on each Strength-based weapon or Unarmed Strike hit." });
  if (klass.id === "bloodbound" && card.level >= 9) bonuses.push({ label: "Brutal Strike", value: card.level >= 17 ? "+2d10" : "+1d10", detail: "On one Strength-based hit after forgoing Reckless Attack advantage." });
  if (card.subclassId === "path-of-the-berserker") bonuses.push({ label: "Berserker Frenzy", value: `+${progression?.extras["Blood Frenzy Damage"] ?? "2"}d6`, detail: "While Blood Frenzy and Reckless Attack are active, add d6s equal to your Blood Frenzy Damage bonus to your first Strength-based hit." });
  if (card.subclassId === "battle-master") bonuses.push({ label: "Maneuvers", value: card.level >= 18 ? "+1d12" : card.level >= 10 ? "+1d10" : "+1d8", detail: "A chosen maneuver can add a Superiority Die to a qualifying attack's damage." });
  if (card.subclassId === "hunter-zealot") bonuses.push(
    { label: "Eldritch Armament", value: "Rite modifier", detail: "Use your Rite Performing ability for a proficient weapon's attack and damage; it may deal Eldritch Power damage." },
    { label: "Patron's Blow", value: "+1d8 / Strain level", detail: "Once per turn on a weapon hit, spend one Strain for extra Eldritch Power damage." },
  );
  const directive = (progression?.extras["Bands Directive Die"] ?? "D6").toLowerCase();
  if (card.subclassId === "commander" && card.level >= 6) bonuses.push({ label: "Commander's Strike", value: `+1${directive} Directive die`, detail: "A companion's reaction weapon hit can add your Bands Directive Die." });
  if (card.subclassId === "warbringer") bonuses.push({ label: "Combat Inspiration", value: `+1${directive} Directive die`, detail: "A creature with your Bands Directive Die can add it to a hit's damage." });
  // Hunter's Prey (Marksman level 3, [page 60]): the option this hunter picked.
  const prey = Object.entries(card.sheetAutomation?.levelChoices ?? {}).find(([key]) => /^\d+:(subclass:)?Hunter's Prey$/.test(key))?.[1];
  if (card.subclassId === "marksman" && card.level >= 3 && prey === "Colossus Slayer") bonuses.push({ label: "Colossus Slayer", value: "+1d8", detail: "Once per turn on a weapon hit against a creature that is missing any of its Hit Points." });
  if (card.subclassId === "marksman" && card.level >= 3 && prey === "Horde Breaker") bonuses.push({ label: "Horde Breaker", value: "Extra attack", detail: "Once on each of your turns, attack a different creature within 5 feet of the first target and within the weapon's range." });
  const feats = featsOf(card);
  if (feats.includes("Sharpshooter")) bonuses.push({ label: "Sharpshooter", value: "No range Disadvantage", detail: "Ranged weapon attacks ignore Half and Three-Quarters Cover, and neither an enemy within 5 feet nor long range gives Disadvantage." });
  if (feats.includes("Savage Attacker")) bonuses.push({ label: "Savage Attacker", value: "Reroll damage dice", detail: "Once per turn on a weapon hit, roll the weapon's damage dice twice and use either roll." });
  if (feats.includes("Great Weapon Master")) bonuses.push({ label: "Great Weapon Master", value: `+${progression?.profBonus ?? 2}`, detail: "Once per turn when a Heavy weapon hits as part of the Attack action." });
  if (feats.includes("Charger")) bonuses.push({ label: "Charger", value: "+1d8", detail: "Once per turn after moving at least 10 feet straight before a melee hit." });
  return bonuses;
}
