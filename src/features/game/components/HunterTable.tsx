import { useRef, useState } from "react";
import { channels, type MediaCue } from "@/api/tablePresentation";
import type { CueChannel } from "@/features/campaignDesk/types";
import { useSharedScene, useTableFeed, useTableFile, useTablePlayback } from "../hooks/useHunterTable";
import "./hunter-table.css";

type Track = MediaCue & { stamp: number };
const labels = { music: "Music", ambience: "Ambience", effect: "Effect", screen: "Film" };

export function HunterTable({ gameId }: { gameId: string }) {
  const { feed, lost, reconnect } = useTableFeed(gameId);
  const [sound, setSound] = useState(false);
  const screen = feed.screen;
  const area = useSharedScene(screen?.nonce);
  const playing = channels.filter(key => {
    const track = feed[key];
    return track && (track.kind === "audio" || track.kind === "video") && track.playing && !track.muted;
  });
  return (
    <section ref={area} className="hunter-display" aria-label="Shared by the DM">
      <div className="hunter-speakers">
        <span role="status">{lost ? "Display disconnected" : playing.length
          ? playing.map(key => labels[key]).join(" · ") : "Table sound"}</span>
        {lost ? <button type="button" onClick={reconnect}>Reconnect</button>
          : <button type="button" onClick={() => setSound(!sound)} aria-pressed={sound}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 9h4l5-4v14l-5-4H3Z" />
              <path d={sound ? "M16 8q4 4 0 8M19 5q7 7 0 14" : "M16 9l6 6m0-6-6 6"} />
            </svg>
            {sound ? "Mute sound" : "Enable sound"}
          </button>}
      </div>
      {screen?.kind === "handout" && <article className="shared-handout" key={screen.nonce} aria-live="polite">
        <h3>Handout</h3><p>{screen.text}</p>
      </article>}
      {channels.map(channel => {
        const cue = feed[channel];
        if (!cue || cue.kind === "handout" || (cue.kind === "audio" && !sound)) return null;
        return <TableFile key={channel + "." + cue.nonce + "." + cue.fileId}
          gameId={gameId} channel={channel} cue={cue} sound={sound} />;
      })}
    </section>
  );
}

function TableFile({ gameId, channel, cue, sound }: {
  gameId: string; channel: CueChannel; cue: Track; sound: boolean;
}) {
  const { url, failed, fail, retry } = useTableFile(gameId, channel, cue);
  const photo = useRef<HTMLDialogElement | null>(null);
  const [frame, setFrame] = useState("");
  const { blocked, play, video, audio } = useTablePlayback(url, cue, channel, sound);
  const label = cue.kind === "image" ? "Artwork" : labels[channel];
  if (failed) return <div className="hunter-speakers" role="alert">
    <span>{label} couldn’t load.</span><button type="button" onClick={retry}>Retry</button>
  </div>;
  if (!url) return channel === "screen" ? <p role="status">Loading {label.toLowerCase()}…</p> : null;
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
      : <audio ref={audio} src={url} aria-label={label} preload="auto" onError={fail} />}
    {blocked && <button className="btn btn-ghost" type="button" onClick={play}>Play {label.toLowerCase()}</button>}
  </>;
}
