// Every way a hunter can spend (or ride on) each class die, by class, path
// and level, plus how the die comes back. The Attacks page lists the entries
// a hunter has unlocked; tapping one shows the rules text of `feature` (the
// paragraph starting with `section` when given) from classes.ts.
// Source: core-rulebook.txt V4.0 class chapters (pages cited per entry).

/** Which class die an entry belongs to (matches classDice() ids). */
export type ClassDieKey = "hunters-mark" | "tireless" | "sneak-attack" | "blood-frenzy" | "bands" | "refuse" | "superiority" | "strains";

export interface ClassDieUse {
  name: string;
  /** Level the use unlocks at. */
  level: number;
  /** Path id the use needs, if any. */
  subclass?: string;
  /** Hidden once this path is entered (Hunter Zealot replaces Rite performing). */
  notSubclass?: string;
  /** "Bonus Action", "Action", "Reaction", "No action", "Passive"… */
  cost: string;
  /** What it spends, e.g. "1 die", "2 dice", "Their die", "Forgo 1d6". */
  dice: string;
  effect: string;
  /** Feature in classes.ts that holds the rules text. */
  feature: string;
  /** Paragraph of that feature to show (its opening words). */
  section?: string;
  /** Battle Master maneuver: listed only when the hunter knows it. */
  maneuver?: boolean;
}

export interface ClassDieRecharge {
  level: number;
  subclass?: string;
  text: string;
  feature: string;
  section?: string;
  notSubclass?: string;
  /** Replaces earlier `rest` entries instead of adding a line. */
  rest?: boolean;
  /** Short form for the uses count: "9 per Short or Long Rest". */
  per?: string;
}

export interface ClassDieRules {
  uses: ClassDieUse[];
  recharge: ClassDieRecharge[];
}

const maneuver = (name: string, cost: string, effect: string): ClassDieUse =>
  ({ name, level: 3, subclass: "battle-master", cost, dice: "1 die", effect, feature: "Maneuver Options", section: `${name}.`, maneuver: true });

