import type { MediaKind } from "../types";

const marks = {
  image: <><path d="M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6" /><circle cx="15" cy="9" r="1.5" /></>,
  video: <><path d="M3 5h18v14H3zM10 9l5 3-5 3z" /></>,
  audio: <><path d="M9 16V6l11-3v11M9 9l11-3" /><ellipse cx="6" cy="17.5" rx="3" ry="2.5" /><ellipse cx="17" cy="15" rx="3" ry="2.5" /></>,
  pdf: <path d="M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h6" />,
  upload: <path d="M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6" />,
  search: <><circle cx="10" cy="10" r="6.5" /><path d="m15 15 6 6" /></>,
};

export function MediaMark({ name }: { name: MediaKind | "upload" | "search" }) {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {marks[name]}
    </svg>
  );
}
