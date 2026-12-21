import type { AbilityScores, CustomItem, HunterCard, HunterClass, SheetAutomationState } from "@/types";
import { abilityModifier } from "@/data/abilities";
import { acCategory } from "@/data/armor";
import { BACKGROUNDS } from "@/data/backgrounds";
import { getClass, isZealot } from "@/data/classes";
import { STORAGE_BY_ITEM_ID } from "@/data/storage";
import { ABILITY_KEYS } from "@/lib/ability-keys";
import { armorFor } from "@/lib/customItems";

export const DEFAULT_ABILITIES: AbilityScores = {
  str: 10,
  dex: 10,
  con: 10,
  int: 10,
  wis: 10,
  cha: 10,
};

/** Proficiency bonus by level: +2 at 1–4, then +1 every 4 levels (max +6). */
export function proficiencyBonus(level: number): number {
  return 2 + Math.floor((Math.max(1, Math.min(20, level)) - 1) / 4);
}

/** Average roll of a die (used for HP after level 1): d10 → 6. */
function dieAverage(die: number): number {
  return Math.floor(die / 2) + 1;
}

/**
 * Maximum HP: a full hit die + CON at level 1, then the class's fixed value
 * for each level after, plus the Constitution modifier only when it is
 * positive. Game maker ruling (2026-10-16) on [page 46]'s "N + Con. modifier":
 * a negative modifier never lowers a level-up's gain.
 *
 * core-rulebook.txt [page 46] "Fixed Hit Points by Class" now states the
 * per-level gain as a FIXED TABLE keyed by class rather than a die formula.
 * `dieAverage(die) = floor(die / 2) + 1` reproduces that table exactly for all
 * six current classes (d12 → 7, d10 → 6, d8 → 5, d6 → 4), so the values are
 * correct today and the formula is deliberately left unchanged. A future class
 * whose printed fixed value diverges from its die average would need the table
 * itself — check this comment before adding one.
 */
export function maxHp(klass: HunterClass, abilities: AbilityScores, level = 1): number {
  const con = abilityModifier(abilities.con);
  const lvl = Math.max(1, level);
  let hp = Math.max(1, klass.hitDie + con);
  for (let l = 2; l <= lvl; l++) hp += dieAverage(klass.hitDie) + Math.max(0, con);
  return hp;
}

/**
 * Maximum Sanity = the class base + the Wisdom modifier in the established Hunter model.
 * The Deepcaller's current "Fracturing Mind" progression grants +1 Max
 * Sanity per level and explicitly caps the resulting Max Sanity at 26.
 */
export function maxSanity(klass: HunterClass, abilities: AbilityScores, level = 1, subclassId?: string | null): number {
  const startingMaximum = klass.maxSanity + abilityModifier(abilities.wis);
  // A Hunter Zealot "gain[s] no further features from the Hunter Deepcaller
  // class" ([page 75]), so Fracturing Mind stops growing once the path is
  // entered at level 3.
  const fracturingLevel = isZealot({ classId: klass.id, subclassId, level }) ? 3 : Math.min(20, level);
  return Math.max(0, klass.id === "deepcaller"
    ? Math.min(26, startingMaximum + Math.max(0, fracturingLevel - 1))
    : startingMaximum);
}

/** core-rulebook.txt [page 29] "Bloodied": "A creature is Bloodied while its
 * current Hit Points are equal to or less than half its Hit Point maximum,
 * rounded down." */
export function isBloodied(currentHp: number | null | undefined, maxHp: number | null | undefined): boolean {
  if (typeof currentHp !== "number" || typeof maxHp !== "number") return false;
  if (!Number.isFinite(currentHp) || !Number.isFinite(maxHp) || maxHp <= 0) return false;
  return currentHp <= Math.floor(maxHp / 2);
}

// Initiative is derived in `characterAutomation.ts` alone. core-rulebook.txt
// [page 15] "Initiative": combat begins with "a Dexterity check called an
// Initiative roll", so the modifier is the Dexterity modifier from the
// [page 32] "Ability Scores and Modifiers" table. The former `initiativeMod()`
// helper here became dead once `deriveSheetFromCard()` started delegating to
// that single projection.

