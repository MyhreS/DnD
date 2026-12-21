import { soundFromVideo } from "../display/lib/audience";
import type { CueChannel, MediaKind } from "../types";

interface Props {
  kind: Exclude<MediaKind, "pdf">;
  audience: string;
  playable: boolean;
  send: (channel: CueChannel) => void;
}

export function MediaActions({ kind, audience, playable, send }: Props) {
  const sound = kind === "audio";
  return (
    <button type="button" className="btn btn-primary media-send" disabled={!playable || (sound && audience === soundFromVideo)}
      onClick={() => send(sound ? "music" : "screen")}
      aria-description={(kind === "video" ? "Play now · " : sound ? "As audio · " : "") + audience}>
      {sound ? "Play" : "Show on session screen"}
      <small aria-hidden="true">{kind === "video" && "Play now · "}{sound && "As audio · "}{audience}</small>
    </button>
  );
}
