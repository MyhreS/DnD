/**
 * The Players Card (V4.0) quick reference, transcribed from
 * docs/rules/players-card.txt, read column by column in the card's own order.
 * Wording is verbatim apart from line-wrap joins and repaired fi/fl ligatures;
 * "GM" is written as "DM" throughout, as the app always says DM.
 *
 * The card is a table summary: where it and the Core Rulebook differ, the
 * Core Rulebook controls (Core Rulebook page 5).
 *
 * Checked against the source by scripts/players-card-test.ts.
 */

/** One line on the card: a term and its short rule. */
export type PlayersCardRow = { term: string; text: string };
/** A titled block on the card, e.g. "Strength / STR" or "Attack / Main Action". */
export type PlayersCardGroup = { title: string; note?: string; rows: PlayersCardRow[] };
export type PlayersCardPage = { page: 1 | 2 | 3 | 4; title: string; groups: PlayersCardGroup[] };

const r = (term: string, text: string): PlayersCardRow => ({ term, text });

/** The abbreviations printed along every page's footer. */
export const playersCardLegend: PlayersCardRow[] = [
  r('ADV', 'Advantage'),
  r('DIS', 'Disadvantage'),
  r('PB', 'Proficiency Bonus'),
  r('M', 'Madness'),
  r('ft', 'feet'),
];

/** Weapon table row: hit · properties · mastery · weight · carry. */
const w = (name: string, hit: string, properties: string, mastery: string, lb: string, carry: string) =>
  r(name, `${hit} · ${properties} · ${mastery} · ${lb} lb · ${carry}`);

const WEAPON_COLUMNS = 'Hit · Properties • range ft · Mastery · lb · Carry';

/** Transformation table row: the d20 roll and the result at levels 1–10. */
const t = (roll: number, results: string) =>
  r(
    `d20 ${roll}`,
    results
      .split(' ')
      .map((result, i) => `${i + 1} ${result}`)
      .join(' · '),
  );