export interface ArmorClassResult {
  total: number;
  /** The Main Armor's base value (or 10 unarmored). */
  baseAc: number;
  /** Bonus from Add-on pieces (incl. the Shield Arm pairing rule). */
  addonBonus: number;
  /** Bonus from Studs upgrades (three or more studded pieces +1, five or
   * more +2 — core-rulebook.txt [page 35] "Studs"). */
  studBonus: number;
  /** Base armor AC (main + add-ons + upgrades) — decides the Dex category. */
  baseArmorAc: number;
  /** True when a pauldron + vambrace on the SAME arm complete a Shield Arm —
   * always derived from the worn set, never persisted. */
  shieldArm: boolean;
  category: string;
  dexRule: string;
  dexApplied: number;
}

/** Worn-armor slice of a HunterCard the AC/weight math needs. Keeps the
 * legacy `studdedAddons` count so normalization and the save mirror type-check. */
export type WornArmor = Pick<
  HunterCard,
  "mainArmorId" | "addonArmorIds" | "studdedAddons" | "studdedAddonIds" | "extraArmorIds" | "customItems"
>;

/** Worn Add-on ids carrying the Studs upgrade. Reads the per-piece array,
 * falling back to the legacy numeric count (mapped to the FIRST N worn
 * add-ons) for docs not yet normalized — AC and weight depend only on the
 * count, so the fallback is observably identical to the old math. */
export function studdedAddonIdsOf(card: WornArmor): string[] {
  const addons = card.addonArmorIds ?? [];
  if (Array.isArray(card.studdedAddonIds)) {
    return card.studdedAddonIds.filter((id) => addons.includes(id));
  }
  const legacy = card.studdedAddons;
  const count =
    typeof legacy === "number" && Number.isFinite(legacy)
      ? Math.max(0, Math.min(addons.length, Math.floor(legacy)))
      : 0;
  return addons.slice(0, count);
}

/** Keep only the FIRST Extra per subcategory (one hat, one scarf, …), dropping
 * later duplicates and ids that aren't known Extra pieces. */
function dedupeExtras(card: HunterCard): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of card.extraArmorIds ?? []) {
    const piece = armorFor(card, id);
    if (!piece || piece.category !== "Extra") continue;
    const key = piece.subcategory ?? id;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(id);
  }
  return out;
}

/** Load-time normalization for character docs. It preserves every final score,
 * restores the structured point-buy/background layers when they still exist,
 * upgrades automation state to v3, and keeps the independent Madness migration
 * lossless. Existing Standard and Alternative saves remain numerically unchanged. */
