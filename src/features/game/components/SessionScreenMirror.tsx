import { useRef, useState, type ReactNode } from "react";
import type { MediaCue } from "@/api/sessionScreen";
import { Battle } from "@/features/campaignDesk/display/components/BattleScreen";
import type { CueChannel, PublicBattle } from "@/features/campaignDesk/types";
import { primeAudio } from "@/lib/audio/context";
import { useSessionScreenFile, useSessionScreenPlayback, type SessionScreenFeed } from "../hooks/useSessionScreenFeed";
import { useSessionScreenVolume } from "../hooks/useSessionPanel";
import { useBriefNote } from "../hooks/useBriefNote";
import "@/features/campaignDesk/display/table-battle.css";
import "@/features/campaignDesk/display/compact-battle.css";
import "./session-screen-mirror.css";

type Track = MediaCue & { stamp: number };
const labels = { music: "Audio", screen: "Film" };
const kinds = { handout: "Handout", image: "Artwork", video: "Film", audio: "Film" };
const noSound = "This video has no sound";

/** A read-only mirror of the DM's screen and, once the player opts in, its
 * sound. Minimized it is a small tile; expanded it floats larger. */
export function SessionScreenMirror({ gameId, table, active, expanded, onExpand, onClose, battle = null, lobby = null }: {
  gameId: string | null; table: SessionScreenFeed; active: boolean;
  expanded: boolean; onExpand: () => void; onClose: () => void;
  /** The public battle: shown whenever the DM has nothing else on screen. */
  battle?: PublicBattle | null;
  /** What a dark screen shows in a live session: the hall, as on the table. */
  lobby?: ReactNode;
}) {
  const { feed, lost, reconnect } = table;
  const [sound, setSound] = useState(false);
  const { level, setLevel } = useSessionScreenVolume();
  const hearing = sound && active && !lost;
  const screen = feed.screen;
  const music = feed.music;
  const audible = music?.kind === "audio" && music.playing && !music.muted;
  // Which film was read, and whether it has a soundtrack.
  const [film, setFilm] = useState<{ nonce: string; sound: boolean } | null>(null);
  const silent = screen?.kind === "video" && film?.nonce === screen.nonce && !film.sound && music?.kind !== "audio";
  const brief = useBriefNote();
  const fighting = battle?.rows.length ? battle : null;
  const hall = !lost && !screen && !fighting && lobby;
  const status = lost ? "Disconnected" : brief.note
    || [screen ? kinds[screen.kind] : fighting ? "Battle · Round " + fighting.round : hall ? "Hall" : "Dark", audible && (hearing ? "Audio playing" : "Audio muted")].filter(Boolean).join(" · ");
  const label = sound ? "Mute sound" : silent ? noSound : "Enable sound";
  const toggle = () => {
    // Nothing to hear: say so instead of pretending to turn sound on.
    if (!sound && silent) return brief.show(noSound);
    if (!sound) primeAudio();
    setSound(!sound);
  };
  return (
    <section className="session-screen-mirror" aria-label="Session screen">
      <header className="session-screen-view-head">
        <h2>Session screen</h2>
        <span role="status">{status}</span>
        <button type="button" className="session-screen-sound" onClick={toggle} aria-pressed={sound}
          data-silent={silent || undefined} disabled={!gameId || lost} aria-label={label} title={label}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 9h4l5-4v14l-5-4H3Z" />
            <path d={sound ? "M16 8q4 4 0 8M19 5q7 7 0 14" : "M16 9l6 6m0-6-6 6"} />
          </svg>
        </button>
        <button type="button" className="session-screen-expand" onClick={onExpand} aria-expanded={expanded}
          aria-label={expanded ? "Minimize session screen" : "Expand session screen"} title={expanded ? "Minimize session screen" : "Expand session screen"}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={expanded ? "M10 4v6H4M14 20v-6h6" : "M4 10V4h6M20 14v6h-6"} />
          </svg>
        </button>
        <button type="button" className="session-screen-close" onClick={onClose} aria-label="Turn session screen off" title="Turn session screen off">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </header>
      {sound && !lost && <label className="session-screen-volume">
        <span>Volume</span>
        <input type="range" min={0} max={100} value={Math.round(level * 100)} aria-label="Session screen volume"
          onChange={event => setLevel(Number(event.currentTarget.value) / 100)} />
      </label>}
      <div className={screen?.kind === "handout" ? "session-screen-frame is-handout"
        : !screen && fighting ? "session-screen-frame is-battle" : hall ? "session-screen-frame is-hall" : "session-screen-frame"}>
        {lost ? <div className="session-screen-dark" role="alert">
          <p>The session screen lost its connection.</p>
          <button type="button" className="btn btn-ghost" onClick={reconnect}>Reconnect</button>
        </div>
          : !screen && fighting ? <Battle battle={fighting} compact />
          : hall ? hall
          : !screen ? <div className="session-screen-dark">
            <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
              <rect x="3" y="5" width="18" height="12" rx="1" /><path d="M8 20h8M12 17v3" />
            </svg>
            <p>The session screen is dark</p>
            <small>{gameId ? "Nothing is shown right now." : "It lights up when the GM starts the session."}</small>
          </div>
            : screen.kind === "handout" ? <article className="shared-handout" key={screen.nonce} aria-live="polite">
              <h3>Handout</h3><p>{screen.text}</p>
            </article>
              : gameId && <SessionScreenFile key={"screen." + screen.nonce + "." + screen.fileId}
                gameId={gameId} channel="screen" cue={screen} sound={hearing} level={level}
                onSound={heard => setFilm({ nonce: screen.nonce, sound: heard })} />}
      </div>
      {gameId && hearing && music && music.kind !== "handout" && <SessionScreenFile key={"music." + music.nonce + "." + music.fileId}
        gameId={gameId} channel="music" cue={music} sound={hearing} level={level} />}
    </section>
  );
}