const page1: PlayersCardPage = {
  page: 1,
  title: 'Actions',
  groups: [
    { title: 'Strength', note: 'STR', rows: [r('Athletics', 'Climb, jump, swim, wrestle, break.')] },
    {
      title: 'Dexterity',
      note: 'DEX',
      rows: [
        r('Acrobatics', 'Balance, tumble, keep footing.'),
        r('Sleight of Hand', 'Pick pockets, palm, fine work.'),
        r('Stealth', 'Hide, move silently.'),
      ],
    },
    { title: 'Constitution', note: 'CON', rows: [r('Grit', 'Endure pain, strain, blood exposure.')] },
    {
      title: 'Intelligence',
      note: 'INT',
      rows: [
        r('Blood Nature', 'Blood, changes, Dreadblood anatomy. Proficient → Help Death Saves.'),
        r('Eldritch Knowledge', 'Rites, Patrons, catacombs, anomalies.'),
        r('Investigation', 'Clues, devices, texts, crime scenes.'),
        r('Old World History', 'Lost nations, families, events, cultures.'),
        r('Religion', 'Churches, cults, gods, sacred rites.'),
      ],
    },
    {
      title: 'Wisdom',
      note: 'WIS',
      rows: [
        r('Animal Handling', 'Calm, guide, read animals.'),
        r('Insight', 'Read motives, moods, behavior.'),
        r('Medicine', 'Wounds, illness, madness, cause of death.'),
        r('Perception', 'Hidden things, movement, sounds.'),
        r('Survival', 'Track, navigate, forage, hazards.'),
      ],
    },
    {
      title: 'Charisma',
      note: 'CHA',
      rows: [
        r('Deception', 'Lie, mislead, disguise intent.'),
        r('Intimidation', 'Threaten, coerce.'),
        r('Persuasion', 'Convince by honest argument.'),
        r('Presence', 'Command attention, inspire, address crowds.'),
      ],
    },
    {
      title: 'Score → modifier',
      rows: [
        r('1', '−5'),
        r('2–3', '−4'),
        r('4–5', '−3'),
        r('6–7', '−2'),
        r('8–9', '−1'),
        r('10–11', '0'),
        r('12–13', '+1'),
        r('14–15', '+2'),
        r('16–17', '+3'),
        r('18–19', '+4'),
        r('20–21', '+5'),
        r('22–23', '+6'),
        r('24–25', '+7'),
        r('26–27', '+8'),
        r('28–29', '+9'),
        r('30', '+10'),
      ],
    },
    {
      title: 'Level → proficiency bonus',
      rows: [
        r('1–4', '+2'),
        r('5–8', '+3'),
        r('9–12', '+4'),
        r('13–16', '+5'),
        r('17–20', '+6'),
        r('21–24', '+7'),
        r('25–28', '+8'),
        r('29–30', '+9'),
      ],
    },
    {
      title: 'Difficulty class',
      rows: [
        r('5', 'Very easy'),
        r('10', 'Easy'),
        r('15', 'Medium'),
        r('20', 'Hard'),
        r('25', 'Very hard'),
        r('30', 'Nearly impossible'),
      ],
    },
    {
      title: 'Attack',
      note: 'Main Action',
      rows: [
        r(
          'Weapon',
          'Draw as part of attack. Melee within reach → STR. Ranged → DEX, apply ammo, range & cover. Roll d20 + mod + PB if proficient. Hit → weapon dice + same mod. Gear p. 4.',
        ),
        r('Unarmed', 'd20 + STR mod + PB. Hit → 1 + STR mod Bludgeoning.'),
        r('Grapple', 'Unarmed option, free hand, target ≤1 size larger. Athletics vs Athletics or Acrobatics → Grappled.'),
        r(
          'Keep hold',
          'Each damaging hit or instance → CON save DC ½ damage taken, round down, max 30. Combine types per hit. Fail → release all.',
        ),
        r('Escape', 'Athletics or Acrobatics vs holder’s Athletics → free. Other restraints use their own rules.'),
        r('Shove', 'Athletics vs Athletics or Acrobatics → push 5 ft back or sideways, or knock Prone.'),
        r(
          'Haul down',
          'Free hand. Pull adjacent target into your space as you fall back. Both move 5 ft & fall Prone. Unwilling → your Athletics vs Athletics or Acrobatics.',
        ),
      ],
    },
    {
      title: 'Move',
      note: 'Main Action',
      rows: [
        r('Dash', 'Add your Speed to movement this turn.'),
        r(
          'Sprint',
          'Immediately move 3× modified Speed. Reuse next turn. End turn → CON save 15 or +1 Exhaustion. Rest 10 min per Sprint level removed.',
        ),
        r('Overrun', 'Athletics vs enemy Athletics → pass through this turn.'),
        r('Tumble', 'As Overrun, both use Acrobatics.'),
        r(
          'Climb foe',
          'Enter space of foe ≥2 sizes larger. Athletics or Acrobatics vs its Acrobatics → cling, move with it, ADV melee vs it. Foe’s Action → repeat contest to throw you adjacent.',
        ),
      ],
    },
    {
      title: 'Special',
      note: 'Main Action',
      rows: [
        r('Rite', 'Begin or perform per listed time. Spend required Strain. Whisper → use known Whisper’s time.'),
        r('Rite rolls', 'Rites & Whispers use performing ability mod + PB for attacks. Save DC = 8 + that bonus.'),
        r('Class', 'Use a feature with the stated action cost.'),
        r(
          'Ready',
          'Declare observable trigger + action or move. React right after trigger. Rite → pay now, Concentrate until trigger or next turn starts. Break or expire → lose Rite & cost.',
        ),
      ],
    },
    {
      title: 'Reaction',
      note: 'refresh at turn start',
      rows: [
        r(
          'Opportunity',
          'Visible creature willingly leaves reach → 1 melee attack just before exit. No forced moves or teleports.',
        ),
        r(
          'Trigger',
          'Once until next turn starts, use a triggered feature, Reaction Rite or Whisper, or release Ready (action or move ≤ Speed).',
        ),
      ],
    },
    {
      title: 'Tactics',
      note: 'Main Action',
      rows: [
        r('Blood-Tense', 'Blood-Tensed through next turn’s end (p. 3).'),
        r('Disengage', 'Your movement provokes no opportunity attacks for the rest of this turn.'),
        r(
          'Dodge',
          'Until next turn, visible attackers have DIS vs you. ADV on DEX saves. Ends if Incapacitated or Speed 0.',
        ),
        r(
          'Help',
          'Assist an ally in a skill you’re proficient in → ADV on next such check before your next turn. Blood Nature proficiency → instead aid a Dying creature in reach on its next Death Save in that window.',
        ),
        r('Distract', 'Presence vs adjacent foe’s Insight → an ally has ADV on its next attack against that foe.'),
        r(
          'Taunt',
          'Target within 30 ft must see or hear you, never mindless. Presence vs Insight, target wins ties → Taunted through end of its next turn.',
        ),
        r(
          'Hide',
          'Out of sight + heavily obscured or ≥¾ cover. Roll Stealth → Invisible to those unable to see you. Total sets Perception DC & carries into ambush. Ends if found, seen, attacking, using harmful Rite, louder than whisper or no longer eligible. No extra turn midfight.',
        ),
        r(
          'Brace',
          'Speed 0 until next turn. Resist all except Acid, Poison, Thunder & Mind. Halve once only. Ends if Incapacitated.',
        ),
      ],
    },
    {
      title: 'Interact',
      note: 'Main Action',
      rows: [
        r(
          'Search',
          'WIS skill except Animal Handling → find hidden details. Skill choice changes what a body reveals.',
        ),
        r('Study', 'Any INT skill → interpret information.'),
        r('Communicate', 'Any CHA skill → extended lie, threat, command or appeal. Brief speech is free.'),
        r(
          'Pickpocket',
          'Reachable item only. Sleight of Hand ≥ 10 + target’s Perception mod → steal unnoticed. Fail → caught, no item. Distraction may give ADV, suspicion or secured item DIS.',
        ),
        r(
          'Utilize',
          'One free simple use on your turn. Draw and/or stow one weapon, open unlocked door, pick up or retrieve accessible item. Main Action for second use, complex task, check or listed Utilize cost. Specific action overrides.',
        ),
      ],
    },
    {
      title: 'Bonus Action',
      note: 'one if granted',
      rows: [
        r(
          'Offhand',
          'After attacking with a Light melee weapon, attack once with another Light melee weapon in other hand. No positive damage mod. Either can be thrown if Thrown.',
        ),
        r('Rite', 'Use a Bonus Action Rite or Whisper. Only other Rite this turn may be a Main Action Whisper.'),
        r('Class', 'Use a feature granting a Bonus Action.'),
      ],
    },
  ],
};