export function normalizeCard(raw: HunterCard): HunterCard {
  const legacyRaw = raw as HunterCard & Record<string, unknown>;
  const legacyState = raw.sheetAutomation as (Record<string, unknown> & Partial<SheetAutomationState>) | undefined;
  const levelAbilityBonuses = legacyState?.levelAbilityBonuses ?? {};
  const backgroundBonuses = Object.fromEntries(ABILITY_KEYS.map((key) => {
    const value = legacyState?.backgroundBonuses?.[key];
    return [key, typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 2 ? value : 0];
  })) as Partial<Record<(typeof ABILITY_KEYS)[number], number>>;
  // A legacy roster entry may have only a name and a paper sheet. Resolve
  // each missing score on read so one entry cannot break the whole roster.
  const abilities = { ...DEFAULT_ABILITIES };
  const baseAbilities = { ...DEFAULT_ABILITIES };
  for (const key of ABILITY_KEYS) {
    const bonus = (backgroundBonuses[key] ?? 0)
      + Object.values(levelAbilityBonuses).reduce((sum, entry) => sum + (entry?.[key] ?? 0), 0);
    const final = raw.abilities?.[key];
    const base = raw.baseAbilities?.[key];
    const written = Number.parseInt(String(raw.sheet?.[`${key}Score`] ?? ""), 10);
    if (Number.isFinite(final)) abilities[key] = final;
    else if (base !== undefined && Number.isFinite(base)) abilities[key] = base + bonus;
    else if (written >= 3 && written <= 30) abilities[key] = written;
    baseAbilities[key] = base !== undefined && Number.isFinite(base) ? base : abilities[key] - bonus;
  }
  const normalizedState: Record<string, unknown> | undefined = legacyState
    ? { ...legacyState, version: 3, backgroundBonuses }
    : undefined;
  const klass = getClass(raw.classId);
  const sheetSanityMax = Number.parseInt(String(raw.sheet?.sanityMax ?? ""), 10);
  const sheetSanity = Number.parseInt(String(raw.sheet?.sanityCur ?? ""), 10);
  // Before Madness became independent, the app displayed it as the gap from
  // the old uncapped calculated maximum. Preserve that exact displayed value
  // once, even though the current Deepcaller maximum now correctly caps at 26.
  const previousMaxSanity = klass
    ? Math.max(0, klass.maxSanity
      + abilityModifier(abilities.wis)
      + (klass.id === "deepcaller" ? Math.max(0, Math.min(20, raw.level) - 1) : 0))
    : Number.isFinite(sheetSanityMax) ? Math.max(0, sheetSanityMax) : Math.max(0, raw.sanity ?? 0);
  const previousSanity = raw.sanity ?? (Number.isFinite(sheetSanity) ? sheetSanity : previousMaxSanity);
  const madness = typeof raw.madness === "number" && Number.isFinite(raw.madness)
    ? Math.max(0, Math.floor(raw.madness))
    : Math.max(0, previousMaxSanity - previousSanity);
  const customItems = (Array.isArray(raw.customItems) ? raw.customItems : []).filter(
    (item): item is CustomItem => !!item
      && typeof item.id === "string"
      && typeof item.name === "string"
      && item.name.trim().length > 0
      && typeof item.weightLb === "number"
      && Number.isFinite(item.weightLb)
      && item.weightLb >= 0,
  );
  const normalized = {
    ...legacyRaw,
    abilities,
    baseAbilities,
    sheetAutomation: normalizedState as SheetAutomationState | undefined,
    sanity: typeof raw.sanity === "number" && Number.isFinite(raw.sanity) ? Math.max(0, raw.sanity) : raw.sanity,
    madness,
    // core-rulebook.txt [page 44]: "A Hunter can have no more than two Favors."
    favors: typeof raw.favors === "number" && Number.isFinite(raw.favors)
      ? Math.max(0, Math.min(2, Math.floor(raw.favors)))
      : raw.favors,
    customItems,
    studdedAddonIds: studdedAddonIdsOf(raw),
    // core-rulebook.txt [page 26] "Getting same Transformations": "Active
    // Transformations do not stack with themselves." A duplicate id is never
    // meaningful, so collapse it on load — no data is lost.
    ...(Array.isArray(raw.activeTransformations)
      ? { activeTransformations: Array.from(new Set(raw.activeTransformations.filter((id): id is string => typeof id === "string" && id !== ""))) }
      : {}),
    extraArmorIds: dedupeExtras(raw),
    equippedStorageIds: Array.from(
      new Set(
        (Array.isArray(raw.equippedStorageIds) ? raw.equippedStorageIds : []).filter(
          (id) => STORAGE_BY_ITEM_ID[id],
        ),
      ),
    ),
    droppedItems: (Array.isArray(raw.droppedItems) ? raw.droppedItems : []).filter(
      (d) =>
        !!d &&
        typeof d.itemId === "string" &&
        typeof d.qty === "number" &&
        d.qty > 0 &&
        typeof d.droppedAt === "number" &&
        Number.isFinite(d.droppedAt),
    ),
  } as HunterCard & Record<string, unknown>;
  // "maduhausu" was this mode's name before the rulebook settled on "Alternative
  // point buy". Convert rather than drop: without this the stored value fails the
  // check below and the hunter silently loses which method built their scores.
  if ((normalized.abilityMode as string) === "maduhausu") normalized.abilityMode = "alternative";
  if (normalized.abilityMode !== "pointbuy" && normalized.abilityMode !== "alternative") delete normalized.abilityMode;
  return normalized;
}

/** Max Add-on pieces: five, or six when the Main Armor has Balanced Fit
 * (one Add-on doesn't count toward the maximum). */
