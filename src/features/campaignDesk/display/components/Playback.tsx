import { useSyncExternalStore, type ReactNode } from "react";
import type { Player } from "../lib/player";
import "../playback.css";

const paths = {
  Play: "M6 4 20 12 6 20Z",
  Pause: "M8 5V19M16 5V19",
  Stop: "M5 5H19V19H5Z",
  Restart: "M3 12a9 9 0 1 0 2.6-6.4M3 4v5h5",
  Loop: "m15 2 4 4-4 4M19 6H8a5 5 0 0 0-5 5m6 11-4-4 4-4M5 18h11a5 5 0 0 0 5-5",
  Mute: "M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8M19 5q6 7 0 14",
  Unmute: "M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m0-6-6 6",
};

function Button({ icon, name, onClick, pressed, disabled, reason }: {
  icon: keyof typeof paths;
  name: string;
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
  reason?: string;
}) {
  const label = `${icon} ${name.toLowerCase()}`;
  return (
    <button type="button" title={reason ? label + " · " + reason : label} aria-label={label} aria-pressed={pressed} onClick={onClick} disabled={disabled}>
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeLinecap="round" strokeLinejoin="round" strokeWidth={icon === "Pause" ? 4 : 1.7} aria-hidden="true">
        <path d={paths[icon]} />
      </svg>
    </button>
  );
}

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

interface Props {
  name: "Audio" | "Video";
  heading?: ReactNode;
  track: Player;
  stop: () => void;
  /** Without sound controls: the Audio section owns the volume. */
  silent?: boolean;
  /** Why only the volume works, e.g. the sound comes from the video. */
  locked?: string;
  /** A short muted remark beside the title, e.g. a video without sound. */
  note?: string;
}

export function Playback({ name, heading, track, stop, silent, locked, note }: Props) {
  const { title, kind, playing, volume, loop, muted, position, duration, loading, blocked } =
    useSyncExternalStore(track.subscribe, track.snapshot);
  const active = kind === "video" || kind === "audio";
  const time = `${clock(position)} / ${clock(duration)}`;
  const status = locked ? locked : loading ? "Loading…" : blocked ? (playing ? "Muted until the session screen is clicked" : "Press Play for sound") : playing ? "Playing" : track.ended ? "Ended" : "Paused";
  return (
    <div className="desk-playback" data-active={active} role="group" aria-label={name + " controls"}>
      {heading && <div className="desk-display-heading desk-playback-head">
        {heading}
        {active && note
          ? <span className="desk-playback-line">
            <strong className="desk-audio-title" dir="auto" title={title}>{title}</strong>
            <small className="desk-playback-note">{note}</small>
          </span>
          : active
            ? <strong className="desk-audio-title" dir="auto" title={title}>{title}</strong>
            : <small className="desk-audio-title" data-idle role="status">No {name.toLowerCase()}</small>}
        {active && <small data-playing={playing} role="status">{status}</small>}
      </div>}
      <div className="desk-seek">
        <input type="range" min={0} max={duration || 1} step={0.1} value={position} disabled={!active || !duration || !!locked}
          aria-label={`Seek ${name.toLowerCase()}`} aria-valuetext={time}
          onChange={(event) => track.seek(event.currentTarget.valueAsNumber)} />
        <span>{time}</span>
      </div>
      <div className="desk-transport">
        <Button name={name} icon={playing ? "Pause" : "Play"} onClick={track.toggle} disabled={!active || loading || !!locked} reason={locked} />
        <Button name={name} icon="Stop" onClick={stop} disabled={!active || !!locked} reason={locked} />
        <Button name={name} icon="Loop" onClick={track.repeat} pressed={loop} disabled={!active || !!locked} reason={locked} />
        {silent && <Button name={name} icon="Restart" onClick={track.restart} disabled={!active || loading} />}
        {!silent && <>
          <Button name={name} icon={muted ? "Unmute" : "Mute"} onClick={track.mute} disabled={!active || !!locked} reason={locked} />
          <input type="range" min={0} max={100} value={volume} aria-label={`${name} volume`} disabled={!active}
            aria-valuetext={`${volume}%`} onChange={(event) => track.volume(event.currentTarget.valueAsNumber)} />
          <span>{volume}%</span>
        </>}
      </div>
    </div>
  );
}