const page2: PlayersCardPage = {
  page: 2,
  title: 'Movement & Pursuit',
  groups: [
    {
      title: 'Movement',
      note: 'split around actions',
      rows: [
        r('Speed', 'Move up to Speed. Swap speeds → subtract distance already moved. Normal cost 1 ft per ft.'),
        r('Pass through', 'Ally, Incapacitated, Tiny or ≥2 sizes apart. Normally can’t end in another’s space.'),
        r(
          'Double cost',
          'Crawl, swim, climb, Difficult Terrain, drag grappled foe. No terrain stacking. Ignore terrain flying or levitating above it. Normal drag if Tiny cargo or ≥2 sizes smaller.',
        ),
        r(
          'Climb / swim',
          'Matching Speed → normal cost. Ordinary climb free of checks. Hard climb or rough water → Athletics 15, DM adjusts. Climb fail 1–4 wastes movement, 5+ → fall.',
        ),
        r('Prone', 'Drop free, stand for ½ Speed. Neither at Speed 0.'),
        r('Fall', '1d6 Bludgeoning per full 10 ft, max 20d6. Damage → land Prone.'),
      ],
    },
    {
      title: 'Jump',
      note: '1 ft per foot jumped',
      rows: [
        r('Long', 'Run 10 ft first: STR score · Standing: ½ distance'),
        r('High', 'Run 10 ft first: 3 + STR mod · Standing: ½ height'),
        r(
          'Note',
          'DM may call for Athletics 10 over a low obstacle on a Long Jump or Acrobatics 10 to land upright in Difficult Terrain.',
        ),
      ],
    },
    {
      title: 'Space',
      note: 'controlled / not height · size → square side · grid',
      rows: [
        r('Tiny', '2½ ft square · 4 per square'),
        r('Small / Medium', '5 ft square · 1×1'),
        r('Large', '10 ft square · 2×2'),
        r('Huge', '15 ft square · 3×3'),
        r('Gargantuan', '20+ ft square · 4 × 4 or more'),
      ],
    },
    {
      title: 'Riding',
      rows: [
        r(
          'Get on / off',
          '½ Speed, enough movement, Speed >0. Willing mount within 5 ft, suitable build, ≥1 size larger.',
        ),
        r(
          'Trained',
          'Shares your turn. Direct its Speed + Dash, Disengage or Dodge. Keep your Action. Own movement only to dismount. Use mount’s space for position, reach & range.',
        ),
        r('Independent', 'Own choices & turn within side’s group. Doesn’t set Hunter DC.'),
        r('Targets', 'Attack either, including when mount provokes. Areas can hit both.'),
        r(
          'Fall off',
          'Either knocked Prone or mount moved unwillingly → DEX save 10. Fail → Prone in empty space within 5 ft.',
        ),
      ],
    },
    {
      title: 'Unsafe rest',
      note: 'on watch',
      rows: [
        r(
          'Guards',
          'Any number. Guards stay awake, no benefits, count Sleepless, check for danger. DM preselects danger, rolls once. Listed result interrupts. Ambush uses what everyone detected.',
        ),
        r('0 guards', 'Interrupted on 1–10'),
        r('1 guard', 'Interrupted on 1–6'),
        r('2 guards', 'Interrupted on 1–3'),
        r('3+ guards', 'Interrupted on 1'),
      ],
    },
    {
      title: 'Sight & concealment',
      rows: [
        r('Bright', 'Normal vision. Twilight, lit radius of torch, lantern or fire.'),
        r('Light obscurity', 'Dim light, patchy fog, moderate leaves → DIS sight Perception.'),
        r(
          'Heavy obscurity',
          'Darkness, opaque fog, dense leaves → effectively Blinded. Unlit vaults, night except strong moonlight, magical darkness.',
        ),
        r('Blindsight', 'Perceive without sight within radius.'),
        r(
          'Darkvision',
          'In range, dim → bright. Dark → dim gray, DIS sight Perception. Normal beyond. Specific blocks override.',
        ),
        r('Truesight', 'In range, see true forms, Invisible objects & creatures, natural & unnatural darkness.'),
        r(
          'Attack',
          'Only you see → ADV. Only foe sees → DIS. Both or neither see → normal. Guess wrong space → miss. Sight effects need visible target.',
        ),
      ],
    },
    {
      title: 'Cover',
      note: 'AC & DEX saves',
      rows: [
        r('½ cover', '+2'),
        r('¾ cover', '+5'),
        r('Total', 'No direct target'),
        r('Note', 'Area effects can reach behind total cover.'),
        r(
          'Take cover',
          'Spend 25 ft beside cover → ½ to ¾ or ¾ to total. Ends on moving, before attacking, if Incapacitated or at start of next turn.',
        ),
      ],
    },
    {
      title: 'Difficult shots',
      rows: [
        r(
          'Line of fire',
          'Trace center → target center → 5 ft beyond. Intervening creature gives ½. Sharing target space or grappling either way gives ¾.',
        ),
        r(
          'In front',
          'Miss only due to creature cover → same roll vs nearest intervening creature’s AC. Hit it instead if sufficient.',
        ),
        r(
          'Behind',
          'First space behind grants no cover. Miss by 1–2 and meet rear creature’s AC → hit it. Adjacent safe unless line crosses space.',
        ),
      ],
    },
    {
      title: 'Chase',
      note: 'track from zero',
      rows: [
        r(
          'Start',
          'Use existing order or saved Hunters vs new groups. No opening turns or opportunity attacks between participants. Any action allowed. Dash or Sprint for distance.',
        ),
        r(
          'Zero',
          'Exploration or social → quarry’s pre-Sprint location. Combat → map exit edge. Players track Hunters, DM tracks NPCs.',
        ),
        r(
          'Escape',
          'Round end, unseen by all pursuers → Stealth vs highest pursuing Passive Perception when they catch up. ADV crowd, noise or obstruction. DIS open, quiet or lead pursuer proficient in Survival. End on escape, capture or inability to flee.',
        ),
        r('Unseen past', 'Sparse 500 ft / normal 300 ft / dense 100 ft.'),
        r('Ranged', 'Open → no cover. Normal → ½ beyond 30 ft, ¾ beyond 100 ft. Cluttered → always ¾.'),
      ],
    },
    {
      title: 'Delve',
      note: '6 Stretches = 1 hour',
      rows: [
        r(
          'Each 10 min',
          'Each Hunter declares an action. DM resolves. Rest 1 Stretch per hour or +1 Exhaustion. Remove 1 per 10 min rest.',
        ),
      ],
    },
    {
      title: 'Chase complications',
      note: 'd20 · Mens Rea · Test / DC → Consequence',
      rows: [
        r(
          'Hazard',
          'Before each Sprint the DM rolls, describes & resolves the hazard, setting damage as needed. Ability = save, skill = check. Pick one listed skill. Listed cost on failure. 11–20 clear in both tables.',
        ),
        r('1 · Blocked street', 'Deception, Intimidation, Persuasion 15 → −30 ft'),
        r('2 · Cart / barricade', 'Athletics or Acrobatics 15 → −30 ft'),
        r('3 · Collapse', 'DEX 15 → 1d12 blunt + Prone'),
        r('4 · Maze', 'Investigation 10 → −25 ft'),
        r('5 · Flooded gap', 'Athletics 12 → −10 ft + Prone'),
        r('6 · Rotten door', 'STR 10 → Prone'),
        r('7 · Panic', 'Athletics, Acrobatics or Presence 10 → −15 ft'),
        r('8 · Slick ground', 'DEX 10 → Prone'),
        r('9 · Chains / signs', 'Acrobatics 12 → 1d4 blunt'),
        r('10 · Rotten boards', 'Detour or smash through → −15 ft or 1d10 blunt'),
      ],
    },
    {
      title: 'Chase complications',
      note: 'd20 · Wilderness · Test / DC → Consequence',
      rows: [
        r('1 · Snare¹', 'DEX 15 → Restrained'),
        r('2 · Ravine', 'Perception 15 → −15 ft + Prone'),
        r('3 · False trail', 'Survival 15 → −30 ft'),
        r('4 · Collapse', 'DEX 15 → −10 ft, 3d4 blunt²'),
        r('5 · Branch', 'STR 15 → Back 10 ft, 1d8 blunt²'),
        r('6 · Insects', '+3 to hit → 1d4 Poison on hit'),
        r('7 · Tree / boulder', 'Athletics, Acrobatics or Survival 15 → −20 ft'),
        r('8 · Thorns', 'DEX 10 → 1d10 Slash, −5 ft'),
        r('9 · Mud / stones', 'DEX 10 → Prone'),
        r('10 · Undergrowth', 'Survival or Acrobatics 10 → −15 ft'),
        r('Note', '¹ Escape Action → Athletics or Acrobatics 10. ² Also Prone.'),
      ],
    },
    {
      title: 'Rest',
      note: 'start with ≥1 HP',
      rows: [
        r(
          'Safety',
          'Hunters can sleep even outside safety. Ordinary humans cannot. DM designates Safe Zones. Lodge always safe. Locked room or camp ≠ automatically safe.',
        ),
        r(
          'Short • 1 h',
          'Light activity. Refresh Short features, −1 Transformation level, −6 Sleepless, −1 Exhaustion. Safe only → spend ≤ PB Hit Dice, heal each roll + CON mod (min 1 each).',
        ),
        r('Break', 'Combat, chase, damage, non-Whisper Rite or exertion → no benefits.'),
        r(
          'Long • 8+ h',
          'Sleep ≥6 h (Unconscious), light activity ≤2 h. Wait 16 h before next. Restore scores, HP max, Long features & Not Tonight! Clear Transformations, Sleepless & Blood Tinge. Reduce M by Sanity die + WIS mod, floor 0.',
        ),
        r(
          'Recovery',
          'Safe → all HP & Hit Dice. Unsafe → heal ½ max HP, no dice. Exhaustion → −1 (Rest p. 25) or clear all (condition p. 21). Ask DM.',
        ),
        r(
          'Break',
          'Initiative roll, damage, non-Whisper Rite or 1 h walking/exertion → resume with +1 h per break. After ≥1 h gain unsafe Short benefits.',
        ),
        r('Initiative', 'Reroll after completed rest only. Interruption or awake guard → retain totals.'),
      ],
    },
  ],
};