export function maxAddonPieces(
  mainArmorId: string | null | undefined,
  customItems: CustomItem[] = [],
): number {
  const main = mainArmorId ? armorFor({ customItems }, mainArmorId) : undefined;
  return main?.special.startsWith("Balanced Fit") ? 6 : 5;
}

/** A pauldron + vambrace worn on the SAME arm complete one Shield Arm
 * (the pair counts as +2 AC total; only one benefits). */
export function hasShieldArm(addonIds: string[]): boolean {
  const worn = new Set(addonIds);
  return (
    (worn.has("leather-pauldron-right") && worn.has("leather-vambrace-right")) ||
    (worn.has("leather-pauldron-left") && worn.has("leather-vambrace-left"))
  );
}

/** Add-on AC total with the established armor rules: the Under Layer Jerkin only
 * counts beneath Main Armor, and a completed Shield Arm upgrades its
 * pauldron+vambrace sum (+1) to +2. */
function addonAcBonus(addonIds: string[], hasMain: boolean, customItems: CustomItem[]): number {
  let sum = 0;
  for (const id of addonIds) {
    const piece = armorFor({ customItems }, id);
    if (!piece || piece.category !== "Add-on Armor") continue;
    if (id === "under-layer-leather-jerkin" && !hasMain) continue;
    sum += piece.acValue;
  }
  if (hasShieldArm(addonIds)) sum += 1;
  return sum;
}

/** Armor Class from the full worn set (Main + Add-ons + Studs) plus Dexterity.
 * The combined base armor AC decides the Dexterity category. */
export function armorClass(
  abilities: AbilityScores,
  mainArmorId: string | null,
  addonArmorIds: string[] = [],
  studdedAddonIds: string[] = [],
  customItems: CustomItem[] = [],
  feats: readonly string[] = [],
): ArmorClassResult {
  const dexMod = abilityModifier(abilities.dex);
  const main = mainArmorId ? armorFor({ customItems }, mainArmorId) : undefined;
  const baseAc = main ? main.acValue : 10;
  // Over-max stacks (e.g. a stored 6-piece set whose Balanced Fit main was
  // swapped away) never contribute beyond the legal allowance.
  const worn = addonArmorIds.slice(0, maxAddonPieces(mainArmorId, customItems));
  const addonBonus = addonAcBonus(worn, !!main, customItems);
  const studded = studdedAddonIds.filter((id) => worn.includes(id)).length;
  // core-rulebook.txt [page 35] "Studs": at least THREE studded Add-on pieces
  // grant +1 AC; five grant +2 AC.
  const studBonus = studded >= 5 ? 2 : studded >= 3 ? 1 : 0;
  const baseArmorAc = baseAc + addonBonus + studBonus;
  const cat = acCategory(baseArmorAc);
  // Medium Armor Master [page 100]: in Medium armor with Dexterity 16+, add 3
  // rather than 2.
  const dexApplied = cat.label === "Medium Armor" && feats.includes("Medium Armor Master") && abilities.dex >= 16
    ? Math.min(dexMod, 3)
    : cat.applyDex(dexMod);
  // Defense [page 103]: +1 AC while wearing Light, Medium, or Heavy armor.
  const defense = main && feats.includes("Defense") ? 1 : 0;
  return {
    total: baseArmorAc + dexApplied + defense,
    baseAc,
    addonBonus,
    studBonus,
    baseArmorAc,
    shieldArm: hasShieldArm(worn),
    category: cat.label,
    dexRule: cat.dexRule,
    dexApplied,
  };
}

/** AC for a card's full worn set. */
export function armorClassFor(
  card: Pick<HunterCard, "abilities"> & WornArmor & Partial<Pick<HunterCard, "feats" | "backgroundId">>,
): ArmorClassResult {
  return armorClass(
    card.abilities,
    card.mainArmorId,
    card.addonArmorIds ?? [],
    studdedAddonIdsOf(card),
    card.customItems ?? [],
    featsOf({ backgroundId: card.backgroundId, feats: card.feats ?? [] }),
  );
}

/** Class features that raise ability scores outright, applied on read so
 * every Hunter gets them without re-saving. Bloodbound Primal Champion
 * (level 20, [page 83]): Strength and Constitution +4, to a maximum of 25. */
