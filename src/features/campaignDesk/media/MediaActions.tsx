import type { CueChannel, MediaKind } from "../types";

interface Props {
  kind: Exclude<MediaKind, "pdf">;
  audience: string;
  playable: boolean;
  send: (channel: CueChannel) => void;
}

export function MediaActions({ kind, audience, playable, send }: Props) {
  const sound = kind === "audio";
  return <>
    <button type="button" className="btn btn-primary media-send" disabled={!playable}
      onClick={() => send(sound ? "music" : "screen")}
      aria-description={(kind === "video" ? "Play now · " : sound ? "As music · " : "") + audience}>
      {sound ? "Play" : "Show on screen"}
      <small aria-hidden="true">{kind === "video" && "Play now · "}{sound && "As music · "}{audience}</small>
    </button>
    {/* A voice line or sound effect plays over the music without stopping it. */}
    {sound && <button type="button" className="btn btn-ghost media-send" disabled={!playable}
      onClick={() => send("effect")} aria-description={"Over the music · " + audience}>
      Play as voice
      <small aria-hidden="true">Over the music · {audience}</small>
    </button>}
  </>;
}
