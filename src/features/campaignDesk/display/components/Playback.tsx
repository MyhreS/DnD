import { useSyncExternalStore, type ReactNode } from "react";
import type { Player } from "../lib/player";
import "../playback.css";

const paths = {
  Play: "M6 4 20 12 6 20Z",
  Pause: "M8 5V19M16 5V19",
  Stop: "M5 5H19V19H5Z",
  Loop: "m15 2 4 4-4 4M19 6H8a5 5 0 0 0-5 5m6 11-4-4 4-4M5 18h11a5 5 0 0 0 5-5",
  Mute: "M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8M19 5q6 7 0 14",
  Unmute: "M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m0-6-6 6",
};

function Button({ icon, name, onClick, pressed, disabled }: {
  icon: keyof typeof paths;
  name: string;
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
}) {
  const label = `${icon} ${name.toLowerCase()}`;
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={pressed} onClick={onClick} disabled={disabled}>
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
  name: "Music" | "Video" | "Voice";
  heading?: ReactNode;
  track: Player;
  stop: () => void;
  hideIdle?: boolean;
}

export function Playback({ name, heading, track, stop, hideIdle }: Props) {
  const { title, kind, playing, volume, loop, muted, position, duration, loading, blocked } =
    useSyncExternalStore(track.subscribe, track.snapshot);
  const active = kind === "video" || kind === "audio";
  if (!active && hideIdle) return null;
  const time = `${clock(position)} / ${clock(duration)}`;
  const status = loading ? "Loading…" : blocked ? (playing ? "Muted until the screen is clicked" : "Press Play for sound") : playing ? "Playing" : track.ended ? "Ended" : "Paused";
  return (
    <div className="desk-playback" data-active={active} role="group" aria-label={name + " controls"}>
      {heading && <div className="desk-display-heading desk-playback-head">
        {heading}
        {active && <strong className="desk-audio-title" dir="auto" title={title}>{title}</strong>}
        <small data-playing={playing} role="status">{active ? status : "No track selected"}</small>
      </div>}
      {active && <div className="desk-seek">
        <input type="range" min={0} max={duration || 1} step={0.1} value={position} disabled={!duration}
          aria-label={`Seek ${name.toLowerCase()}`} aria-valuetext={time}
          onChange={(event) => track.seek(event.currentTarget.valueAsNumber)} />
        <span>{time}</span>
      </div>}
      <div className="desk-transport">
        <Button name={name} icon={playing ? "Pause" : "Play"} onClick={track.toggle} disabled={!active || loading} />
        <Button name={name} icon="Stop" onClick={stop} />
        <Button name={name} icon="Loop" onClick={track.repeat} pressed={loop} />
        <Button name={name} icon={muted ? "Unmute" : "Mute"} onClick={track.mute} />
        <input type="range" min={0} max={100} value={volume} aria-label={`${name} volume`}
          aria-valuetext={`${volume}%`} onChange={(event) => track.volume(event.currentTarget.valueAsNumber)} />
        <span>{volume}%</span>
      </div>
    </div>
  );
}