const page3: PlayersCardPage = {
  page: 3,
  title: 'Survival & Madness',
  groups: [
    {
      title: 'Conditions',
      note: 'apply nested effects',
      rows: [
        r(
          'Duration',
          'Track each duration until its source ends or removes it. Repeats don’t stack except Exhaustion. If one grants another, apply both.',
        ),
      ],
    },
    {
      title: 'Impairments',
      rows: [
        r('Blinded', 'Cannot see. Sight checks fail. Your attacks DIS, incoming ADV.'),
        r('Deafened', 'Cannot hear. Hearing checks fail.'),
        r('Mesmerized', 'Can’t attack or target mesmerizer with harm. They have ADV to influence you socially.'),
        r('Frightened', 'Fear source visible → DIS checks & attacks. Never willingly approach, even out of sight.'),
        r(
          'Incapacitated',
          'No actions, Bonus Actions, Reactions or speech. Lose Concentration. DIS on new Initiative rolls only.',
        ),
        r('Stunned', 'Incapacitated. Fail STR & DEX saves. Incoming attacks ADV.'),
        r('Paralyzed', 'All Stunned effects + Speed 0. Hits within 5 ft crit.'),
        r('Restrained', 'Speed 0. Incoming attacks ADV. Your attacks & DEX saves DIS.'),
        r('Unconscious', 'Paralyzed effects + Prone. Drop held items. Unaware. Stay Prone when you wake.'),
      ],
    },
    {
      title: 'Battlefield states',
      rows: [
        r(
          'Blood-Tensed',
          'Incoming ADV. Next melee weapon attack by end of next turn → 3× normal weapon dice on hit. Choose DIS before rolling for 4× only if actually at DIS. Extras & mods once. Apply crit normally. Ends hit or miss.',
        ),
        r(
          'Demoralized',
          'No Reactions. Once after your successful D20 Test, Warden may subtract attached Bands Directive die, possibly reversing success. Spend die & end, else expires end of Warden’s next turn.',
        ),
        r(
          'Flanked',
          'Two adjacent melee threats opposite sides or corners, each no more than 1 size smaller → enemies have melee ADV.',
        ),
        r(
          'Surrounded',
          '≥4 eligible enemies on 4 distinct sides of occupied area → enemy melee ADV, no Reactions.',
        ),
        r(
          'Grappled',
          'Speed fixed at 0. DIS attacks vs anyone except holder. Escape p. 1. Ends on release, holder Incapacitated or beyond grapple reach. Drag p. 2.',
        ),
        r('High Ground', '≥5 ft above target → rifle attacks +1 vs it. Never stacks.'),
        r(
          'Invisible',
          'Those unable to see you can’t target you with sight effects. ADV vs those who can’t see you, their attacks DIS.',
        ),
        r('Prone', 'Crawl or stand only. Your attacks DIS. Incoming within 5 ft ADV, farther DIS.'),
        r(
          'Aiming Prone',
          'Prone with rifle → spend ½ Speed, then Speed 0 this turn. Next rifle attack this turn gets ADV instead of DIS and +1, then turn ends. Move, stand or lose rifle to end aim. Aiming alone doesn’t end Prone.',
        ),
        r(
          'Taunted',
          'Next turn move & attack or use harmful Rite against source ≥1× if legal. Avoid obvious hazards. If still unable to perceive or target after moving, act normally. Ends on attacking source, turn end or source Incapacitated.',
        ),
      ],
    },
    {
      title: 'Death’s Door',
      note: 'resolve in order',
      rows: [
        r(
          'Not Tonight!',
          'Start with 1, max 1. Mandatory, no action. If damage drops you from ≥1 HP to 0, apply reductions & all parts of that hit, then spend to stay at 1 HP even vs instant death. Other effects remain. Gain Blood Tinge if eligible. No use at 0 HP or vs non-damage death.',
        ),
        r(
          'Blood Tinge',
          'Damage leaves 1–9 HP → gain 1 once per round, max 1. Spend free after rolling, before resolution, to reroll one of your dice. Keep new result. Lose unused at Long Rest.',
        ),
        r('Instant death', 'After reaching 0, leftover damage ≥ max HP kills. At 0, damage ≥ max HP also kills.'),
        r(
          'Dying',
          '0 HP alive → Unconscious. Start each turn roll d20. 10+ success, <10 failure. Track nonconsecutive results. At 0, damage adds 1 failure, crit adds 2.',
        ),
        r('Natural 1', '2 failures'),
        r('Natural 20', '1 HP, awake'),
        r('3 successes', 'Stable'),
        r('3 failures', 'Dead'),
        r(
          'Help',
          'Blood Nature proficiency + reach → Help grants ADV next Death Save before helper’s next turn. Use chosen die. No automatic stability.',
        ),
        r(
          'Stabilize',
          'Action → Medicine 10. Stable or healed → end Dying, clear tallies. Stable at 0 stays Unconscious, damage restarts Dying. Unhealed → 1 HP after 1d4 h.',
        ),
      ],
    },
    {
      title: 'Favor',
      note: 'maximum 2',
      rows: [
        r(
          'Award',
          'DM may reward exceptional duty or service to the Hunt individually or Band-wide. Record it. Excess lost.',
        ),
        r(
          'On death',
          'Spend 1 immediately or die normally. Body & carried gear vanish. Stay dead until Band completes next Long Rest. Interrupted → still spent, wait for completion.',
        ),
        r(
          'Return',
          'Empty space at rest site. Gain that rest’s benefits. Clear Dead, Dying, Unconscious & Death Saves. Recover gear worn or carried at death, never spent, consumed, lost or destroyed gear. Insight resets to current level minimum. No level loss.',
        ),
        r(
          'Band wiped',
          'All who spent Favor return after 8 h at last Safe Zone where Band completed Long Rest. Gain safe Long Rest.',
        ),
      ],
    },
    {
      title: 'Level → minimum Insight',
      rows: [
        r('1', '0'),
        r('2', '6'),
        r('3', '15'),
        r('4', '30'),
        r('5', '50'),
        r('6', '75'),
        r('7', '105'),
        r('8', '140'),
        r('9', '180'),
        r('10', '225'),
        r('11', '275'),
        r('12', '330'),
        r('13', '390'),
        r('14', '455'),
        r('15', '525'),
        r('16', '600'),
        r('17', '680'),
        r('18', '765'),
        r('19', '855'),
        r('20', '950'),
      ],
    },
    {
      title: 'Hazards & afflictions',
      rows: [
        r('Exhaustion', 'Per level −2 all D20 Tests, −5 ft every Speed. Level 6 death. Rest rulings p. 2.'),
        r('Poisoned', 'DIS attacks & ability checks. Poison damage → CON save 10 or Poisoned.'),
        r(
          'Suffocating',
          'Hold breath 10 × (1 + CON mod) rounds, min 5. Then +1 Exhaustion each turn end. Air clears only suffocation levels.',
        ),
        r(
          'Underwater',
          'No Swim Speed → melee weapon DIS except Piercing. Ranged weapons DIS in normal range, miss beyond. Resist Fire.',
        ),
      ],
    },
    {
      title: 'Sleepless',
      note: 'count hours',
      rows: [
        r(
          'Gain',
          '+1 per hour outside rests. First hour of Short Rest pauses gain, no immediate removal. Consecutive Shorts count as one until Long. Completed rest reductions p. 2.',
        ),
        r('24+', 'Sleepless at 24. Take 1d4 M at 24, 30, 36, 42 & every 6 more. Below 24 ends condition, M remains.'),
      ],
    },
    {
      title: 'Insane',
      note: 'Madness ≥ max Sanity',
      rows: [
        r('On entry', 'Roll d100 below. Keep quirk until M drops below max Sanity. Then Insane ends immediately.'),
        r(
          'Cracked Perception',
          'ADV Perception & Eldritch Knowledge to spot unnatural things, hidden entities, dream architecture, impossible movement or occult distortions.',
        ),
        r(
          'Madness d8',
          'Once per turn on Attack action or harmful Rite, choose target or area first, then roll before resolving.',
        ),
        r('Star ×3', 'Resolve normally.'),
        r(
          'Blank ×3',
          'Target nearest ally, choose ties. If none in range use movement to bring one within reach. Still none → target yourself.',
        ),
        r('Eye ×2', 'End turn with no effect or reroll. Second Eye → take Sanity die in Mind damage & +1 M.'),
        r('Lost', 'Lost & Lost: Second Threshold → triggers and effects on Hidden Condition Sheet only.'),
      ],
    },
    {
      title: 'Insane quirks',
      note: 'd100',
      rows: [
        r(
          '01–10 · Bound Shadow',
          'Bind to Hunter of player immediately left when rolled. Use movement to end each turn within 5 ft if possible. Don’t willingly stray farther unless no legal alternative.',
        ),
        r(
          '11–18 · Burden Hunger',
          'Keep all unattended portable finds until Encumbered or worse. No slot → seek another item. Resumes when lighter. In combat only take items in reach or on your route.',
        ),
        r(
          '19–28 · Compulsive Falsehood',
          'All factual claims must be false. Questions, commands, noise & silence allowed.',
        ),
        r(
          '29–36 · Paranoid Contrarian',
          'Assume manipulation. Refuse all direct instructions. Attempt clear, reasonably safe opposite.',
        ),
        r(
          '37–48 · Gallows Mirth',
          'Take nothing seriously. Worse danger, tragedy or solemnity seems funnier. Fear & consequences still apply.',
        ),
        r('49–54 · Voiceless', 'No intelligible words. Gesture or make noise. Rites work unless speech required.'),
        r('55–64 · One-Word Mind', 'One word until someone else speaks or your next turn starts.'),
        r(
          '65–69 · Compulsive Obedience',
          'Follow first clear order until done, impossible or replaced. DM exempts obvious immediate self-destruction.',
        ),
        r(
          '70–81 · Predatory Urge',
          'Every combat turn attack or use harmful Rite against enemy. If impossible use actions & movement to set up next turn.',
        ),
        r(
          '82–91 · Sir Deadly Blade of the Night',
          'Your new name must start every sentence to you. Otherwise ignore it and reply only “Excuse me. My name is Sir Deadly Blade of the Night.” if able.',
        ),
        r('92–95 · Ruined Presence', '−5 CHA checks & saves. Derived stats, resources, Rites & features unchanged.'),
        r('96–100 · Blood Revulsion', 'Refuse Bloodvials. Resist administration while conscious & able.'),
      ],
    },
  ],
};

