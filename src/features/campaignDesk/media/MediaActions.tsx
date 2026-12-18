import { useRef } from "react";
import type { CueChannel, MediaKind } from "../types";

interface Props {
  kind: Exclude<MediaKind, "pdf">;
  audience: string;
  playable: boolean;
  send: (channel: CueChannel) => void;
  enqueue: (channel: CueChannel) => void;
}

const channels = ["music", "ambience", "effect"] as const;

export function MediaActions({ kind, audience, playable, send, enqueue }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const audio = kind === "audio";

  function add(channel: CueChannel) {
    dialog.current?.close();
    enqueue(channel);
  }

  return (
    <div className="media-send" role="group" aria-label="Send or queue" data-audio={audio}>
      <button type="button" className="btn btn-ghost media-add" disabled={!playable} aria-description="Private until sent"
        aria-haspopup={audio ? "dialog" : undefined} onClick={() => audio ? dialog.current?.showModal() : add("screen")}>
        Add to queue
        <small aria-hidden="true">Private until sent</small>
      </button>
      {audio ? (
        <>
          <div className="media-immediate">
            <p>Play now · {audience}</p>
            <div>
              {channels.map(channel => (
                <button key={channel} type="button" className="btn btn-ghost" aria-label={"Play as " + channel}
                  aria-description={"Play now · " + audience}
                  disabled={!playable} onClick={() => send(channel)}>
                  <svg aria-hidden="true" width="10" height="12" viewBox="0 0 10 12" fill="currentColor"><path d="M1 1 9 6 1 11Z" /></svg>
                  <span>{channel === "effect" ? "Effect" : channel === "music" ? "Music" : "Ambience"}</span>
                </button>
              ))}
            </div>
          </div>
          <dialog className="media-pick" ref={dialog} aria-label="Queue audio"
            onKeyDown={event => { if (event.key === "Escape") event.stopPropagation(); }}>
            <h2>Queue audio</h2>
            <p>Choose a channel. Nothing plays until you send it.</p>
            {channels.map(channel => (
              <button key={channel} type="button" className="btn btn-ghost" onClick={() => add(channel)}>
                Queue as {channel}
              </button>
            ))}
            <button type="button" className="game-text-button" onClick={() => dialog.current?.close()}>Cancel</button>
          </dialog>
        </>
      ) : (
        <button type="button" className="btn btn-primary" disabled={!playable} onClick={() => send("screen")}
          aria-description={(kind === "video" ? "Play now · " : "") + audience}>
          Show on screen
          <small aria-hidden="true">{kind === "video" && "Play now · "}{audience}</small>
        </button>
      )}
    </div>
  );
}
