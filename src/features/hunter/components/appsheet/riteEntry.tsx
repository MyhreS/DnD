import { Link } from "react-router-dom";
import { CURRENT_RITES, CURRENT_WHISPERS } from "@/data/codex";
import { riteDamageAtStrain, whisperDamageAtLevel, type DeepcallerReference } from "@/data/characterOptions";

export function referenceEntry({
  entry,
  characterLevel,
  strainLevel,
  effectiveRiteLevel,
  link = true,
}: {
  entry: DeepcallerReference;
  characterLevel: number;
  strainLevel: number;
  effectiveRiteLevel?: number;
  link?: boolean;
}) {
  const damage = entry.kind === "Whisper"
    ? whisperDamageAtLevel(entry, characterLevel)
    : riteDamageAtStrain(entry, strainLevel);
  const rules = entry.kind === "Whisper" ? CURRENT_WHISPERS : CURRENT_RITES;
  const effect = rules.find(rule => rule.id === entry.id)?.text;
  const group = entry.kind === "Whisper" ? "Whispers" : "Rites";
  const level = effectiveRiteLevel ?? entry.level;
  const kind = entry.kind === "Whisper" ? "Whisper" : "Level " + level + " Rite";
  const scaling = entry.kind === "Whisper" ? "Hunter level " + characterLevel : "Strain " + strainLevel;
  return {
    id: entry.id,
    title: entry.name,
    summary: kind + " · " + (damage === "—" ? entry.school : damage + " " + entry.damageType),
    detail: <>
      <header>
        <small>{kind}{effectiveRiteLevel != null && effectiveRiteLevel !== entry.level && " (base level " + entry.level + ")"}</small>
        <h3>{entry.name}</h3>
      </header>
      {damage !== "—" && <strong>{scaling} · {damage} {entry.damageType}</strong>}
      {effect && <p>{damage !== "—" && damage !== entry.damage && <b>Base effect · </b>}{effect}</p>}
      <dl>
        {/* The source labels this field `Type` (e.g. "Evocation Rite"); the
            stored value has the " Rite" suffix trimmed for the summary line. */}
        <div><dt>Type</dt><dd>{entry.school} Rite</dd></div>
        <div><dt>Perform</dt><dd>{entry.performing}</dd></div>
        <div><dt>Range</dt><dd>{entry.range}</dd></div>
        <div><dt>Duration</dt><dd>{entry.duration}</dd></div>
        {entry.section && <div><dt>Section</dt><dd>{entry.section}</dd></div>}
        {entry.special && (entry.special.startsWith("Special Requirements: ")
          ? <div><dt>Special requirements</dt><dd>{entry.special.slice("Special Requirements: ".length)}</dd></div>
          : <div><dt>Special</dt><dd>{entry.special}</dd></div>)}
        {entry.upgrade && <div><dt>{entry.kind === "Whisper" ? "At higher levels" : "At higher Strain"}</dt><dd>{entry.upgrade}</dd></div>}
        {entry.sourceNote && <div><dt>Source note</dt><dd>{entry.sourceNote}</dd></div>}
      </dl>
      {link && <Link to={`/codex?group=${group}&q=${encodeURIComponent(entry.name)}`}>Read the full rule in Codex</Link>}
    </>,
  };
}
