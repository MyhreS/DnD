import { Mark } from "./journal/components/JournalArt";
import { MediaMark } from "./media/MediaMark";
import { usePreparationCounts } from "./hooks/usePreparationCounts";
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
  const saved = usePreparationCounts(scope);

  const chapters = [
    ["Journal", <Mark name="note" />, detail(saved?.journal, "entry", "entries", "Write notes and player handouts.")],
    ["Bestiary", <Antlers />, detail(enemies, "enemy", "enemies", "Prepare enemies and their tactics.")],
    ["Battles", <CrossedBlades />, detail(encounters, "prepared encounter", "prepared encounters", "Choose enemies for an encounter.")],
    ["Media", <MediaMark name="image" />, detail(saved?.media, "file", "files", "Add maps, PDFs, films and sound.")],
  ] as const;

  return (
    <nav aria-label="Prepare your first session" className="desk-prepare desktop-list">
      <p>Prepare your first session</p>
      {chapters.map(([name, icon, text]) => (
        <button key={name} type="button" onClick={() => turn(name)}>
          {icon}
          <span><strong>{name}</strong><small>{text}</small></span>
          <span aria-hidden="true">›</span>
        </button>
      ))}
    </nav>
  );
}

function Antlers() {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 14C5 13 2 9 3 3m5 8L7 5m4 8V8m9 6c7-1 10-5 9-11m-5 8 1-6m-4 8V8M11 17l-7-1 2 3 5 1m10-3 7-1-2 3-5 1" />
      <path d="m11 16 5-3 5 3-1 6-3 7h-2l-3-7Zm2 3 1 2m5-2-1 2m-2 4v3" />
    </svg>
  );
}

function CrossedBlades() {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <path d="m6 26 5-5M6 18l8 8m-6-7L24 4l5-1-1 5-15 16ZM21 21l5 5m-8 0 8-8M13 17 4 8 3 3l5 1 8 8m3 3 5 4-5 5-4-5" />
      <circle cx="5" cy="27" r="2" /><circle cx="27" cy="27" r="2" />
    </svg>
  );
}
