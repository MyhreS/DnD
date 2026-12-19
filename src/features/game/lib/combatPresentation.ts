import { characterSheetInt, characterVitals } from "@/features/hunter/lib/papersheet";
import type { Combatant, EncounterState, HunterCard } from "@/types";

/** Rows from finished battles stay in the session record but never appear in
 * the active encounter's initiative order. Old records without an id are the
 * original encounter. */
export function encounterCombatants(combatants: Combatant[], encounter: EncounterState): Combatant[] {
  return combatants.filter((combatant) => (combatant.encounterId ?? 0) === encounter.encounterId);
}

export interface CombatVitals {
  currentHp: number | null;
  maxHp: number | null;
  damageTaken: number | null;
  ac: number | null;
  /** Temporary Hit Points, lost before HP; 0 when none (or hidden). */
  tempHp: number;
  /** Derived Hunter movement speed in feet, so the DM can see it while
   * adjudicating movement. Enemy rows carry no speed. */
  speed: number | null;
}

/** Resolve the numbers shared by the Game controls and second-display Battle
 * Screen. Current Hunter decisions are recalculated; enemy rows retain their
 * encounter snapshots. */
export function combatVitals(combatant: Combatant, characters: HunterCard[]): CombatVitals {
  if (combatant.kind === "monster") {
    const max = combatant.maxHp ?? null;
    const current = combatant.currentHp ?? max;
    return {
      currentHp: current,
      maxHp: max,
      // Unknown max HP: the stored tally is the only damage figure there is.
      damageTaken: max === null
        ? (typeof combatant.damageTaken === "number" ? combatant.damageTaken : null)
        : current === null ? null : Math.max(0, max - current),
      ac: combatant.ac ?? null,
      tempHp: Math.max(0, combatant.tempHp ?? 0),
      speed: null,
    };
  }

  const card = combatant.characterId
    ? characters.find((candidate) => candidate.id === combatant.characterId)
    : undefined;
  if (!card) {
    return { currentHp: null, maxHp: null, damageTaken: null, ac: combatant.ac ?? null, tempHp: 0, speed: null };
  }
  const vitals = characterVitals(card);
  // The Hunter's sheet is the source of HP, so battle and sheet stay in step.
  // A battle value below 0 is the one exception: the sheet floors at 0, but
  // Instant Death keys off the damage left over, so that remainder is kept on
  // the combatant until the Hunter is healed above 0 again.
  const current = combatant.currentHp != null && combatant.currentHp < 0 && (vitals.hpCur ?? 0) <= 0
    ? combatant.currentHp
    : vitals.hpCur;
  return {
    currentHp: current,
    maxHp: vitals.hpMax,
    damageTaken: current === null || vitals.hpMax === null ? null : Math.max(0, vitals.hpMax - current),
    // An AC recorded on the combatant is the DM's encounter-only override.
    // A missing value deliberately falls back to the current Hunter sheet.
    ac: combatant.ac ?? vitals.ac,
    tempHp: Math.max(0, Number.parseInt(String(card.sheet?.hpTemp ?? "0"), 10) || 0),
    speed: characterSheetInt(card, "speed"),
  };
}

export function participantInitiative(card: HunterCard | undefined): number {
  if (!card) return 0;
  const current = characterSheetInt(card, "initiative");
  if (current !== null) return current;
  return Math.floor((card.abilities.dex - 10) / 2);
}

export function hunterMadness(card: HunterCard) {
  const value = Math.max(0, card.madness ?? 0);
  const max = characterVitals(card).sanityMax;
  return { value, max, insane: max !== null && max > 0 && value >= max };
}

/** A numbered or reopened battle stays saved even if its final row is
 * removed in round one. A legacy placeholder can have an untimed first
 * round with no assigned turn before anyone ever opened Battle View. */
export function hasSavedBattle(encounter: EncounterState): boolean {
  return Boolean(encounter.revision) || encounter.encounterId > 0 || encounter.round > 1 || encounter.turnId !== null;
}