export function withClassAbilityBonuses<T extends Pick<HunterCard, "classId" | "level" | "abilities">>(card: T): T {
  if (card.classId !== "bloodbound" || (card.level ?? 0) < 20) return card;
  return {
    ...card,
    abilities: {
      ...card.abilities,
      str: Math.max(card.abilities.str, Math.min(25, card.abilities.str + 4)),
      con: Math.max(card.abilities.con, Math.min(25, card.abilities.con + 4)),
    },
  };
}

/** Weight of everything WORN (main + add-ons + extras + 5 lb per Studs
 * upgrade, core-rulebook.txt [page 35]) — worn armor counts toward carried
 * weight. */
export function wornArmorWeight(card: WornArmor): number {
  const ids = [
    ...(card.mainArmorId ? [card.mainArmorId] : []),
    ...(card.addonArmorIds ?? []),
    ...(card.extraArmorIds ?? []),
  ];
  const pieces = ids.reduce((sum, id) => sum + (armorFor(card, id)?.weightLb ?? 0), 0);
  const studs = studdedAddonIdsOf(card).length * 5;
  return Math.round((pieces + studs) * 10) / 10;
}

/** A fresh, unsaved card skeleton for a brand-new hunter. */
export function emptyCard(params: {
  ownerUid: string;
  email: string;
  displayName: string;
}): HunterCard {
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    ownerUid: params.ownerUid,
    ownerEmail: params.email,
    ownerName: params.displayName,
    name: "",
    classId: "",
    subclassId: null,
    background: "",
    level: 1,
    lastSeenLevel: 1,
    feats: [],
    abilities: { ...DEFAULT_ABILITIES },
    baseAbilities: { ...DEFAULT_ABILITIES },
    abilityMode: "pointbuy",
    skillProficiencies: [],
    mainArmorId: null,
    addonArmorIds: [],
    studdedAddons: 0,
    studdedAddonIds: [],
    extraArmorIds: [],
    transformationLevel: 0,
    madness: 0,
    activeTransformations: [],
    insight: 0,
    bloodTinge: false,
    notTonight: true,
    favors: 0,
    sleeplessCounter: 0,
    exhaustion: 0,
    preparedWhispers: [],
    coins: 0,
    customItems: [],
    equippedStorageIds: [],
    notes: "",
    createdAt: now,
    updatedAt: now,
  };
}

/** A fresh card for the canonical character-sheet creation flow. */
export function emptySheetCard(params: {
  ownerUid: string;
  email: string;
  displayName: string;
}): HunterCard {
  return {
    ...emptyCard(params),
    sheet: {},
    sheetAutomation: {
      version: 3,
      classSkills: [],
      backgroundBonuses: {},
      setupComplete: false,
    },
  };
}

/** Whether a class's weapon-proficiency sentence covers a given weapon.
 * core-rulebook.txt [page 12]: proficiency is what allows the Proficiency Bonus
 * to be added to a weapon's attack rolls. Classes state this as prose, and the
 * Stalker's line narrows Martial weapons to named properties
 * ("Simple weapons and Martial weapons with the Finesse or Light property"),
 * so the property restriction is parsed out rather than special-cased by id.
 * Unarmed strikes are always available, so they are never gated. */
/** Every feat this hunter has: the origin feat its background grants, plus the
 * feats chosen at level-up. The origin feat is DERIVED from `backgroundId`
 * rather than read from the denormalised `card.feat`, so the catalog stays the
 * single source and a future rename cannot leave stored cards behind. Callers
 * used to assemble this set three different ways, and the speed rows disagreed
 * with the rest of the sheet about whether the legacy singular counted. */
export function featsOf(card: Pick<HunterCard, "backgroundId" | "feats">): string[] {
  const origin = BACKGROUNDS.find((entry) => entry.id === card.backgroundId)?.feat;
  return [...new Set([origin, ...(card.feats ?? [])].filter((feat): feat is string => !!feat))];
}

