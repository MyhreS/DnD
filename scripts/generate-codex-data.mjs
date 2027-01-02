import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

/**
 * The current player-facing sources are addressed by an explicit, hard-coded
 * allowlist. The directory is NEVER globbed: `docs/rules/hidden-condition-sheet.txt`
 * is DM-only and must never be opened, copied, or parsed by this generator.
 */
const SOURCES = [
  {
    id: "core-rulebook",
    file: "docs/rules/core-rulebook.txt",
    title: "C&S Core Rulebook",
    shortLabel: "Core Rulebook",
    kind: "core rulebook",
    authority: "current game-maker source",
    audience: "player",
    description: "The current Core Rulebook (Beta V4.0): 126 numbered pages plus two inserted pages (13-2, 16-2) — core mechanics, combat, initiative, chases, conditions, equipment, rest and transformation.",
    pageCount: 126,
  },
  {
    id: "book-of-the-deepcaller",
    file: "docs/rules/book-of-the-deepcaller.txt",
    title: "C&S Book of the Deepcaller",
    shortLabel: "Deepcaller Book",
    kind: "rite book",
    authority: "current game-maker source",
    audience: "player",
    description: "The current fifteen-page Book of the Deepcaller (Beta V4.0), containing twenty-three leveled Rites.",
    pageCount: 15,
  },
  {
    id: "character-sheet",
    file: "docs/rules/character-sheet.txt",
    title: "C&S Character Sheet",
    shortLabel: "Character Sheet",
    kind: "character sheet",
    authority: "current game-maker source",
    audience: "player",
    description: "The current printable character sheet: six logical sections printed across eleven pages.",
    pageCount: 11,
  },
  {
    id: "whispers",
    file: "docs/rules/whispers-sheet.txt",
    title: "C&S Whispers Sheet",
    shortLabel: "Whispers",
    kind: "whisper reference",
    authority: "current game-maker source",
    audience: "player",
    description: "The current two-page Whispers reference (Beta V4.0), containing seven Whispers.",
    pageCount: 2,
  },
  {
    id: "players-card",
    file: "docs/rules/players-card.txt",
    title: "C&S Players Card",
    shortLabel: "Players Card",
    kind: "quick reference",
    authority: "current game-maker source",
    audience: "player",
    description: "The four-page V4.0 Players Card: actions, movement and pursuit, conditions and gear at a glance. The Core Rulebook controls where they differ.",
    pageCount: 4,
  },
];

const HIDDEN_SOURCE_NAMES = ["hidden-condition-sheet"];
for (const source of SOURCES) {
  for (const hidden of HIDDEN_SOURCE_NAMES) {
    if (source.file.includes(hidden)) throw new Error(`DM-only source in the public allowlist: ${source.file}`);
  }
}
if (new Set(SOURCES.map((source) => source.id)).size !== SOURCES.length) throw new Error("Duplicate source id.");
if (new Set(SOURCES.map((source) => source.file)).size !== SOURCES.length) throw new Error("Duplicate source file.");

const OUTPUT_PATH = "src/data/codex.generated.json";
const PUBLIC_DOCUMENT_ROOT = "public/source-library";

