import type { DisplaySession } from "../lib/session";
import { Playback } from "./Playback";

/** The film on the Session screen. Its sound belongs to the Audio section. */
export function VideoControls({ session, onOpen }: { session: DisplaySession; onOpen: () => void }) {
  return (
    <section className="desk-mixer desk-video" aria-label="Video">
      <Playback name="Video" track={session.players.screen} stop={session.ready} silent
        heading={<h3><button type="button" title="Open Media" onClick={onOpen}>Video</button></h3>} />
    </section>
  );
}
