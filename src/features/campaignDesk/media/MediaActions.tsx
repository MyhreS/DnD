import type { CueChannel, MediaKind } from "../types";

interface Props {
  kind: Exclude<MediaKind, "pdf">;
  audience: string;
  playable: boolean;
  send: (channel: CueChannel) => void;
}

export function MediaActions({ kind, audience, playable, send }: Props) {
  return (
    <button type="button" className="btn btn-primary media-send" disabled={!playable}
      onClick={() => send(kind === "audio" ? "music" : "screen")}
      aria-description={(kind === "video" ? "Play now · " : "") + audience}>
      {kind === "audio" ? "Play" : "Show on screen"}
      <small aria-hidden="true">{kind === "video" && "Play now · "}{audience}</small>
    </button>
  );
}