function SessionScreenFile({ gameId, channel, cue, sound, level, onSound }: {
  gameId: string; channel: CueChannel; cue: Track; sound: boolean; level: number; onSound?: (sound: boolean) => void;
}) {
  const { url, failed, fail, retry } = useSessionScreenFile(gameId, channel, cue, onSound);
  const photo = useRef<HTMLDialogElement | null>(null);
  const [frame, setFrame] = useState("");
  const playback = useSessionScreenPlayback(url, cue, channel, sound, level);
  const { blocked, play, video } = playback;
  const label = cue.kind === "image" ? "Artwork" : labels[channel];
  if (failed || playback.failed) return <div className="session-screen-dark" role="alert">
    <p>{label} couldn’t load.</p><button type="button" className="btn btn-ghost" onClick={retry}>Retry</button>
  </div>;
  if (!url) return channel === "screen" ? <p className="session-screen-dark" role="status">Loading {label.toLowerCase()}…</p> : null;
  if (cue.kind === "image") return <>
    <button className="shared-art" type="button" aria-label="Expand artwork" onClick={() => photo.current?.showModal()}>
      <img src={url} alt="Artwork shared by the GM" onError={fail} />
      <span aria-hidden="true">⤢</span>
    </button>
    <dialog ref={photo} className="shared-art-large" aria-label="Shared artwork">
      <img alt="Artwork shared by the GM" src={url} />
      <button type="button" onClick={() => photo.current?.close()} aria-label="Close artwork">×</button>
    </dialog>
  </>;
  return <>
    {cue.kind === "video"
      ? <div className="shared-film">
        <video ref={video} src={url} aria-label="Film shared by the GM" playsInline preload="auto"
          onLoadedData={() => setFrame(url)} onError={fail} />
        {frame !== url && <span role="status">Loading film…</span>}
        {frame === url && document.fullscreenEnabled && <button type="button" aria-label="Expand film"
          onClick={() => void video.current?.requestFullscreen().catch(() => {
            if (video.current) video.current.controls = true;
          })}>⤢</button>}
      </div>
      : null}
    {blocked && <button className="btn btn-ghost session-screen-play" type="button" onClick={play}>Play {label.toLowerCase()}</button>}
  </>;
}
