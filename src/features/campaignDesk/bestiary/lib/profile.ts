import {arrange} from "./layout";
const headings = /^(ACTIONS|BONUS ACTIONS|TRIGGER ACTIONS|TRAITS|REACTIONS|LEGENDARY ACTIONS|LAIR ACTIONS|SAVE DC|LOOT|RUN AT THE TABLE|TACTICS|DM USE|GM USE|STORY|ENCOUNTERS|MEDIA|CONVERSION NOTES|REFERENCE|SOURCES)$/;
const extra = new Set(["LOOT", "RUN AT THE TABLE", "TACTICS", "DM USE", "STORY", "ENCOUNTERS", "MEDIA", "CONVERSION NOTES", "REFERENCE", "SOURCES"]);
const facts = /^(Gear|Saving throws|Skills|Senses|Communication|Resistances|Immunities|Vulnerabilities|Passive Perception|Proficiency)\s{2,}(.+)$/i;
const order = ["TRAITS", "ACTIONS", "BONUS ACTIONS", "REACTIONS", "TRIGGER ACTIONS", "LEGENDARY ACTIONS", "LAIR ACTIONS", "SAVE DC", "OTHER"];

export function profile(tactics = "", note: string | null = null) {
  const lines = tactics.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const imported = lines.some(s => s.startsWith("Group · "));
  const groups = new Map<string, string[]>();
  const metrics: [string,string][] = [];
  const stats: [string,string][] = [];
  const attributes: [string,string][] = [];
  let mode = "", group = "", hp = "", ac = "", initiative = "";
  function give(section: string, line: string) {
    if (!groups.has(section)) groups.set(section, []);
    groups.get(section)!.push(line);
  }
  if (!imported && note) give("BATTLE NOTE", note);
  for (const line of lines) {
    if (/^Reaction count {2}/.test(line)) continue;
    if (/^Action count {2}\d+$/.test(line)) continue;
    if (line.startsWith("Attack limits  ")) {give("ATTACK LIMITS",line.slice(15));continue}
    if (headings.test(line)) { mode = line === "RUN AT THE TABLE" ? "TACTICS" : line === "GM USE" ? "DM USE" : line; continue; }
    if (mode) { give(mode, line); continue; }
    if (line.startsWith("Group · ")) { group = line.slice(8); continue; }
    if (line.startsWith("Size  ")) { metrics.unshift(["Size",line.slice(6)]); continue; }
    if (line.startsWith("Media · ")) continue;
    if (line.startsWith("Boss · ")) { group += " · Boss"; continue; }
    if (/^Insight {2}/.test(line)) {
      metrics.push(["Insight", line.split("·")[0].slice(7).trim()]);
      if (line.includes("·")) give("AWARD", line.split("·").slice(1).join("·").trim());
      continue;
    }
    if (/^STR\b/.test(line) && line.includes("CHA ")) {
      const values = [...line.matchAll(/\b(STR|DEX|CON|INT|WIS|CHA)\s+(.+?)(?=\s+(?:DEX|CON|INT|WIS|CHA)\s|$)/g)];
      if (values.length === 6) {
        for (const value of values) attributes.push([value[1],value[2].trim()]);
        continue;
      }
    }
    if (/^(AC|Level|Proficiency|Passive Perception) {2}/.test(line)) {
      for (const part of line.split(" · ")) {
        const [, key, value] = part.match(/^(.+?)\s{2,}(.+)$/) ?? [];
        if (!value) { give("OTHER", part); continue; }
        if (key === "AC") ac = value;
        else if (key === "HP") hp = value;
        else if (key === "Initiative") initiative = value;
        else if (key !== "Average HP") metrics.push([key === "Proficiency" ? "PB" : key === "Passive Perception" ? "Passive" : key, value]);
      }
      continue;
    }
    if (/^Min \d+ HP/.test(line)) { hp += " · " + line; continue; }
    const match = line.match(facts);
    if (match) { stats.push([match[1],match[2]]); continue; }
    if (imported && line.includes(" · ") && !line.includes(". ")) { give("ORIGIN",line); continue; }
    give(imported && /^[^.]{2,80}\. /.test(line) ? "TRAITS" : "OTHER",line);
  }
  if (imported && !metrics.some(([key])=>key==="Size")) {
    const size=lines.find(l=>/^(Tiny|Small|Medium|Large|Huge|Gargantuan|Md \/ Lg) · /.test(l));
    if (size) metrics.unshift(["Size",size.split(" · ")[0].replace("Md / Lg","Medium / Large")]);
  }
  const sequence=["Size","Speed","Passive","Level","PB","Insight"];
  metrics.sort(([a],[b])=>(sequence.indexOf(a)+7)%7-(sequence.indexOf(b)+7)%7);
  const traits = groups.get("TRAITS") ?? [];
  if (group.startsWith("Old Ones") && !lines.some(l=>/^Mind Shatter(?: \+\d+)?\./i.test(l))) {
    traits.unshift("Mind Shatter. At the start of each of its turns, every other creature within 60 ft. except Old Ones makes a WIS SAVE DC 13. Failure: 1 Madness. Success: None.");
  }
  if (traits.length) groups.set("TRAITS",[...new Set(traits.map(l=>l.replace(/^First strike\. Once on its turn, add (\d+) damage of the primary type.*$/i,
    "First Strike +$1. First damaging attack hit on its turn: +$1 primary damage to one target after criticals, before defences.")))]);
  const triggers=groups.get("TRIGGER ACTIONS");
  if (triggers) {
    groups.set("ACTIONS",[...(groups.get("ACTIONS") ?? []),...triggers]);
    groups.delete("TRIGGER ACTIONS");
  }
  const actions = groups.get("ACTIONS") ?? [];
  const multi = actions.find(l=>/^Multiattack\b/i.test(l));
  const number = multi?.match(/\b(one|two|three|four|five|six|\d+)\s+(?:\w+\s+){0,2}attacks?\b/i)?.[1]?.toLowerCase();
  const count=Number(lines.find(l=>/^Action count {2}\d+$/.test(l))?.slice(14)) || (multi && /\btwice\b/i.test(multi) ? 2 : number ? Number(number) || ["","one","two","three","four","five","six"].indexOf(number) : 1);
  if (multi && actions.length>1) {
    groups.set("ACTIONS",actions.filter(l=>l!==multi));
    give("ATTACK LIMITS",multi);
  }
  const rows = [...groups].filter(([key]) => !extra.has(key) && !["AWARD","ORIGIN","ATTACK LIMITS"].includes(key))
    .sort(([a],[b]) => order.indexOf(a) - order.indexOf(b));
  const references = [...groups].filter(([key]) => !rows.some(([title]) => key === title));
  if (imported && note) references.push(["BATTLE NOTE",[note]]);
  const layout=arrange(metrics,stats,attributes,rows);
  const reactions=Number(tactics.match(/^Reaction count {2}(\d+)/m)?.[1])||1;
  return { count, reactions, group, hp, ac, initiative, ...layout, stats:[...layout.info,...layout.defences], attributes, rows, references };
}

export function move(line: string) {
  const [,title,body] = line.match(/^(.{1,70}?)\.\s+(.+)$/) ?? ["","",line];
  const numbers = [...body.matchAll(/(?:[+−-]\d+ to hit|\bDC\s*\d+(?:\s+(?:STR|DEX|CON|INT|WIS|CHA)\b)?|\b\d+d\d+(?:\s*[+-]\s*\d+)?(?:\s+(?:Acid|Bludgeoning|Cold|Eldritch Power|Fire|Lightning|Piercing|Poison|Mind|Slashing|Thunder|Madness))?|\b\d+\s*ft\.|\b\d+ (?:Madness|HP|damage|rounds?)\b|Recharge \d[–-]\d)/gi)].map(m => m[0]);
  const short = body.length <= 90 ? body : [...new Set(numbers)].slice(0,6).join(" · ") || body.slice(0,78).replace(/\s+\S*$/, "") + "…";
  return { title, body, short };
}