export const CLASS_DIE_RULES: Record<ClassDieKey, ClassDieRules> = {
  // Hunter Warden [pages 87–92].
  bands: {
    uses: [
      { name: "Bands Directive", level: 1, cost: "Bonus Action", dice: "1 die", effect: "An ally within 60 ft gains your die; once, on a failed d20 Test, they roll it and add it.", feature: "Bands Directive", section: "Using Bands Directive" },
      { name: "Demoralize", level: 1, cost: "Action", dice: "1 die", effect: "Win Presence vs their Insight: place the die on a foe; subtract it from one of its successful d20 Tests.", feature: "Demoralize" },
      { name: "Sense Your Enemy (again)", level: 1, cost: "No action", dice: "1 die", effect: "Restore the added use: learn its Immunities, Resistances and Vulnerabilities.", feature: "Sense Your Enemy", section: "You can also add" },
      { name: "Tactical Mind", level: 2, cost: "No action", dice: "1 die", effect: "When you fail an ability check, spend one Bands Directive die, roll it yourself and add it.", feature: "Tactical Mind" },
      { name: "Tag Team", level: 3, cost: "Action", dice: "1 die", effect: "You and an ally attack one foe with one shared d20; add the die to one hit's damage.", feature: "Tag Team" },
      { name: "Tag Team (again)", level: 3, cost: "No action", dice: "2 dice", effect: "Restore your Tag Team use for this rest.", feature: "Tag Team", section: "You can also restore" },
      { name: "Snap Out of It Soldier!", level: 5, cost: "Action", dice: "2 dice", effect: "End Mesmerized, Frightened, Paralyzed and Stunned on a creature within 90 ft.", feature: "Snap Out of It Soldier!" },
      { name: "Know Your Enemy (again)", level: 7, cost: "No action", dice: "1 die", effect: "Restore Know Your Enemy: learn all of a creature's Traits.", feature: "Know Your Enemy", section: "Once you use" },
      { name: "Expect Your Enemy (again)", level: 13, cost: "No action", dice: "1 die", effect: "Restore Expect Your Enemy: learn a creature's next move and Main Action.", feature: "Expect Your Enemy", section: "Once you use" },
      { name: "Calm Band", level: 15, cost: "During a rest", dice: "Their die", effect: "Anyone holding your die rolls it with their Sanity die, or as it.", feature: "Calm Band" },
      { name: "Presence of Power", level: 20, cost: "Action", dice: "1 die", effect: "A creature within 30 ft makes a WIS save or is Incapacitated until your next turn.", feature: "Presence of Power" },
      // Commander [page 91].
      { name: "Commander's Strike", level: 6, subclass: "commander", cost: "One of your attacks", dice: "1 die", effect: "An ally uses its Reaction to attack; add the die to its damage on a hit.", feature: "Band Commander", section: "Commander's Strike" },
      { name: "Commanding Presence", level: 6, subclass: "commander", cost: "Bonus Action", dice: "1 die", effect: "Give a creature within 30 ft Blood Tinge.", feature: "Band Commander", section: "Commanding Presence" },
      { name: "Rally", level: 6, subclass: "commander", cost: "Bonus Action", dice: "1 die", effect: "An ally within 30 ft gains Temporary HP = die + half your Warden level.", feature: "Band Commander", section: "Rally" },
      { name: "Master the Enemy", level: 14, subclass: "commander", cost: "Action", dice: "1 die", effect: "An ally's first attack on a chosen enemy crits on 14–20 before your next turn.", feature: "Master the Enemy" },
      // Warbringer [page 92].
      { name: "Combat Inspiration: Defense", level: 3, subclass: "warbringer", cost: "Their Reaction", dice: "Their die", effect: "When hit, the ally adds your die to their AC against that attack.", feature: "Combat Inspiration", section: "Defense" },
      { name: "Combat Inspiration: Offense", level: 3, subclass: "warbringer", cost: "No action", dice: "Their die", effect: "After a hit, the ally adds your die to the damage.", feature: "Combat Inspiration", section: "Offense" },
      { name: "War Chant", level: 14, subclass: "warbringer", cost: "Part of their Attack", dice: "Their die", effect: "The ally spends your die for one extra attack.", feature: "War Chant" },
    ],
    recharge: [
      { level: 1, rest: true, per: "Long Rest", text: "All on a Long Rest", feature: "Bands Directive", section: "Number of Uses" },
      { level: 5, rest: true, per: "Short or Long Rest", text: "All on a Short or Long Rest", feature: "Effectiveness" },
      { level: 18, text: "Superior Directive: at the start of combat, back up to 2 uses", feature: "Superior Directive" },
    ],
  },
  // Hunter Scout [pages 56–62].
  "hunters-mark": {
    uses: [
      { name: "Hunter's Mark", level: 1, cost: "Bonus Action", dice: "1 mark", effect: "Mark a creature within 90 ft: +die damage on every hit, Advantage to find it.", feature: "Hunter's Mark", section: "You mark one creature" },
      { name: "Move the mark", level: 1, cost: "Bonus Action", dice: "Free", effect: "When the quarry drops to 0 HP, move the mark to a new creature.", feature: "Hunter's Mark", section: "You mark one creature" },
      { name: "Relentless Hunter", level: 13, cost: "Passive", dice: "Free", effect: "Taking damage can't end your mark.", feature: "Relentless Hunter" },
      { name: "Precise Hunter", level: 17, cost: "Passive", dice: "Free", effect: "Advantage on attack rolls against your quarry.", feature: "Precise Hunter" },
      { name: "Summon the Beast", level: 3, subclass: "beast-caller", cost: "Action", dice: "1 mark", effect: "Summon the Hound of Tindalos within 90 ft for a stated task.", feature: "Pact with a Beast", section: "Summoning the Beast" },
      { name: "The Beast's Brutality", level: 11, subclass: "beast-caller", cost: "Passive", dice: "Free", effect: "The Hound's first hit each turn on your quarry adds the mark's damage.", feature: "The Beasts Brutality" },
      { name: "Elite Rifleman", level: 7, subclass: "marksman", cost: "No action", dice: "1 mark", effect: "Before a rifle attack: gain its mastery, or swap it for Topple, Sap or Push.", feature: "Elite Rifleman" },
      { name: "Superior Hunter's Prey", level: 11, subclass: "marksman", cost: "Once per turn", dice: "Free", effect: "Deal the mark's damage to a second creature within 30 ft of the quarry.", feature: "Superior Hunter's Prey" },
      { name: "Deathmark Shot", level: 15, subclass: "marksman", cost: "Once per turn", dice: "1 mark", effect: "A rifle hit's damage applies up to three times, split as you like.", feature: "Deathmark Rifleman", section: "Deathmark Shot" },
      { name: "Point-Blank Retort", level: 15, subclass: "marksman", cost: "Reaction", dice: "1 mark", effect: "When hit in melee within pistol range, draw and fire one pistol attack.", feature: "Deathmark Rifleman", section: "Point-Blank Retort" },
    ],
    recharge: [{ level: 1, rest: true, per: "Long Rest", text: "All on a Long Rest (an active mark ends then too)", feature: "Hunter's Mark" }],
  },
  tireless: {
    uses: [{ name: "Temporary Hit Points", level: 10, cost: "Action", dice: "1 use", effect: "Gain 1d8 + Wisdom modifier Temporary HP.", feature: "Tireless", section: "Temporary Hit Points" }],
    recharge: [{ level: 10, rest: true, per: "Long Rest", text: "All on a Long Rest", feature: "Tireless", section: "Temporary Hit Points" }],
  },
  // Hunter Stalker [pages 63–68].
  "sneak-attack": {
    uses: [
      { name: "Sneak Attack", level: 1, cost: "Once per turn", dice: "All dice", effect: "Add the dice to a Finesse or Ranged hit with Advantage, or with an ally next to the target.", feature: "Sneak Attack" },
      { name: "Cunning Strike: Poison", level: 5, cost: "With Sneak Attack", dice: "Forgo 1d6", effect: "CON save or Poisoned for 1 minute (needs a Poisoner's Kit).", feature: "Cunning Strike", section: "Poison" },
      { name: "Cunning Strike: Trip", level: 5, cost: "With Sneak Attack", dice: "Forgo 1d6", effect: "Large or smaller: DEX save or Prone.", feature: "Cunning Strike", section: "Trip" },
      { name: "Cunning Strike: Withdraw", level: 5, cost: "With Sneak Attack", dice: "Forgo 1d6", effect: "Move half your Speed without provoking Opportunity Attacks.", feature: "Cunning Strike", section: "Withdraw" },
      { name: "Improved Cunning Strike", level: 11, cost: "With Sneak Attack", dice: "Each effect's cost", effect: "Use up to two Cunning Strike effects on one Sneak Attack.", feature: "Improved Cunning Strike" },
      { name: "Devious Strike: Daze", level: 14, cost: "With Sneak Attack", dice: "Forgo 2d6", effect: "CON save or only move, act or Bonus Action next turn.", feature: "Devious Strikes", section: "Daze" },
      { name: "Devious Strike: Obscure", level: 14, cost: "With Sneak Attack", dice: "Forgo 3d6", effect: "DEX save or Blinded until the end of its next turn.", feature: "Devious Strikes", section: "Obscure" },
      { name: "Devious Strike: Knock Out", level: 14, cost: "With Sneak Attack", dice: "Forgo 6d6", effect: "CON save or Unconscious for 1 minute or until damaged.", feature: "Devious Strikes", section: "Knock Out" },
      { name: "Surprising Strikes", level: 3, subclass: "assassin", cost: "First round", dice: "Free", effect: "A Sneak Attack hit in round one adds damage equal to your Stalker level.", feature: "Assassinate", section: "Surprising Strikes" },
      { name: "Death Strike", level: 17, subclass: "assassin", cost: "First round", dice: "Free", effect: "The target makes a CON save or the attack's damage is doubled.", feature: "Death Strike" },
    ],
    recharge: [{ level: 1, rest: true, per: "turn", text: "Once per turn, no uses to track", feature: "Sneak Attack" }],
  },
  // Hunter Bloodbound [pages 80–86].
  "blood-frenzy": {
    uses: [
      { name: "Enter Blood Frenzy", level: 1, cost: "Bonus Action", dice: "1 use", effect: "Resist Bludgeoning, Piercing, Slashing; + damage on Strength hits; Advantage on STR checks and saves.", feature: "Blood Frenzy" },
      { name: "Sane Mind", level: 1, cost: "No action", dice: "1 use", effect: "Suffer no Madness from using a Transformation's power once.", feature: "Frenzied But Sane", section: "Sane Mind" },
      { name: "Sane Body: prevent", level: 1, cost: "No action", dice: "1 use + 11 Madness", effect: "Prevent gaining Transformation Levels.", feature: "Frenzied But Sane", section: "Sane Body" },
      { name: "Sane Body: reroll", level: 1, cost: "No action", dice: "1 use", effect: "Reroll the Transformation Table in the same column; repeatable.", feature: "Frenzied But Sane", section: "Sane Body" },
      { name: "Instinctive Pounce", level: 7, cost: "With entering", dice: "Free", effect: "Move up to half your Speed as you enter Blood Frenzy.", feature: "Instinctive Pounce" },
      { name: "Relentless Blood Frenzy", level: 11, cost: "While active", dice: "Free", effect: "At 0 HP, a CON save (DC 10, +5 each time) leaves you at twice your level in HP.", feature: "Relentless Blood Frenzy" },
      { name: "Frenzy", level: 3, subclass: "path-of-the-berserker", cost: "While active", dice: "Free", effect: "Reckless Attack: first Strength hit each turn adds d6s equal to your Blood Frenzy Damage.", feature: "Frenzy" },
      { name: "Mindless Blood Frenzy", level: 6, subclass: "path-of-the-berserker", cost: "While active", dice: "Free", effect: "Immune to Mesmerized and Frightened.", feature: "Mindless Blood Frenzy" },
      { name: "Intimidating Presence (again)", level: 14, subclass: "path-of-the-berserker", cost: "No action", dice: "1 use", effect: "Restore Intimidating Presence: foes in 30 ft save or are Frightened.", feature: "Intimidating Presence" },
      { name: "Further Frenzied But Sane", level: 3, subclass: "path-of-the-blood-drunk", cost: "No action", dice: "1 use", effect: "No Madness from a Transformation's power twice while it's active.", feature: "Further Frenzied But Sane" },
      { name: "Embrace the Form", level: 6, subclass: "path-of-the-blood-drunk", cost: "No action", dice: "1 use", effect: "At Transform level 1, choose the d20 result yourself.", feature: "Embrace the Form" },
      { name: "Absolute Harmony", level: 10, subclass: "path-of-the-blood-drunk", cost: "No action", dice: "1 use", effect: "No Madness from a Transformation's power three times while it's active.", feature: "Absolute Harmony" },
      { name: "Rare Transformation", level: 14, subclass: "path-of-the-blood-drunk", cost: "Bonus Action", dice: "4 uses", effect: "Only after rolling your permanent form: four arms, 4d12 Unarmed Strikes for 3 rounds.", feature: "One Form", section: "Rare Transformation" },
    ],
    recharge: [
      { level: 1, rest: true, per: "Long Rest", text: "One on a Short Rest, all on a Long Rest", feature: "Blood Frenzy", section: "You can enter" },
      { level: 15, text: "Persistent Blood Frenzy: regain all at the start of combat, once per Long Rest", feature: "Persistent Blood Frenzy" },
    ],
  },
  // Hunter Brute [pages 49–55].
  refuse: {
    uses: [{ name: "Refuse the Bleeding", level: 2, cost: "Reaction", dice: "1 use", effect: "When you take damage, reduce it by 1d10 + your Brute level.", feature: "Refuse the Bleeding" }],
    recharge: [{ level: 2, rest: true, per: "Long Rest", text: "One on a Short Rest, all on a Long Rest", feature: "Refuse the Bleeding" }],
  },
  superiority: {
    uses: [
      maneuver("Bait and Switch", "On your turn", "Swap places with a willing creature; you or it adds the die to AC."),
      maneuver("Disarming Attack", "On a hit", "Add the die to damage; STR save or it drops an object."),
      maneuver("Distracting Strike", "On a hit", "Add the die to damage; the next attack on it by someone else has Advantage."),
      maneuver("Evasive Footwork", "Bonus Action", "Disengage and add the die to your AC until your next turn."),
      maneuver("Feinting Attack", "Bonus Action", "Advantage on your next attack on a creature within 5 ft; add the die on a hit."),
      maneuver("Goading Attack", "On a hit", "Add the die to damage; WIS save or Disadvantage against anyone but you."),
      maneuver("Lunging Attack", "Bonus Action", "Dash; add the die to a melee hit after moving 5 ft straight."),
      maneuver("Maneuvering Attack", "On a hit", "Add the die to damage; an ally uses its Reaction to move half its Speed."),
      maneuver("Menacing Attack", "On a hit", "Add the die to damage; WIS save or Frightened until your next turn ends."),
      maneuver("Precision Attack", "On a miss", "Add the die to the attack roll."),
      maneuver("Pushing Attack", "On a hit", "Add the die to damage; STR save or pushed 15 ft."),
      maneuver("Riposte", "Reaction", "When missed in melee, attack back; add the die on a hit."),
      maneuver("Sweeping Attack", "On a melee hit", "A second creature in reach takes the die as damage if the roll would hit it."),
      maneuver("Trip Attack", "On a hit", "Add the die to damage; STR save or Prone."),
    ],
    recharge: [
      { level: 3, rest: true, per: "Short or Long Rest", text: "All on a Short or Long Rest", feature: "Combat Superiority", section: "Superiority Dice" },
      { level: 15, text: "Relentless: once per turn, roll 1d8 instead of spending a die", feature: "Relentless" },
    ],
  },
  // Hunter Deepcaller [pages 69–79].
  strains: {
    uses: [
      { name: "Perform a Rite", level: 1, notSubclass: "hunter-zealot", cost: "The Rite's time", dice: "1 Strain", effect: "Perform a Rite up to your Strain Level, at your Strain Level. Madness: the Rite's printed cost, else 2.", feature: "Eldritch Comprehension", section: "Strains" },
      { name: "Break the Limits of Your Mind", level: 1, notSubclass: "hunter-zealot", cost: "The Rite's time", dice: "1 Strain", effect: "Perform a Rite above your Strain Level; Madness = Max Sanity (×2 if 2+ levels higher).", feature: "Eldritch Comprehension", section: "Break the Limits" },
      { name: "Patron's Blow", level: 3, subclass: "hunter-zealot", cost: "Once per turn", dice: "1 Strain", effect: "On a weapon or Eldritch Strike hit, +1d8 Eldritch Power per Strain level.", feature: "Strain of Devotion", section: "Patron's Blow" },
      { name: "Patron's Ward", level: 3, subclass: "hunter-zealot", cost: "Reaction", dice: "1 Strain", effect: "Reduce damage by 1d8 per Strain level + INT modifier.", feature: "Strain of Devotion", section: "Patron's Ward" },
      { name: "Patron's Step", level: 3, subclass: "hunter-zealot", cost: "Bonus Action", dice: "1 Strain", effect: "Teleport 10 ft per Strain level without provoking.", feature: "Strain of Devotion", section: "Patron's Step" },
      { name: "Fanatical Focus", level: 6, subclass: "hunter-zealot", cost: "No action", dice: "1 Strain", effect: "Reroll a failed save; on a success move half your Speed.", feature: "Fanatical Focus" },
      { name: "Zealous Presence (again)", level: 10, subclass: "hunter-zealot", cost: "Bonus Action", dice: "1 Strain", effect: "Up to eight creatures get Advantage on attacks and saves until your next turn.", feature: "Zealous Presence" },
      { name: "Unbroken Vessel", level: 20, subclass: "hunter-zealot", cost: "No action", dice: "1 Strain", effect: "In Absolute Union, drop to 1 HP instead of 0.", feature: "Absolute Union", section: "Unbroken Vessel" },
    ],
    recharge: [
      { level: 1, rest: true, per: "Short or Long Rest", text: "All on a Short or Long Rest", feature: "Eldritch Comprehension", section: "Strains" },
      { level: 2, text: "Braced Mind (Action, unlimited): regain any number, 3 Madness each", feature: "Braced Mind" },
      { level: 20, notSubclass: "hunter-zealot", text: "Eldritch Mastery: Braced Mind costs 1 Madness per Strain", feature: "Eldritch Mastery" },
    ],
  },
};
