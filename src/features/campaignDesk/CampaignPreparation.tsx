import { useEffect, useState } from "react";
import { countPreparations } from "@/api/savedCampaigns";
import type { CampaignScope } from "./types";

interface Props {
  scope: CampaignScope;
  enemies?: number;
  encounters?: number;
  turn: (chapter: "Journal" | "Bestiary" | "Battles" | "Media") => void;
}

function detail(count: number | undefined, unit: string, plural: string, fallback: string) {
  return count ? `${count} ${count === 1 ? unit : plural}` : fallback;
}

export function CampaignPreparation({ scope, enemies, encounters, turn }: Props) {
  const { uid, worldId, preview } = scope;
  const [saved, setSaved] = useState<{ journal: number; media: number }>();
  useEffect(() => {
    if (preview) return;
    let active = true;
    // The counts are optional. Keep all four destinations usable offline.
    countPreparations(uid, worldId).then(counts => {
      if (active) setSaved(counts);
    }).catch(() => {});
    return () => { active = false; };
  }, [uid, worldId, preview]);

  const chapters = [
    ["Journal", detail(saved?.journal, "entry", "entries", "Plan scenes and write player handouts.")],
    ["Bestiary", detail(enemies, "enemy", "enemies", "Prepare enemies and their tactics.")],
    ["Battles", detail(encounters, "prepared encounter", "prepared encounters", "Choose enemies for an encounter.")],
    ["Media", detail(saved?.media, "file", "files", "Gather maps, PDFs, films and sounds.")],
  ] as const;

  return (
    <nav aria-label="Prepare your first session" className="desk-prepare desktop-list">
      <p>Before the first session</p>
      {chapters.map(([name, text]) => (
        <button key={name} type="button" onClick={() => turn(name)}>
          <span><strong>{name}</strong><small>{text}</small></span>
          <span aria-hidden="true">›</span>
        </button>
      ))}
    </nav>
  );
}
