import { useSyncExternalStore } from "react";
import { soundFromVideo } from "../lib/audience";
import type { SessionScreenController } from "../lib/session";
import { Playback } from "./Playback";

/** The one audio source. A video with sound on the session screen is the audio: then
 * only the volume works here, and it sets the video's sound. */
export function Mixer({ session, onOpen }: { session: SessionScreenController; onOpen: () => void }) {
  const { screen, music } = session.players;
  const film = useSyncExternalStore(screen.subscribe, screen.snapshot);
  const locked = film.kind === "video" && film.sound ? soundFromVideo : undefined;
  return (
    <section className="desk-mixer" aria-label="Audio">
      <Playback name="Audio" track={locked ? screen : music} stop={session.stopAudio} locked={locked}
        heading={<h3><button type="button" title={locked ?? "Open Media"} disabled={!!locked} onClick={onOpen}>Audio</button></h3>} />
    </section>
  );
}
