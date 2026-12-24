// Pure rules shared by the live transaction and the in-memory campaign preview.
// Keep the server independent of the browser, its character editor and Firebase.
export type BattleAction = "damage" | "heal" | "temporary" | "addMadness" | "removeMadness";

export function validBattleAction(action: unknown, points: number): action is BattleAction {
  return (action === "damage" || action === "heal" || action === "temporary"
    || action === "addMadness" || action === "removeMadness")
    && Number.isSafeInteger(points) && points <= 9999 && points >= (action === "temporary" ? 0 : 1);
}

interface Card {
  classId?: string;
  subclassId?: string | null;
  backgroundId?: string | null;
  level?: number;
  abilities?: { con?: number; wis?: number };
  baseAbilities?: { con?: number; wis?: number };
  sheetAutomation?: {
    backgroundBonuses?: { con?: number; wis?: number };
    levelAbilityBonuses?: Record<string, { con?: number; wis?: number } | undefined>;
  };
  feats?: string[];
  sheet?: Record<string, unknown>;
  currentHp?: number;
  madness?: number;
  sanity?: number;
  insaneQuirkId?: string;
  notTonight?: boolean;
  bloodTinge?: boolean;
}

// The callable must derive the limits from the saved Hunter, never from a
// number supplied by the DM. Checked against every class in the sheet tests.
const classes = new Map<string, [number, number]>([
  ["brute", [10, 12]], ["scout", [10, 12]], ["stalker", [8, 12]],
  ["deepcaller", [6, 16]], ["bloodbound", [12, 20]], ["warden", [10, 14]],
]);

function number(value: unknown) {
  const parsed = Number.parseInt(String(value), 10);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

// Older Hunters may only have their initial scores and the later choices
// recorded separately. The sheet reconstructs the score before class bonuses.
function score(card: Card, key: "con" | "wis") {
  const final = card.abilities?.[key];
  if (typeof final === "number" && Number.isFinite(final)) return final;
  const base = card.baseAbilities?.[key];
  if (typeof base === "number" && Number.isFinite(base)) {
    const background = card.sheetAutomation?.backgroundBonuses?.[key] ?? 0;
    const levels = Object.values(card.sheetAutomation?.levelAbilityBonuses ?? {});
    return base + (Number.isInteger(background) && background >= 0 && background <= 2 ? background : 0)
      + levels.reduce((total, entry) => total + (number(entry?.[key]) ?? 0), 0);
  }
  const written = number(card.sheet?.[key + "Score"]);
  return written !== null && written >= 3 && written <= 30 ? written : 10;
}

export function battleLimits(card: Card) {
  const stats = classes.get(card.classId ?? "");
  if (!stats) {
    const sanity = number(card.sheet?.sanityMax);
    return { hp: number(card.sheet?.hpMax), sanity, previous: sanity ?? card.sanity ?? 0 };
  }
  const [die, base] = stats;
  const level = Math.max(1, Math.min(20, number(card.level) ?? 1));
  const constitution = score(card, "con");
  const champion = card.classId === "bloodbound" && level === 20;
  const effectiveCon = champion ? Math.max(constitution, Math.min(25, constitution + 4)) : constitution;
  const con = Math.floor((effectiveCon - 10) / 2);
  const tough = card.feats?.includes("Tough") || card.backgroundId === "grave-tender" || card.backgroundId === "blood-collector";
  const hp = Math.max(1, die + con) + (level - 1) * (die / 2 + 1 + Math.max(0, con))
    + (tough ? level * 2 : 0) + (card.feats?.includes("Boon of Fortitude") ? 40 : 0);
  const starting = base + Math.floor((score(card, "wis") - 10) / 2);
  const levels = card.classId === "deepcaller" ? level - 1 : 0;
  const gain = card.subclassId === "hunter-zealot" ? Math.min(2, levels) : levels;
  const sanity = Math.max(0, card.classId === "deepcaller" ? Math.min(26, starting + gain) : starting);
  return { hp, sanity, previous: Math.max(0, starting + levels) };
}

interface Change {
  card: { currentHp?: number; madness?: number; insaneQuirkId?: string; notTonight?: false; smellingBlood?: boolean };
  sheet: { hpCur?: string; hpTemp?: string; notTonight?: false; smellingBlood?: boolean };
  // Only overkill belongs to the combat row. The sheet always floors at zero.
  overflow?: number | null;
  bloodTingeRound?: number;
}

export function changeHunter(card: Card, action: BattleAction, points: number, round: number, gainedIn?: number): Change | null {
  if (!validBattleAction(action, points)) return null;
  const change: Change = { card: {}, sheet: {} };
  const temp = Math.max(0, number(card.sheet?.hpTemp) ?? 0);
  if (action === "temporary") {
    change.sheet.hpTemp = String(points === 0 ? 0 : Math.max(temp, points));
    return change;
  }
  const { hp, sanity, previous } = battleLimits(card);
  if (action === "addMadness" || action === "removeMadness") {
    const old = card.sanity ?? number(card.sheet?.sanityCur) ?? previous;
    const current = Math.max(0, number(card.madness) ?? (previous - old));
    const madness = Math.max(0, current + (action === "addMadness" ? points : -points));
    if (!Number.isSafeInteger(madness)) return null;
    change.card.madness = madness;
    if (card.insaneQuirkId && sanity !== null && madness < sanity) change.card.insaneQuirkId = "";
    return change;
  }
  const current = classes.has(card.classId ?? "") ? number(card.currentHp) ?? hp : number(card.sheet?.hpCur);
  if (hp === null || hp <= 0 || current === null) return null;
  const damage = action === "damage";
  if (damage && current <= 0) return null;
  if (damage && temp) {
    change.sheet.hpTemp = String(Math.max(0, temp - points));
    if (points <= temp) return change;
  }
  let next = damage ? current - (points - temp) : Math.max(current, Math.min(hp, current + points));
  if (damage && next <= 0 && card.notTonight === true) {
    next = 1;
    change.card.notTonight = change.sheet.notTonight = false;
  }
  if (next <= 0 || next >= 10) change.card.smellingBlood = change.sheet.smellingBlood = false;
  else if (damage && !card.bloodTinge && gainedIn !== round) {
    change.card.smellingBlood = change.sheet.smellingBlood = true;
    change.bloodTingeRound = round;
  }
  change.overflow = next < 0 ? next : null;
  change.card.currentHp = Math.max(0, next);
  change.sheet.hpCur = String(change.card.currentHp);
  return change;
}
