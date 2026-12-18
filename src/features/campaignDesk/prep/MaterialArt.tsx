import { BattleEmblem } from "@/features/game/components/BattleEmblem";
import { Mark } from "../journal/components/JournalArt";
import { MediaMark } from "../media/MediaMark";
import type { Resource } from "./lib/resources";

export function MaterialArt({ row }: { row: Resource }) {
  if (row.file) return <MediaMark name={row.file.kind} />;
  if (row.plan) return <BattleEmblem />;
  if (row.item.kind !== "artifact") return <Mark name={row.entry?.kind ?? "note"} />;
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
      <path d="M20 2 31 15 20 38 9 15ZM9 15h22M20 2l-5 13 5 23 5-23ZM5 10v10l9 11m21-21v10l-9 11" />
      <path d="m15 15 5-4 5 4-5 8Z" fill="currentColor" fillOpacity=".28" />
      <circle cx="5" cy="8" r="1.6" /><circle cx="35" cy="8" r="1.6" />
    </svg>
  );
}