export function isWeaponProficient(
  proficiencies: string,
  facts: { category?: string; properties: string },
): boolean {
  if (facts.category === "Simple") return /simple/i.test(proficiencies);
  if (facts.category !== "Martial") return true;
  if (!/martial/i.test(proficiencies)) return false;
  const restriction = /martial weapons with the ([^.]+?) propert/i.exec(proficiencies)?.[1];
  if (!restriction) return true;
  return restriction
    .split(/\s+or\s+|,\s*/)
    .map((word) => word.trim())
    .filter(Boolean)
    .some((word) => new RegExp(`\\b${word}\\b`, "i").test(facts.properties));
}

/** The weapons a hunter is proficient with: the class table's text, widened
 * to every Martial weapon by Zealot Training (Hunter Zealot, level 3) or the
 * Martial Weapon Training feat. */
export function weaponProficienciesOf(card: Pick<HunterCard, "classId" | "subclassId" | "level" | "backgroundId" | "feats">): string {
  const klass = getClass(card.classId);
  if (!klass) return "";
  const martial = isZealot(card) || featsOf({ backgroundId: card.backgroundId, feats: card.feats ?? [] }).includes("Martial Weapon Training");
  return martial ? "Simple and Martial weapons" : klass.weaponProficiencies;
}

/** Attack bonus for a carried weapon: the ability the weapon uses, plus the
 * Proficiency Bonus only when the hunter is actually proficient with it.
 * core-rulebook.txt [page 43]: melee weapons use Strength, ranged weapons use
 * Dexterity, and a Finesse weapon may use either — the app shows the better of
 * the two, which is always the player's choice in practice. [page 12] gates the
 * Proficiency Bonus itself, so a Deepcaller holding a Greatsword adds only the
 * ability modifier. */
export function weaponAttackBonus(
  card: HunterCard,
  facts: { properties: string; attack: "Melee" | "Ranged"; category?: string } | undefined,
): number {
  return weaponAttackParts(card, facts).total;
}

/** The pieces of a weapon's attack bonus, for "how is this calculated". */
export function weaponAttackParts(
  card: HunterCard,
  facts: { properties: string; attack: "Melee" | "Ranged"; category?: string } | undefined,
): { ability: "Strength" | "Dexterity" | "Intelligence"; abilityMod: number; proficient: boolean; prof: number; total: number; why: string } {
  card = withClassAbilityBonuses(card);
  const klass = getClass(card.classId);
  const zealot = isZealot(card);
  // Zealot Training grants martial weapons; Eldritch Armament lets a proficient
  // weapon use the Rite Performing ability, Intelligence ([page 76]).
  const proficient = !facts || !klass || isWeaponProficient(weaponProficienciesOf(card), facts);
  const prof = proficient ? proficiencyBonus(card.level || 1) : 0;
  const str = abilityModifier(card.abilities?.str ?? 10);
  const dex = abilityModifier(card.abilities?.dex ?? 10);
  // An Unarmed Strike is not a weapon, so Eldritch Armament does not apply.
  const rite = zealot && proficient && facts?.category !== "Unarmed" ? abilityModifier(card.abilities?.int ?? 10) : Number.NEGATIVE_INFINITY;
  const options: Array<["Strength" | "Dexterity" | "Intelligence", number]> = !facts
    ? [["Strength", str]]
    : /Finesse/i.test(facts.properties)
      ? [["Strength", str], ["Dexterity", dex]]
      : [[facts.attack === "Ranged" ? "Dexterity" : "Strength", facts.attack === "Ranged" ? dex : str]];
  if (rite > Number.NEGATIVE_INFINITY) options.push(["Intelligence", rite]);
  const [ability, abilityMod] = options.reduce((best, entry) => (entry[1] > best[1] ? entry : best));
  const why = ability === "Intelligence"
    ? "Eldritch Armament: a proficient weapon may use Intelligence ([page 76])."
    : facts && /Finesse/i.test(facts.properties)
      ? "Finesse: the better of Strength and Dexterity ([page 43])."
      : facts?.attack === "Ranged" ? "Ranged weapons use Dexterity ([page 43])." : "Melee weapons use Strength ([page 43]).";
  return { ability, abilityMod, proficient, prof, total: prof + abilityMod, why };
}
