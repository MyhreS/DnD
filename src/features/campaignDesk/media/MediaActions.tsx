import type { CueChannel, MediaKind } from "../types";

interface Props {
  kind: Exclude<MediaKind, "pdf">;
  audience: string;
  playable: boolean;
  send: (channel: CueChannel) => void;
}

const channels = ["music", "ambience", "effect"] as const;

export function MediaActions({ kind, audience, playable, send }: Props) {
  if (kind === "audio") return (
    <div className="media-immediate" role="group" aria-label="Play audio">
      <p>Play now · {audience}</p>
      <div>
        {channels.map(channel => (
          <button key={channel} type="button" className="btn btn-ghost" aria-label={"Play as " + channel}
            aria-description={"Play now · " + audience} disabled={!playable} onClick={() => send(channel)}>
            <svg aria-hidden="true" width="10" height="12" viewBox="0 0 10 12" fill="currentColor"><path d="M1 1 9 6 1 11Z" /></svg>
            <span>{channel === "effect" ? "Effect" : channel === "music" ? "Music" : "Ambience"}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <button type="button" className="btn btn-primary media-send" disabled={!playable} onClick={() => send("screen")}
      aria-description={(kind === "video" ? "Play now · " : "") + audience}>
      Show on screen
      <small aria-hidden="true">{kind === "video" && "Play now · "}{audience}</small>
    </button>
  );
}
