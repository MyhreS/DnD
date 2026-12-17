import { useChapterTurn } from "./hooks/useChapterTurn";

// The navigation and hunter remain usable while only the sheet turns.
export function ArtworkChapter({ page }: { page: number }) {
  const canvas = useChapterTurn(page);
  return (
    <canvas className="artwork-chapter" aria-hidden="true" width={1} height={1} ref={canvas} />
  );
}
