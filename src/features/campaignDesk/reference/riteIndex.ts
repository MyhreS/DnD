import { CURRENT_RITES, CURRENT_WHISPERS, type CurrentRite, type CurrentWhisper } from "@/data/codex";
import type { Catalogue, Item } from "./model";

export interface Reading {
  id: string;
  name: string;
  group: string;
  level?: number;
  type: string;
  facts: [string, string][];
  rules: string[];
  source: string;
  aliases?: string;
  users?: string[];
}

function printed(entry: CurrentWhisper & Partial<CurrentRite>): Reading {
  const { level, name, type, performing, range, duration, special, section, sourcePages } = entry;
  const group = level ? "Book of the Deepcaller" : "Whispers";
  const facts: Reading["facts"] = [["Performing", performing], ["Range", range], ["Duration", duration]];
  if (special) facts.push(["Special", special]);
  const tables = (entry.tables ?? []).map(t => [t.columns, t.columns.map(() => "---"), ...t.rows]
    .map((row, i, all) => {
      // Some book tables contain a second header and divider in the rows.
      const split = i > 1 && all[i+1]?.every(cell => /^-{3,}$/.test(cell));
      return (split ? "\n" : "") + "| " + row.join(" | ") + " |";
    }).join("\n"));
  return { id: group + entry.id, name, type, level, group, facts,
    source: [level ? group : "Whispers Sheet", section, "p. " + sourcePages.join(", ")].filter(Boolean).join(" · "),
    rules: [entry.text, ...tables, entry.upgrade, entry.sourceNote ?? ""].filter(Boolean) };
}

function inscription(item: Item): Reading[] {
  const scroll = item.type === "Rite Scrolls";
  if (!scroll && !/ Script$/i.test(item.name)) return [];
  const rules = [...item.rules];
  const [rank, school, time, range, duration] = scroll ? rules[0]?.split(" · ") ?? [] : [];
  const level = Number(rank?.match(/^Level (\d+)$/)?.[1]) || undefined;
  const facts: Reading["facts"] = [];
  if (level && school && time && range && duration) {
    rules.shift();
    facts.push(["Performing", time], ["Range", range], ["Duration", duration]);
  }
  return [{ id: "item-" + item.id, name: item.name.replace(/^Scroll · /, ""), level,
    group: scroll ? "Scrolls" : "Single-use scripts", type: school || (scroll ? "Scroll" : "Single use"),
    aliases: item.aliases, source: item.source, facts,
    rules: [...rules, ...item.notes.filter(n => !n.startsWith("Story find."))] }];
}

export function riteIndex(data: Catalogue) {
  const books = data.items.filter(i => /Rite Book|Library Books|Incants/i.test(i.name));
  return [...CURRENT_RITES.map(printed), ...CURRENT_WHISPERS.map(printed),
    ...data.items.flatMap(inscription), ...(data.rites ?? [])].map(r => {
    const booksWithRite = r.group === "Book of the Deepcaller"
      ? books.filter(b => b.rules[0]?.toLowerCase().includes(r.name.toLowerCase())).map(b => b.name) : [];
    return { ...r, books: booksWithRite, users: r.users ?? data.performers?.[r.name] ?? [] };
  }).sort((a, b) => a.name.localeCompare(b.name));
}