function slug(value) {
  return String(value)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const SMALL_WORDS = new Set(["of", "the", "and", "a", "an", "to", "in", "or", "for", "on"]);
function titleCase(value) {
  return value
    .toLowerCase()
    .split(/\s+/)
    .map((word, index) => (index > 0 && SMALL_WORDS.has(word)
      ? word
      : word.replace(/(^|[-'])([a-z])/g, (_, lead, letter) => `${lead}${letter.toUpperCase()}`)))
    .join(" ");
}

/** The rulebook's text layer drops the ff/fi/fl ligatures. Repair the words we
 * republish; never invent wording beyond restoring the missing ligature. */
const LIGATURE_REPAIRS = [
  [/\bE ect/g, "Effect"], [/\be ect/g, "effect"], [/\be ects/g, "effects"], [/\bE ects/g, "Effects"],
  [/\bSu ocating/g, "Suffocating"], [/\bsu ocation/g, "suffocation"], [/\bsu er/g, "suffer"], [/\bsu ers/g, "suffers"],
  [/\bdi erent/g, "different"], [/\bdi er/g, "differ"], [/\bdi cult/g, "difficult"], [/\bDi culty/g, "Difficulty"], [/\bdi culty/g, "difficulty"],
  [/\bmodi er/g, "modifier"], [/\bmodi ers/g, "modifiers"], [/\bin uence/g, "influence"], [/\bIn uence/g, "Influence"],
  [/\bri e/g, "rifle"], [/\bri es/g, "rifles"], [/\b rst\b/g, "first"], [/\bo ers/g, "offers"],
  [/\bProfi ciency/g, "Proficiency"],
];
function repairLigatures(value) {
  let output = value;
  for (const [pattern, replacement] of LIGATURE_REPAIRS) output = output.replace(pattern, replacement);
  return output.replace(/\s+/g, " ").trim();
}

function readSource(id) {
  const source = SOURCES.find((item) => item.id === id);
  if (!source) throw new Error(`Unknown source: ${id}`);
  return readFileSync(source.file, "utf8").replaceAll("\r\n", "\n").split("\n");
}

function sha256(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex").toUpperCase();
}

// ---------------------------------------------------------------- rites -----

function parsePipeTable(lines) {
  const cells = lines.map((line) => line.trim().slice(1, -1).split("|").map((cell) => cell.trim()));
  const columns = cells[0];
  const rows = cells.slice(2);
  return { columns, rows };
}

/** Wording the DM has ruled on (docs/rules/CHANGES-V4.0.md §8). Each repair
 * states the ruling; the transcription itself stays faithful to the book. */
const RITE_RULINGS = [
  // Q12: the 1d8 Mind damage is part of the failed save.
  ["suffer 1d8 Mind damage have the Incapacitated condition", "suffer 1d8 Mind damage, and have the Incapacitated condition"],
];

function parseRites() {
  const lines = readSource("book-of-the-deepcaller");
  const rites = [];
  let page = 0;
  let section;
  let current = null;
  const flush = () => {
    if (!current) return;
    const tables = [];
    const bodyLines = [];
    for (let index = 0; index < current.body.length; index += 1) {
      const line = current.body[index];
      if (!line.startsWith("|")) { bodyLines.push(line); continue; }
      const block = [];
      while (index < current.body.length && current.body[index].startsWith("|")) { block.push(current.body[index]); index += 1; }
      index -= 1;
      const table = parsePipeTable(block);
      tables.push({ title: `${table.columns[0]} — ${table.columns[1]}`, columns: table.columns, rows: table.rows });
    }
    const upgradeIndex = bodyLines.findIndex((line) => /^Using (a )?Higher-Level Strain\./.test(line));
    const upgrade = upgradeIndex >= 0 ? bodyLines[upgradeIndex] : "";
    const text = RITE_RULINGS.reduce((body, [from, to]) => body.replace(from, to), bodyLines.filter((_, index) => index !== upgradeIndex).join(" ").trim());
    const rite = {
      id: slug(current.name),
      name: current.name,
      level: current.level,
      ...(current.section ? { section: current.section } : {}),
      type: current.fields.Type,
      performing: current.fields.Performing,
      range: current.fields.Range,
      duration: current.fields.Duration,
      ...(current.fields["Special Requirements"] ? { special: `Special Requirements: ${current.fields["Special Requirements"]}` } : {}),
      text: text.replace(/\.\.\.$/, "…"),
      ...(text.endsWith("...") || text.endsWith("…")
        ? { sourceNote: "The supplied entry ends with an ellipsis and provides no further destination or resolution procedure." }
        : {}),
      upgrade,
      ...(tables.length ? { tables } : {}),
      sourcePages: [current.page],
    };
    rites.push(rite);
    current = null;
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const pageMatch = line.match(/^\[page (\d+)\]$/);
    if (pageMatch) { page = Number(pageMatch[1]); continue; }
    if (/^# Hidden Truths$/.test(line)) { flush(); section = "Hidden Truths"; continue; }
    if (line.startsWith("# ")) { flush(); continue; }
    if (line.startsWith("## ")) {
      flush();
      const name = titleCase(line.slice(3).trim());
      const level = Number(lines[index + 1].match(/^Level (\d+)$/)?.[1]);
      if (!Number.isFinite(level)) throw new Error(`Rite without a level: ${name}`);
      current = { name, level, section, page, fields: {}, body: [] };
      index += 1;
      continue;
    }
    if (!current) continue;
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("(") || trimmed.startsWith("---")) { flush(); continue; }
    const fieldMatch = trimmed.match(/^(Type|Performing|Range|Duration|Special Requirements): (.+)$/);
    if (fieldMatch && current.body.length === 0) { current.fields[fieldMatch[1]] = fieldMatch[2]; continue; }
    current.body.push(trimmed.replace(/^\[sic:[^\]]*\]\s*/, ""));
  }
  flush();
  return rites;
}

function parseWhispers() {
  const lines = readSource("whispers");
  const whispers = [];
  let page = 0;
  let current = null;
  const flush = () => {
    if (!current) return;
    const paragraphs = current.body.map((line) => line.replaceAll("**", "").trim()).filter(Boolean);
    const upgradeIndex = paragraphs.findIndex((line) => /^Whisper Upgrade\./.test(line));
    whispers.push({
      id: slug(current.name),
      name: current.name,
      type: current.fields.Type,
      performing: current.fields.Performing,
      range: current.fields.Range,
      duration: current.fields.Duration,
      ...(current.fields["Special Requirements"] ? { special: `Special Requirements: ${current.fields["Special Requirements"]}` } : {}),
      text: paragraphs.filter((_, index) => index !== upgradeIndex).join(" "),
      upgrade: upgradeIndex >= 0 ? paragraphs[upgradeIndex] : "",
      sourcePages: [current.page],
    });
    current = null;
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const pageMatch = line.match(/^<!-- \[page (\d+)\] -->$/);
    if (pageMatch) { page = Number(pageMatch[1]); continue; }
    if (line.startsWith("## ")) {
      flush();
      current = { name: titleCase(line.slice(3).trim()), page, fields: {}, body: [] };
      if (lines[index + 1]?.trim() !== "Whisper") throw new Error(`Whisper marker missing for ${current.name}`);
      index += 1;
      continue;
    }
    if (!current) continue;
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("|")) {
      const cells = trimmed.slice(1, -1).split("|").map((cell) => cell.trim());
      if (cells[0] === "Field" || cells[0].startsWith("---")) continue;
      current.fields[cells[0]] = cells[1];
      continue;
    }
    current.body.push(trimmed);
  }
  flush();
  return whispers;
}

// -------------------------------------------------------- character sheet ---

const ABILITY_ORDER = ["Strength", "Dexterity", "Constitution", "Intelligence", "Wisdom", "Charisma"];

function parseCharacterSheet() {
  const lines = readSource("character-sheet");
  const sections = [];
  let page = 0;
  let current = null;
  const flush = () => {
    if (current) sections.push({ id: slug(current.title), title: current.title, sourcePages: [...current.pages], fields: [...new Set(current.fields)] });
    current = null;
  };
  for (const line of lines) {
    const pageMatch = line.match(/^\[page (\d+)\]$/);
    if (pageMatch) { page = Number(pageMatch[1]); continue; }
    const sheetMatch = line.match(/^--- SHEET PAGE \d+ · (.+?) ---$/);
    if (sheetMatch) { flush(); current = { title: titleCase(sheetMatch[1]).replace(/\bAnd\b/g, "and"), pages: [page], fields: [] }; continue; }
    if (/^--- END OF DOCUMENT ---$/.test(line)) { flush(); continue; }
    if (!current) continue;
    const label = line.trim().replace(/\s*\(\d\)\s*$/, "");
    if (!label) continue;
    if (!current.pages.includes(page)) current.pages.push(page);
    if (/^[A-Z][A-Z0-9 &'/·-]*$/.test(label) && label.length > 2 && !/^\[/.test(label)) current.fields.push(titleCase(label));
  }
  flush();

  const skills = [];
  let ability = null;
  const sheetPageOne = lines.slice(0, lines.findIndex((line) => /^--- SHEET PAGE 2 /.test(line)));
  for (const line of sheetPageOne) {
    const trimmed = line.trim();
    const abilityMatch = trimmed.match(/^([A-Z]+) \(3\)$/);
    if (abilityMatch) {
      const name = titleCase(abilityMatch[1]);
      ability = ABILITY_ORDER.includes(name) ? name : null;
      continue;
    }
    if (trimmed && !trimmed.startsWith("|") && !trimmed.startsWith("[")) { ability = null; continue; }
    if (!ability || !trimmed.startsWith("|")) continue;
    const cells = trimmed.slice(1, -1).split("|").map((cell) => cell.trim());
    const skill = cells[0].replace(/\s*\(\d\)\s*$/, "");
    if (!skill || skill === "Entry" || skill.startsWith("---") || skill === "Saving Throw") continue;
    if (!skills.some((entry) => entry.name === skill)) skills.push({ name: skill, ability });
  }
  skills.sort((left, right) => ABILITY_ORDER.indexOf(left.ability) - ABILITY_ORDER.indexOf(right.ability));

  return {
    sourceId: "character-sheet",
    printedPageCount: 11,
    logicalSectionCount: sections.length,
    abilities: ABILITY_ORDER,
    skills,
    sections,
  };
}

// -------------------------------------------------------------- rulebook ----

function rulebookPage(lines, number) {
  const start = lines.indexOf(`[page ${number}]`);
  if (start < 0) throw new Error(`Core rulebook page ${number} not found.`);
  let end = start + 1;
  while (end < lines.length && !/^\[page \d+(?:-\d+)?\]$/.test(lines[end])) end += 1;
  return lines.slice(start + 1, end);
}

const CONDITION_TABLES = [
  { page: 21, headings: ["Conditions: IMPAIRMENTS", "Conditions: HAZARDS & AFFLICTIONS"] },
  { page: 22, headings: ["Conditions: BATTLEFIELD STATES"] },
];

/** DM-only pointers printed in the public book. Their names may appear, their
 * triggers and effects never do — and neither belongs in a player picker. */
const DM_ONLY_CONDITION_NAMES = ["Lost", "Lost Condition", "Second Threshold"];

function parseConditionTables() {
  const lines = readSource("core-rulebook");
  const groups = [];
  for (const { page, headings } of CONDITION_TABLES) {
    const pageLines = rulebookPage(lines, page);
    for (const heading of headings) {
      const start = pageLines.findIndex((line) => line.trim() === heading.trim());
      if (start < 0) throw new Error(`Conditions table not found: ${heading}`);
      const next = pageLines.findIndex((line, index) => index > start && /^\s*Conditions:/.test(line));
      const block = pageLines.slice(start + 1, next < 0 ? pageLines.length : next);
      const content = block.filter((line) => line.trim());
      const indents = content.map((line) => line.length - line.trimStart().length);
      const histogram = new Map();
      for (const indent of indents) histogram.set(indent, (histogram.get(indent) ?? 0) + 1);
      const descriptionIndent = [...histogram.entries()].sort((left, right) => right[1] - left[1])[0][0];
      const rows = [];
      for (const line of content) {
        const indent = line.length - line.trimStart().length;
        const name = indent < descriptionIndent ? repairLigatures(line.slice(0, descriptionIndent)) : "";
        const rest = repairLigatures(line.slice(descriptionIndent));
        if (name) {
          if (!/^[A-Z][A-Za-z' -]{2,24}$/.test(name) || name === "Condition") continue;
          rows.push({ name, effect: [rest].filter(Boolean) });
        } else if (rows.length && rest && !/^[a-z]{1,4}$/.test(rest)) {
          rows[rows.length - 1].effect.push(rest);
        }
      }
      groups.push({ category: heading.replace(/^Conditions:\s*/, ""), page, rows });
    }
  }

  // The Special subcategory is two-column prose that also carries DM-only
  // pointers; only its public condition NAMES are read, never their text.
  const specialLines = rulebookPage(lines, 23);
  const special = [];
  for (const line of specialLines) {
    const match = line.trim().match(/^([A-Z][A-Za-z ]{2,20}?) Condition\.\s*(.*)$/);
    if (!match) continue;
    if (/hidden condition/i.test(match[2])) continue;
    if (DM_ONLY_CONDITION_NAMES.includes(match[1])) continue;
    special.push(match[1]);
  }
  groups.push({
    category: "Special",
    page: 23,
    rows: special.map((name) => ({
      name,
      effect: ["The Special subcategory has an expanded ruleset. See the Core Rulebook, page 23."],
    })),
  });
  return groups;
}

/** Reference rules that live in the rulebook prose rather than in app logic.
 * The rulebook's two-column text layer cannot be re-flowed automatically, so
 * these bodies are hand-transcribed from the cited pages and kept verbatim. */
const RULEBOOK_REFERENCES = [
  {
    group: "Combat",
    term: "Difficulty Classes",
    aliases: ["DC table", "typical difficulty classes", "group check"],
    pages: [9, 10],
    paragraphs: [
      "Difficulty Class. The DM sets the check's DC based on the difficulty of the task. If the total equals or exceeds the DC, the check succeeds.",
      "For saving throws, the effect causing the saving throw usually states its DC. If it does not, the DM sets the DC. A Rite's save DC is calculated using the Rite performer's relevant ability and Proficiency Bonus.",
      "Group Checks. When the band attempts a task together, the DM may call for a group ability check. Every participating Hunter makes the same check against the same DC. If at least half the group succeeds, rounded up, the entire group succeeds. Otherwise, the group fails. Use a group check only when successful Hunters can help cover those who fail.",
    ],
    tables: [{
      title: "Typical Difficulty Classes",
      columns: ["Task Difficulty", "DC"],
      rows: [
        ["Very Easy", "5"],
        ["Easy", "10"],
        ["Medium", "15"],
        ["Hard", "20"],
        ["Very Hard", "25"],
        ["Nearly Impossible", "30"],
      ],
    }],
  },
  {
    group: "Combat",
    term: "Mounted Combat",
    aliases: ["mount", "mounted rules"],
    pages: [19, 20],
    paragraphs: [
      "Mount / Dismount. Mounting or dismounting costs half your speed. You may mount a willing creature within 5 feet that is at least one size larger than you and has suitable anatomy. You cannot mount or dismount while your Speed is 0 or when you lack enough movement.",
      "Mounted Rules. A trained mount shares your Initiative and moves as you direct during your turn. It uses its own Speed and can take only Dash, Disengage, or Dodge. Its action does not replace yours. You cannot use your own movement while mounted except to dismount. You occupy the mount's space for determining your reach, range, and position. Attacks can target either you or the mount, and area effects can affect both.",
      "Independent Mount: An independent mount acts on its own Initiative within its side's group and chooses its own movement and actions. Its roll does not set the Hunters' DC.",
      "Opportunity Attacks: When the mount provokes an Opportunity Attack while carrying you, the attacker may target either you or the mount.",
      "Falling Off: If you or the mount are knocked Prone, or the mount is moved against its will, make a DC 10 Dexterity saving throw. On a failure, you fall into an unoccupied space within 5 feet of the mount and become Prone.",
    ],
  },
  {
    group: "Combat",
    term: "Obscurement & Senses",
    aliases: ["lightly obscured", "heavily obscured", "darkvision", "blindsight", "truesight"],
    pages: [19, 20],
    paragraphs: [
      "Effects that obscure vision can prove a significant hindrance to most adventuring tasks.",
      "Lightly obscured — Disadvantage on Perception. Dim light, patchy fog, moderate foliage. Creatures have disadvantage on Wisdom (Perception) checks that rely on sight.",
      "Heavily obscured — Effectively blind. Darkness, opaque fog, dense foliage. A creature in a heavily obscured area effectively suffers from the blinded condition.",
      "The presence or absence of light in an environment creates three categories of illumination.",
      "Bright light — Normal vision. Bright light lets most creatures see normally. Twilight still provide bright light, as do torches, lanterns, fires, and other sources of illumination within a specific radius.",
      "Dim light — Lightly obscured. Dim light, also called shadows. Creates a lightly obscured area. An area of dim light is usually a boundary between a source of bright light, such as a torch, and surrounding darkness.",
      "Darkness — Heavily obscured. Creates a heavily obscured area. Characters face darkness outdoors at night (unless a very moonlit night), within the confines of an unlit catacomb or a subterranean vault, or in an area of magical darkness.",
      "Some creatures have extraordinary senses that allow them to perceive their environment.",
      "Blindsight — Perceive without sight. Perceive your surroundings without relying on sight, within a certain radius.",
      "Darkvision — Within its stated range, treat Dim Light as Bright Light and Darkness as Dim Light. In darkness you see only shades of gray and still have Disadvantage on sight-based Perception. Beyond that range use normal vision. Specific effects that block Darkvision take precedence.",
      "Truesight — See in darkness. And see the truth of the world. A creature with truesight can see everything in its true form, independent of the environment. A creature with truesight can, out to a specific range, see in normal and unnatural darkness, see invisible creatures and objects.",
    ],
  },
  {
    group: "Combat",
    term: "Difficult Shots",
    aliases: ["cover", "long range", "ranged attack penalties"],
    pages: [19, 20],
    paragraphs: [
      "Obstacles can provide cover during combat, making a target more difficult to harm.",
      "Half cover — AC and DEX Save Bonus + 2.",
      "Three-quarters cover — AC and DEX Save Bonus + 5.",
      "Full cover — In Total cover the target can't be targeted directly, but might still be affected by AoE rites etc.",
      "Ranged Attack Rules for Difficult Shots: Trace a straight line from the center of the attacker's space through the center of the target's space and extend it 5 feet beyond the target.",
      "A creature between the attacker and target grants the target Half Cover. A creature sharing the target's space, Grappling it, or Grappled by it grants Three-Quarters Cover.",
      "If an attack misses only because of cover granted by a creature, compare the same attack total against that creature's AC. On a hit, that creature is hit instead. If several creatures are in the line of fire, use the one closest to the attacker.",
      "A creature in the first space directly behind the target does not grant cover. However, if the attack misses the target by 1 or 2 and would hit that creature's AC, it hits that creature instead. A merely adjacent creature is not at risk unless the line crosses its space.",
      "Unseen attackers and targets: If you can see your target and it cannot see you, attack with Advantage. If only it can see you, attack with Disadvantage. If both or neither can see the other, roll normally unless another modifier applies. If you don't know the target's location, choose a space. You automatically miss if it's wrong. An effect requiring a visible target cannot target a creature you cannot see.",
      "Cover Features (page 13). Clutter can make ranged weapons difficult to use. Open: there are no opportunities for cover. Normal: creatures beyond 30 feet gain the benefits of half-cover; creatures beyond 100 feet gain the benefits of three-quarters cover. Cluttered: creatures have three-quarters cover against all ranged attacks.",
    ],
    tables: [{
      title: "Cover",
      columns: ["Cover", "Effect"],
      rows: [
        ["Half cover", "AC and DEX Save Bonus + 2"],
        ["Three-quarters cover", "AC and DEX Save Bonus + 5"],
        ["Full cover", "Cannot be targeted directly, but might still be affected by AoE rites etc."],
      ],
    }],
  },
  {
    group: "Equipment",
    term: "Damaging Objects",
    aliases: ["object hit points", "object armor class"],
    pages: [108],
    paragraphs: [
      "An object can be targeted by an attack unless the DM determines that the attack could not reasonably damage it. When an object does not have listed statistics, the DM may use the following guidelines:",
      "Fragile Object: AC 10; 5 Hit Points. Sturdy Object: AC 15; 15 Hit Points. Reinforced Object: AC 20; 30 Hit Points.",
      "Objects are normally Immune to Poison and Mind damage. The DM may grant an object Resistance or Immunity to any damage type that could not reasonably damage its material. An object is broken or destroyed when reduced to 0 Hit Points. A specific object's statistics override these general rules.",
    ],
    tables: [{
      title: "Object statistics",
      columns: ["Object", "Armor Class", "Hit Points"],
      rows: [
        ["Fragile Object", "10", "5"],
        ["Sturdy Object", "15", "15"],
        ["Reinforced Object", "20", "30"],
      ],
    }],
  },
  {
    group: "Equipment",
    term: "Improvised Weapons",
    aliases: ["improvised weapon"],
    pages: [108],
    paragraphs: [
      "If you use an object—such as a table leg, frying pan, or bottle—as a makeshift weapon, see the rules below. Also see those rules if you wield a weapon in an unusual way, such as using a Ranged weapon to make a melee attack.",
      "An improvised weapon is an object that was not designed to be used as a weapon, or a normal weapon used in an unintended manner.",
      "A melee improvised weapon deals 1d4 Bludgeoning, Piercing, or Slashing damage, as determined by the DM, and uses Strength for its attack and damage rolls.",
      "A thrown improvised weapon has a normal range of 20 feet and a long range of 60 feet. It deals 1d4 damage of a type determined by the DM and uses Dexterity for its attack and damage rolls.",
      "Add your Proficiency Bonus if you are proficient with improvised weapons. At the DM's discretion, an object that closely resembles an existing weapon may instead use that weapon's statistics and proficiency.",
    ],
  },
  {
    group: "Rites",
    term: "Rite Madness",
    aliases: ["rite cost", "performing a rite", "madness cost", "vailed truth", "endured truth", "accepted truth"],
    pages: [70, 71],
    paragraphs: [
      "Performing a Rite. Unless otherwise stated, performing a Rite requires you to hold a Book of the Deepcaller in one hand and speak the Rite's words aloud. Each time you perform a Rite, you suffer 2 Madness, unless a feature or effect says otherwise.",
      "DM ruling: a Rite's printed Madness cost replaces the 2. The default 2 applies only to Rites that print no cost. Vailed, Endured and Accepted Truth (and the later Truths) remove only the default cost; they do not cancel a printed cost.",
      "Performing a Whisper does not cause you to suffer Madness unless an effect says otherwise.",
    ],
  },
  {
    group: "Conditions",
    term: "The Madness Die",
    aliases: ["madness die", "star face", "blank face", "eye face", "insane quirks"],
    pages: [3, 23],
    paragraphs: [
      "C&S uses a special Madness Die while a creature is Insane. It is an eight-sided die with three blank faces, three star faces, and two eye faces. If the custom Madness Die is unavailable, use a normal d8: 1-3 = Blank, 4-6 = Star, and 7-8 = Eye.",
      "Insane Condition. When your Madness equals or exceeds your Max Sanity, you gain the Insane condition. The Insane condition ends immediately when your current Madness is reduced below your Max Sanity.",
      "When you gain the Insane condition, roll a d100 and consult the Insane Quirks table. You retain the rolled Insane Quirk until the Insane condition ends.",
      "While Insane, you also have a Madness Die. This die represent your unstable violence and has the following consequences; Once per turn, when you take the Attack action or perform a harmful Rite, choose your target or area as normal. Before resolving the attack or Rite, roll the Madness Die.",
      "Star. Resolve the attack or Rite normally.",
      "Blank. The attack or Rite turns against your nearest ally instead. If more than one ally is equally near, you choose which one is targeted. If no ally is within range, you must spend available movement to bring an ally within range or reach, if possible. If no ally can be targeted after this movement, the attack or Rite turns inward and targets you instead.",
      "Eye. For one moment, you understand what you are about to do. You may either end your turn immediately with no effect, or roll the Madness Die again. If the second roll is another Eye, the vision breaks you: roll your Sanity Die, suffer that much Mind damage, and gain 1 Madness.",
      "Cracked Perception. While Insane, you have Advantage on Wisdom (Perception) checks and Intelligence (Eldritch Knowledge) checks made to notice unnatural things, hidden entities, dream-architecture, impossible movement, or occult distortions.",
    ],
    tables: [{
      title: "Madness Die faces",
      columns: ["Face", "d8", "Result"],
      rows: [
        ["Blank", "1-3", "The attack or Rite turns against your nearest ally instead."],
        ["Star", "4-6", "Resolve the attack or Rite normally."],
        ["Eye", "7-8", "End your turn with no effect, or roll again; a second Eye costs your Sanity Die in Mind damage and 1 Madness."],
      ],
    }],
  },
  {
    group: "Rest & Transformation",
    term: "Unsafe Rest Checks",
    aliases: ["guards", "unsafe rest", "rest guards"],
    pages: [26],
    paragraphs: [
      "Guarding an Unsafe Rest. Before resting outside a Safe Zone, choose any number of characters to act as Guards. A Guard remains awake for the entire rest and gains none of its benefits. Their Sleepless Counters continue to increase normally.",
      "The DM rolls once on the Unsafe Rest Check table. If the result is within the listed range, the rest is interrupted. The interruption might be an attack, patrol, flood, collapsing shelter, eldritch disturbance, or another danger appropriate to the location. The DM has to decide before the rest what occurs on a interrupted rest.",
      "Guards make any checks required to detect the approaching danger. If combat interrupts the rest, use the Hunters' existing totals. Resolve ambush using what the Guards and resting characters detected before the attack.",
    ],
    tables: [{
      title: "Unsafe Rest Checks",
      columns: ["Guards", "Rest Is Interrupted On…"],
      rows: [
        ["0", "1-10"],
        ["1", "1-6"],
        ["2", "1-3"],
        ["3 or more", "1"],
      ],
    }],
  },
  {
    group: "Rest & Transformation",
    term: "Rest Interruption",
    aliases: ["interrupted rest", "short rest", "long rest"],
    pages: [25],
    paragraphs: [
      "Interruption: A Short Rest is interrupted if you enter combat or a chase, take damage, perform a Rite other than a Whisper, or undertake strenuous activity. An interrupted Short Rest grants no benefits.",
      "Interruption: A Long Rest is interrupted if you enter combat or a chase, take damage, perform a Rite other than a Whisper, or spend 1 hour walking or performing strenuous activity. If at least 1 hour passed before the interruption, you gain the benefits of an unsafe Short Rest. You may resume the Long Rest after the interruption, but its required duration increases by 1 hour for each interruption.",
      "Initiative after resting. After resolving the benefits of a completed Short or Long Rest, roll and record your new Initiative. An interrupted rest grants no new roll, even if it grants partial benefits. A Guard who stayed awake retains their previous total.",
    ],
  },
  {
    group: "Combat",
    term: "Initiative",
    aliases: ["party initiative dc", "initiative dc", "ambush", "opening turn", "enemy groups", "reinforcements", "delay", "surprise"],
    pages: [15],
    paragraphs: [
      "Outside combat, the DM decides who acts according to the situation. If several Hunters try to act at once, the players decide their order unless the DM calls for Initiative.",
      "After a rest. At the end of each completed Short or Long Rest, each Hunter who completed it rolls Initiative (Dexterity check with applicable bonuses). Record the totals until replaced. Roll once if you join without a total. The highest participating Hunter total is the party's Initiative DC. Hunters act from highest to lowest and decide ties.",
      "Ambush. Before enemies roll Initiative, identify each attacker who is unseen by all opposing participants or has successfully ambushed them. If uncertain, compare Dexterity (Stealth) against each observer's Passive Perception. Meeting every DC succeeds. Each qualifying attacker takes one full extra turn, in an order agreed by its side. Determine eligibility once, before anyone acts. Resolve these turns before round 1. No one gains another opening turn by hiding or joining later.",
      "Enemy groups. Roll Initiative separately for every enemy. Group cooperating enemies together. Each group acts as a block, ranked by its highest total. If any member beats the party DC, that entire group acts before the Hunters. Ties favor the Hunters. Other groups act afterward. Within each group, act highest to lowest. The DM settles enemy ties. Repeat this order each round.",
      "Reinforcements. Independent factions and later arrivals form separate groups. Roll only newcomers and insert their group by its highest total. If its place has passed, it acts next round.",
      "A combat begins before any opening turns. Resolve start-of-combat features then. Opening turns are outside round 1 and cannot be delayed. If both sides qualify, the DM alternates qualifying attackers between sides, starting with the side that initiated the encounter. Incapacitated creatures cannot take an opening turn. A creature with no recorded Initiative that needs to act in the regular order rolls once after opening turns.",
      "Example. Hunters 18, 14, 9. Cultists 19, 7. Beasts 18, 12. The cultists act together first, followed by the Hunters, then the beasts. The beasts tied the party DC.",
      "Delay. At the start of your turn, before doing anything else, you may Delay without using an action. You may take your delayed turn immediately after another creature finishes its turn. You act in that position for the remainder of this encounter, even if it takes you outside your group's block. Your recorded total and your group's ranking stay unchanged.",
    ],
  },
  {
    group: "Combat",
    term: "Chases",
    aliases: ["chase", "sprint", "zero point", "chase complications", "distance features", "quarry", "pursuit"],
    pages: [13],
    paragraphs: [
      "Chase. A chase begins when one group pursues another and exact timing matters. Establish starting positions. Keep any existing encounter order. For a new chase, use recorded Hunter totals and roll for pursuers or quarry in groups as on page 15. Starting a chase grants no opening turns. Chase participants take normal turns, but they do not make Opportunity Attacks against one another. A participant may do any action they wish, most likely either the Sprint or Dash action.",
      "When a creature tries to take the Sprint action during a chase, the DM rolls on the Chase Complications table, describes the hazard to fit the environment, and resolves it before the creature moves the distance of its Sprint. When a hazard deals damage, the DM determines its type and amount.",
      "The DM and players track movement together from a zero point. Each player tracks their own Hunter; the DM tracks the NPCs. A chase that began in social interaction or exploration starts from the quarry's original location; one that began in combat starts from the edge of the battlemap the quarry ran off from.",
      "A quarry can attempt to escape at the end of a round if it is outside every pursuer's sight. It makes a Dexterity (Stealth) check against the highest Passive Perception among the pursuers once the pursuers catch up to them, with Advantage in a crowded, noisy, or heavily obstructed area and Disadvantage in an open or quiet area or if the lead pursuer is proficient in Survival. On a success, the quarry escapes. The chase ends when the quarry escapes, is caught, or can no longer flee.",
      "Distance Features. Sparse: opponents are unseen beyond 500 ft. Normal: unseen beyond 300 ft. Dense: unseen beyond 100 ft.",
      "Sprint (Move, Main Action). Immediately move a distance 3x your speed after applying any modifiers. You can't take this action again until the start of your next turn. At the end of every turn you take this action, make a DC 15 Constitution save; on a fail you gain one level of Exhaustion. 1 Exhaustion gained from Sprint is removed after 10 minutes of you doing nothing besides resting (page 16-2). During a Delve that rest is one Stretch, on the same clock as the hourly rest.",
    ],
  },
  {
    group: "Rest & Transformation",
    term: "Delve",
    aliases: ["stretch", "stretches", "dungeon", "exploration turn"],
    pages: [13],
    paragraphs: [
      "Delve. When you enter a dungeon you enter a more intense state than that of regular exploration or investigation. You measure each turn in stretches. One Stretch is 10 minutes of exploration. Six Stretches equal 1 hour. For each hour players must have 10 minutes of rest or gain 1 exhaustion. That 10-minute rest is one of the hour's six Stretches. Each exhaustion can be removed with one 10 minute rest (one Stretch), the same clock as Sprint exhaustion recovery. For each stretch each player states their action, and the DM resolves the round.",
      "Light sources are timed in Stretches: a Torch burns for 6 Stretches (1 hour); one flask of Oil fuels a Lamp for 36 Stretches (6 hours) and a Hooded or Bullseye Lantern for 24 Stretches (4 hours) (pages 118–120).",
    ],
  },
  {
    group: "Combat",
    term: "Damage Types",
    aliases: ["acid", "bludgeoning", "cold", "fire", "eldritch power", "lightning", "piercing", "poison", "mind", "slashing", "thunder"],
    pages: [20],
    paragraphs: [
      "Acid: the corrosive slime of a black tendril or the dissolving enzymes secreted by a deep one. Bludgeoning: blunt force attacks — hammers, falling, constriction, and the like. Cold: the infernal chill radiating from a cold being. Fire: flames from torches or conjured by some rite. Eldritch Power: the pure force of an eldritch being; how it affects different eldritch beings varies. Lightning: a lightning bolt from a rite or an eldritch being. Piercing: puncturing and impaling attacks, including spears and monsters' bites. Mind: mental strains such as the spoken words of an old one. Slashing: swords, axes, and monsters' claws. Thunder: a concussive burst of sound.",
      "Poison: venomous stings and toxic gas. When taking poison damage make a DC 10 Constitution saving throw or become Poisoned.",
      "DM ruling: this save applies whenever you suffer poison damage from any source, unless you are already Poisoned — on top of any save the source has of its own (a Poisoner's Kit, a Rite).",
    ],
  },
];

// --------------------------------------------------------------- output -----

const entries = [];
function add({ id, term, aliases = [], paragraphs = [], tables = [], group, sourceId, locator, sourcePages, warning }) {
  const cleanParagraphs = paragraphs.map(String).map((value) => value.trim()).filter(Boolean);
  entries.push({
    id,
    topicKey: slug(term),
    term,
    aliases: [...new Set(aliases.map(String).filter(Boolean))],
    body: [...cleanParagraphs, ...tables.flatMap((table) => [table.title ?? "", ...table.columns, ...table.rows.flat()])].filter(Boolean),
    paragraphs: cleanParagraphs,
    tables,
    group,
    sourceId,
    locator,
    ...(sourcePages?.length ? { sourcePages } : {}),
    ...(warning ? { warning } : {}),
  });
}

function riteParagraphs(entry, kind) {
  return [
    kind === "Whisper" ? `Whisper · ${entry.type}` : `Level ${entry.level} ${entry.type}`,
    entry.section ? `Section: ${entry.section}` : "",
    `Performing: ${entry.performing}`,
    `Range: ${entry.range}`,
    `Duration: ${entry.duration}`,
    entry.special,
    entry.text,
    entry.upgrade,
    entry.sourceNote ? `Source note: ${entry.sourceNote}` : "",
  ].filter(Boolean);
}

const rites = parseRites();
const whispers = parseWhispers();
const characterSheet = parseCharacterSheet();
const conditionGroups = parseConditionTables();
const conditionsNamedByCurrentSources = conditionGroups.flatMap((group) => group.rows.map((row) => row.name));

if (rites.length !== 23) throw new Error(`Expected 23 Rites, parsed ${rites.length}.`);
if (whispers.length !== 7) throw new Error(`Expected 7 Whispers, parsed ${whispers.length}.`);
if (characterSheet.sections.length !== 6) throw new Error(`Expected 6 character-sheet pages, parsed ${characterSheet.sections.length}.`);
for (const name of conditionsNamedByCurrentSources) {
  if (DM_ONLY_CONDITION_NAMES.includes(name)) throw new Error(`DM-only condition reached the public catalog: ${name}`);
}

for (const rite of rites) {
  add({
    id: `rite-${rite.id}`,
    term: rite.name,
    aliases: [rite.type, `level ${rite.level} rite`, rite.section].filter(Boolean),
    paragraphs: riteParagraphs(rite, "Rite"),
    tables: rite.tables ?? [],
    group: "Rites",
    sourceId: "book-of-the-deepcaller",
    locator: `Level ${rite.level} · ${rite.type}`,
    sourcePages: rite.sourcePages,
  });
}

for (const whisper of whispers) {
  add({
    id: `whisper-${whisper.id}`,
    term: whisper.name,
    aliases: [whisper.type, "Whisper"],
    paragraphs: riteParagraphs(whisper, "Whisper"),
    group: "Whispers",
    sourceId: "whispers",
    locator: `Whisper · ${whisper.type}`,
    sourcePages: whisper.sourcePages,
  });
}

for (const section of characterSheet.sections) {
  add({
    id: `character-sheet-${section.id}`,
    term: section.title,
    aliases: section.fields,
    paragraphs: [`Fields: ${section.fields.join(", ")}.`],
    group: "Character Sheet",
    sourceId: "character-sheet",
    locator: section.title,
    sourcePages: section.sourcePages,
  });
}

add({
  id: "character-sheet-abilities-and-skills",
  term: "Abilities & Skills",
  aliases: ["skill list", ...characterSheet.abilities, ...characterSheet.skills.map((skill) => skill.name)],
  paragraphs: ["The current character sheet records a score, modifier, and saving throw for each ability, plus the listed skills."],
  tables: [{
    title: "Skills by ability",
    columns: ["Ability", "Skill"],
    rows: characterSheet.skills.map((skill) => [skill.ability, skill.name]),
  }],
  group: "Character Sheet",
  sourceId: "character-sheet",
  locator: "Identity & Abilities",
  sourcePages: [1, 2],
});

for (const group of conditionGroups) {
  for (const row of group.rows) {
    add({
      id: `condition-${slug(row.name)}`,
      term: row.name,
      aliases: ["condition", group.category.toLowerCase()],
      paragraphs: row.effect,
      group: "Conditions",
      sourceId: "core-rulebook",
      locator: `Conditions · ${group.category}`,
      sourcePages: [group.page],
    });
  }
}

for (const reference of RULEBOOK_REFERENCES) {
  add({
    id: `rulebook-${slug(reference.term)}`,
    term: reference.term,
    aliases: reference.aliases,
    paragraphs: reference.paragraphs ?? [`Reference rule in the C&S Core Rulebook, ${reference.pages.length === 1 ? "page" : "pages"} ${reference.pages.join("–")}. The rulebook is the authority; the app does not restate it.`],
    tables: reference.tables ?? [],
    group: reference.group,
    sourceId: "core-rulebook",
    locator: reference.term,
    sourcePages: reference.pages,
  });
}

/** The Players Card is a dense, multi-column quick reference: it is offered as
 * a download plus one searchable entry per card page, never re-flowed. */
const PLAYERS_CARD_PAGES = [
  { page: 1, term: "Players Card: Actions", aliases: ["abilities", "attacks", "actions", "score to modifier", "difficulty class", "bonus action", "reaction"], summary: "Abilities / Attacks / Actions — skills by ability, the score-to-modifier and level-to-proficiency tables, Difficulty Classes, and every Main, Bonus and Reaction option in one line each." },
  { page: 2, term: "Players Card: Movement & Pursuit", aliases: ["terrain", "vision", "chases", "rest", "stretches", "size"], summary: "Terrain / Vision / Chases / Rest — movement costs, size and space, sight and concealment, the chase complications, Stretches and rest." },
  { page: 3, term: "Players Card: Survival & Madness", aliases: ["conditions", "death's door", "quirks", "death saves", "sleepless"], summary: "Conditions / Death's Door / Quirks — every public condition in short form, death saves, Sleepless and the Insane Quirks." },
  { page: 4, term: "Players Card: Arms & Blood", aliases: ["weapons", "gear", "transformations", "bloodvials", "mastery"], summary: "Weapons / Gear / Transformations — weapon stats and masteries, hunter gear weights, Bloodvials and the Transformation track." },
];
for (const card of PLAYERS_CARD_PAGES) {
  add({
    id: `players-card-${slug(card.term.replace(/^Players Card: /, ""))}`,
    term: card.term,
    aliases: ["players card", "quick reference", ...card.aliases],
    paragraphs: [card.summary, "A table summary of the Core Rulebook. Where the two differ, the Core Rulebook controls."],
    group: "Players Card",
    sourceId: "players-card",
    locator: `Players Card · page ${card.page}`,
    sourcePages: [card.page],
  });
}

rmSync(PUBLIC_DOCUMENT_ROOT, { recursive: true, force: true });

const sources = SOURCES.map((source) => {
  const publicPath = `/source-library/${source.id}/${source.id}.txt`;
  mkdirSync(join(PUBLIC_DOCUMENT_ROOT, source.id), { recursive: true });
  writeFileSync(`public${publicPath}`, readFileSync(source.file));
  return {
    id: source.id,
    title: source.title,
    shortLabel: source.shortLabel,
    kind: source.kind,
    authority: source.authority,
    audience: source.audience,
    description: source.description,
    pageCount: source.pageCount,
    publicPath,
    downloads: [{ label: source.shortLabel, publicPath }],
    sourceFiles: [source.file],
    fileLabels: [basename(source.file)],
  };
});

const output = {
  schemaVersion: 5,
  sources,
  sourceHashes: Object.fromEntries(SOURCES.map((source) => [source.id, sha256(source.file)])),
  entries,
  characterSheet,
  rites,
  whispers,
  conditionsNamedByCurrentSources,
};
writeFileSync(OUTPUT_PATH, `${JSON.stringify(output, null, 2)}\n`);
console.log(`Generated ${OUTPUT_PATH}: ${entries.length} player entries and ${sources.length} public downloads from ${SOURCES.length} current sources.`);
