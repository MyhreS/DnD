import { useRef, useState } from "react";
import type { MediaCue, ReceivedCue } from "@/api/tablePresentation";
import type { CueChannel } from "@/features/campaignDesk/types";
import { primeAudio } from "@/lib/audio/context";
import { DUCK_LEVEL } from "@/lib/audio/mix";
import { useTableFile, useTablePlayback, type TableFeed } from "../hooks/useHunterTable";
import { useScreenVolume } from "../hooks/useScreenDock";
import "./hunter-table.css";

type Track = MediaCue & { stamp: number };
const labels = { music: "Audio", effect: "Voice", screen: "Film" };
const kinds = { handout: "Handout", image: "Artwork", video: "Film", audio: "Film" };

/** A read-only mirror of the DM's screen and, once the player opts in, its sound. */
export function HunterTable({ gameId, table, active, onClose }: {
  gameId: string | null; table: TableFeed; active: boolean; onClose: () => void;
}) {
  const { feed, lost, reconnect } = table;
  const [sound, setSound] = useState(false);
  const { level, setLevel } = useScreenVolume();
  const hearing = sound && active && !lost;
  const screen = feed.screen;
  const music = feed.music;
  const voice = feed.effect;
  // The music dips while the film or a voice line has sound, like at the desk.
  const speaking = (cue?: ReceivedCue) => !!cue && (cue.kind === "video" || cue.kind === "audio")
    && cue.playing && !cue.muted && cue.volume > 0;
  const duck = music?.kind === "audio" && music.duck !== false && (speaking(screen) || speaking(voice)) ? DUCK_LEVEL : 1;
  const audible = music?.kind === "audio" && music.playing && !music.muted;
  const status = lost ? "Disconnected"
    : [screen ? kinds[screen.kind] : "Dark", audible && (hearing ? "Audio playing" : "Audio muted")].filter(Boolean).join(" · ");
  return (
    <section className="hunter-display" aria-label="Shared screen">
      <header className="hunter-screen-view-head">
        <h2>Screen</h2>
        <span role="status">{status}</span>
        <button type="button" className="hunter-screen-sound" onClick={() => { if (!sound) primeAudio(); setSound(!sound); }} aria-pressed={sound}
          disabled={!gameId || lost} aria-label={sound ? "Mute sound" : "Enable sound"} title={sound ? "Mute sound" : "Enable sound"}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 9h4l5-4v14l-5-4H3Z" />
            <path d={sound ? "M16 8q4 4 0 8M19 5q7 7 0 14" : "M16 9l6 6m0-6-6 6"} />
          </svg>
        </button>
        <button type="button" className="hunter-screen-close" onClick={onClose} aria-label="Hide screen" title="Hide screen">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </header>
      {sound && !lost && <label className="hunter-screen-volume">
        <span>Volume</span>
        <input type="range" min={0} max={100} value={Math.round(level * 100)} aria-label="Screen volume"
          onChange={event => setLevel(Number(event.currentTarget.value) / 100)} />
      </label>}
      <div className={screen?.kind === "handout" ? "hunter-screen-frame is-handout" : "hunter-screen-frame"}>
        {lost ? <div className="hunter-screen-dark" role="alert">
          <p>The screen lost its connection.</p>
          <button type="button" className="btn btn-ghost" onClick={reconnect}>Reconnect</button>
        </div>
          : !screen ? <div className="hunter-screen-dark">
            <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
              <rect x="3" y="5" width="18" height="12" rx="1" /><path d="M8 20h8M12 17v3" />
            </svg>
            <p>The screen is dark</p>
            <small>{gameId ? "Nothing is shown right now." : "It lights up when the DM starts the session."}</small>
          </div>
            : screen.kind === "handout" ? <article className="shared-handout" key={screen.nonce} aria-live="polite">
              <h3>Handout</h3><p>{screen.text}</p>
            </article>
              : gameId && <TableFile key={"screen." + screen.nonce + "." + screen.fileId}
                gameId={gameId} channel="screen" cue={screen} sound={hearing} level={level} />}
      </div>
      {gameId && hearing && music && music.kind !== "handout" && <TableFile key={"music." + music.nonce + "." + music.fileId}
        gameId={gameId} channel="music" cue={music} sound={hearing} level={level} duck={duck} />}
      {gameId && hearing && voice && voice.kind === "audio" && <TableFile key={"effect." + voice.nonce + "." + voice.fileId}
        gameId={gameId} channel="effect" cue={voice} sound={hearing} level={level} />}
    </section>
  );
}

function TableFile({ gameId, channel, cue, sound, level, duck = 1 }: {
  gameId: string; channel: CueChannel; cue: Track; sound: boolean; level: number; duck?: number;
}) {
  const { url, failed, fail, retry } = useTableFile(gameId, channel, cue);
  const photo = useRef<HTMLDialogElement | null>(null);
  const [frame, setFrame] = useState("");
  const playback = useTablePlayback(url, cue, channel, sound, level, duck);
  const { blocked, play, video } = playback;
  const label = cue.kind === "image" ? "Artwork" : labels[channel];
  if (failed || playback.failed) return <div className="hunter-screen-dark" role="alert">
    <p>{label} couldn’t load.</p><button type="button" className="btn btn-ghost" onClick={retry}>Retry</button>
  </div>;
  if (!url) return channel === "screen" ? <p className="hunter-screen-dark" role="status">Loading {label.toLowerCase()}…</p> : null;
  if (cue.kind === "image") return <>
    <button className="shared-art" type="button" aria-label="Expand artwork" onClick={() => photo.current?.showModal()}>
      <img src={url} alt="Artwork shared by the DM" onError={fail} />
      <span aria-hidden="true">⤢</span>
    </button>
    <dialog ref={photo} className="shared-art-large" aria-label="Shared artwork">
      <img alt="Artwork shared by the DM" src={url} />
      <button type="button" onClick={() => photo.current?.close()} aria-label="Close artwork">×</button>
    </dialog>
  </>;
  return <>
    {cue.kind === "video"
      ? <div className="shared-film">
        <video ref={video} src={url} aria-label="Film shared by the DM" playsInline preload="auto"
          onLoadedData={() => setFrame(url)} onError={fail} />
        {frame !== url && <span role="status">Loading film…</span>}
        {frame === url && document.fullscreenEnabled && <button type="button" aria-label="Expand film"
          onClick={() => void video.current?.requestFullscreen().catch(() => {
            if (video.current) video.current.controls = true;
          })}>⤢</button>}
      </div>
      : null}
    {blocked && <button className="btn btn-ghost hunter-screen-play" type="button" onClick={play}>Play {label.toLowerCase()}</button>}
  </>;
}