const page4: PlayersCardPage = {
  page: 4,
  title: 'Arms & Blood',
  groups: [
    {
      title: 'Weapons',
      note: `simple melee · ${WEAPON_COLUMNS}`,
      rows: [
        w('Club', '1d4 B', 'Light', 'Slow', '2', 'S'),
        w('Dagger', '1d4 P', 'Finesse, Light, Thrown 20/60', 'Nick', '1', 'S'),
        w('Greatclub', '1d8 B', 'Two-handed', 'Push', '10', 'O'),
        w('Handaxe', '1d6 S', 'Light, Thrown 20/60', 'Vex', '2', 'S'),
        w('Javelin', '1d6 P', 'Thrown 30/120', 'Slow', '2', 'Back'),
        w('Light hammer', '1d4 B', 'Light, Thrown 20/60', 'Nick', '2', 'S'),
        w('Mace', '1d6 B', '—', 'Sap', '4', 'S'),
        w('Sickle', '1d4 S', 'Light', 'Nick', '2', 'S'),
        w('Spear', '1d6 P', 'Thrown 20/60, Versatile d8', 'Sap', '3', 'O'),
      ],
    },
    {
      title: 'Simple ranged',
      note: WEAPON_COLUMNS,
      rows: [w('Throwing knife', '1d4 P', 'Finesse, Thrown 20/60', 'Vex', '¼', 'I')],
    },
    {
      title: 'Martial melee',
      note: WEAPON_COLUMNS,
      rows: [
        w('Battleaxe', '1d8 S', 'Versatile d10', 'Topple', '4', 'S'),
        w('Flail', '1d8 B', '—', 'Sap', '2', 'S'),
        w('Glaive', '1d10 S', 'Heavy, Reach, Two-handed', 'Graze', '12', 'O'),
        w('Greataxe', '1d12 S', 'Heavy, Two-handed', 'Cleave', '14', 'O'),
        w('Greatsword', '2d6 S', 'Heavy, Two-handed', 'Graze', '14', 'O'),
        w('Halberd', '1d10 S', 'Heavy, Reach, Two-handed', 'Cleave', '12', 'O'),
        w('Longsword', '1d8 S', 'Versatile d10', 'Sap', '3', 'S'),
        w('Maul', '2d6 B', 'Heavy, Two-handed', 'Topple', '14', 'O'),
        w('Morningstar', '1d8 P', '—', 'Sap', '4', 'S'),
        w('Pike', '1d10 P', 'Heavy, Reach, Two-handed', 'Push', '12', 'O'),
        w('Rapier', '1d8 P', 'Finesse', 'Vex', '2', 'S'),
        w('Scimitar', '1d6 S', 'Finesse, Light', 'Nick', '3', 'S'),
        w('Shortsword', '1d6 P', 'Finesse, Light', 'Vex', '2', 'S'),
        w('Trident', '1d8 P', 'Thrown 20/60, Versatile d10', 'Topple', '12', 'O'),
        w('Warhammer', '1d8 B', 'Versatile d10', 'Push', '5', 'S'),
        w('War pick', '1d8 P', 'Versatile d10', 'Sap', '2', 'S'),
        w('Whip', '1d4 S', 'Finesse, Reach', 'Slow', '3', 'S'),
      ],
    },
    {
      title: 'Martial ranged',
      note: `bullet ammunition · ${WEAPON_COLUMNS}`,
      rows: [
        w('Hunter rifle', '1d10 P', '100/400, Two-handed', 'Slow', '10', 'Back'),
        w('Pistol', '1d10 P', '30/90', 'Vex', '3', 'S'),
        r(
          'Silver bullets',
          'I • same weight & use as standard bullets. Vs Dreadblood or Silver weakness → +4d6 Acid instead of double damage.',
        ),
      ],
    },
    {
      title: 'Damage types',
      rows: [
        r('Physical', 'B Bludgeoning • impact, falls. P Piercing • punctures, bites. S Slashing • blades, claws.'),
        r(
          'Elemental',
          'Acid • corrosion. Cold • chill. Fire • flame. Lightning • bolt. Thunder • concussive sound. Poison • venom or gas, CON save 10 or Poisoned.',
        ),
        r('Other', 'Mind • mental strain. Eldritch Power • pure force, varies by being.'),
      ],
    },
    {
      title: 'Hunter gear',
      note: 'lb each',
      rows: [
        r('Carry', 'I Insignificant • S Significant • O Oversized'),
        r('Back', 'Significant carried on back'),
      ],
    },
    {
      title: 'Insignificant',
      note: 'I',
      rows: [
        r('—', 'Antitoxin, bell, candle, ink, ink pen, map, paper, parchment, basic poison, signal whistle, string, vial'),
        r('1 lb', 'Acid, flask, lock, mirror, oil, tinderbox'),
        r('2 lb', 'Ball bearings, caltrops'),
        r('3 lb', 'Net'),
        r('5 lb', 'Iron spikes'),
        r('6 lb', 'Manacles'),
      ],
    },
    {
      title: 'Significant',
      note: 'S',
      rows: [
        r('1 lb', 'Lamp, torch'),
        r('2 lb', 'Glass bottle, bullseye lantern, hooded lantern'),
        r('4 lb', 'Grappling hook, jug'),
        r('5 lb', 'Block and tackle, book, crowbar, rope, shovel (back), full waterskin'),
        r('10 lb', 'Chain'),
        r('25 lb', 'Hunting trap'),
      ],
    },
    {
      title: 'Oversized',
      note: 'O',
      rows: [
        r('2 lb', 'Basket, bucket'),
        r('7 lb', 'Pole'),
        r('10 lb', 'Iron pot'),
        r('25 lb', 'Chest, ladder'),
        r('35 lb', 'Portable ram'),
        r('70 lb', 'Barrel'),
      ],
    },
    {
      title: 'Load',
      note: 'lb vs STR score',
      rows: [
        r('≤ 2×', 'Featherweight +5 ft. Above 2× through 5× normal.'),
        r('> 5×', 'Encumbered −10 ft. DIS Acrobatics, Stealth & DEX saves.'),
        r('> 10×', 'Heavily Encumbered −20 ft. DIS STR & DEX checks, attacks & saves.'),
        r('> 15×', 'Over capacity. Cannot carry normally.'),
      ],
    },
    {
      title: 'Bloodvials',
      note: 'benefit, then Grit',
      rows: [
        r('Tainted', 'Heal HP 2d4 + 2 · M −2 · DC 10 · Fail • level / M +1 / +3'),
        r('Stirred', 'Heal HP 4d4 + 4 · M −4 · DC 15 · Fail • level / M +1 / +6'),
        r('Concentrated', 'Heal HP 8d4 + 8 · M −8 · DC 20 · Fail • level / M +2 / +10'),
        r('Pure Old', 'Heal HP All · M Clear · DC 25 · Fail • level / M +6 / +15'),
        r('Pure Old alternative', 'Instead revive a creature Dead ≤1 round at 1 HP. Still check Grit.'),
      ],
    },
    {
      title: 'Transformation',
      note: 'd20 ↓ level → (levels 1–10)',
      rows: [
        t(1, 'Lust Lust Lost Lost Lost Lost Lost Lost Lost Lost'),
        t(2, 'Arm Lust Lust Lost Lost Lost Lost Lost Lost Lost'),
        t(3, 'Bite Arm Lust Link Lost Lost Lost Lost Lost Lost'),
        t(4, 'Eyes Bite Lust Lust Link Lost Lost Lost Lost Lost'),
        t(5, 'Ears Eyes Arm Lust Lust Link Lost Lost Lost Lost'),
        t(6, '– Eyes Arm Lust Lust Lust Link Lost Lost Lost'),
        t(7, '– Ears Bite Lust Lust Lust Lust Link Lost Lost'),
        t(8, '– Ears Bite Arm Lust Lust Lust Lust Lost Lost'),
        t(9, '– – Eyes Arm Arm Lust Lust Lust Lost Lost'),
        t(10, '– – Eyes Bite Arm Arm Arm Arm Link Link'),
        t(11, '– – Ears Bite Arm Arm Arm Arm Arm Arm'),
        t(12, '– – Ears Eyes Bite Arm Arm Arm Arm Arm'),
        t(13, '– – – Eyes Bite Arm Arm Arm Arm Arm'),
        t(14, '– – – Ears Bite Bite Bite Bite Arm Arm'),
        t(15, '– – – Ears Eyes Bite Bite Bite Arm Arm'),
        t(16, '– – – Fast Eyes Bite Bite Bite Bite Bite'),
        t(17, '– – – – Ears Bite Bite Bite Bite Bite'),
        t(18, '– – – – Ears Eyes Eyes Eyes Eyes Eyes'),
        t(19, '– – – – Fast Ears Ears Ears Ears Ears'),
        t(20, '– – – – – Fast Fast Fast Fast Fast'),
      ],
    },
    {
      title: 'Effects',
      note: '+M on gaining',
      rows: [
        r('– / Lost', '“–” → no active change. Lost → Hidden Condition Sheet.'),
        r('Ears +2', 'Dreadblood Ears • +2 Perception & passive. Before Perception check, pay 1 M for ADV.'),
        r('Eyes +2', 'Dreadblood Eyes • Action + 1 M → Blindsight 30 ft for 10 rounds.'),
        r(
          'Fast +1',
          'Dreadblood Speed • once/turn pay 1 M for Bonus Action Dash and/or no opportunity attacks from movement this turn.',
        ),
        r(
          'Bite +3',
          'Blood Fangs • once/turn replace one Attack action strike. 5 ft, STR + PB, 4d3 Piercing. If target has blood heal damage dealt. +1 M hit or miss. d6 pairs 1–2 / 3–4 / 5–6 → 1 / 2 / 3.',
        ),
        r(
          'Arm +4',
          'Mutated Arm • once/turn before melee weapon or unarmed attack pay 1 M for +5 ft reach. Hit → extra 1d12 weapon type or unarmed +3d12 Slashing.',
        ),
        r(
          'Lust',
          'Blood Lust • no active change. Immediately drink another vial free or +5 M (mandatory if none). Resolve each vial & change fully before next choice. Can chain.',
        ),
        r(
          'Link +6',
          'Dreadlord Connection • Action + 3 M. All other non-Deafened Humans & Dreadblood within 30 ft, allies too, WIS save 15. Fail → +4 M if tracked, 1d10 + STR mod Mind (min 1), no Action next turn. Success → unaffected.',
        ),
      ],
    },
  ],
};

export const playersCard: PlayersCardPage[] = [page1, page2, page3, page4];
