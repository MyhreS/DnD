import { useState } from "react";
import type { CueChannel } from "../types";

interface Props {
  audio: boolean;
  playable: boolean;
  send: (channel: CueChannel) => void;
  enqueue: (channel: CueChannel) => void;
}

export function MediaActions({ audio, playable, send, enqueue }: Props) {
  const [choosing, setChoosing] = useState(false);
  const channels = ["music", "ambience", "effect"] as const;
  function add(channel: CueChannel) {
    enqueue(channel);
    setChoosing(false);
  }

  return (
    <div className="media-actions" role="group" aria-label={choosing ? "Queue audio" : "Send or queue"}>
      {audio ? channels.map(channel => (
        <button key={channel} type="button" className={channel === "music" ? "btn btn-primary" : "btn btn-ghost"}
          disabled={!playable} onClick={() => choosing ? add(channel) : send(channel)}>
          {choosing ? "Queue as " : "Play as "}{channel}
        </button>
      )) : (
        <button type="button" className="btn btn-primary" disabled={!playable}
          onClick={() => send("screen")}>Show on screen</button>
      )}
      {choosing ? (
        <button type="button" className="btn btn-ghost" onClick={() => setChoosing(false)}>Cancel</button>
      ) : (
        <button type="button" className="btn btn-ghost" disabled={!playable}
          onClick={() => audio ? setChoosing(true) : add("screen")}>Add to queue</button>
      )}
    </div>
  );
}
