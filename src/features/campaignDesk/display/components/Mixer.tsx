import { useSyncExternalStore } from "react";
import type { DisplaySession } from "../lib/session";
import { Playback } from "./Playback";

/** Two sound layers that play together: looping music under a voice line
 * or sound effect. The film's own sound sits with the screen controls. */
export function Mixer({ session, onOpen }: { session: DisplaySession; onOpen: () => void }) {
  const music = session.players.music;
  const { duck } = useSyncExternalStore(music.subscribe, music.snapshot);
  return (
    <>
      <section className="desk-mixer" aria-label="Music">
        <Playback name="Music" track={music} stop={session.stopAudio}
          heading={<h3><button type="button" title="Open Media" onClick={onOpen}>Music</button></h3>} />
        <label className="desk-duck" title="Lower the music while the video or a voice line has sound">
          <input type="checkbox" checked={duck} onChange={music.toggleDuck} />
          Lower under video &amp; voice
        </label>
      </section>
      <section className="desk-mixer desk-voice" aria-label="Voice">
        <Playback name="Voice" track={session.players.effect} stop={session.stopVoice}
          heading={<h3><button type="button" title="Open Media" onClick={onOpen}>Voice</button></h3>} />
      </section>
    </>
  );
}
