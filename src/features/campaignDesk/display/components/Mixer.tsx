import type { DisplaySession } from "../lib/session";
import { Playback } from "./Playback";

export function Mixer({ session, onOpen }: { session: DisplaySession; onOpen: () => void }) {
  return (
    <section className="desk-mixer" aria-label="Audio">
      <Playback name="Audio" track={session.players.music} stop={session.stopAudio}
        heading={<h3><button type="button" title="Open Media" onClick={onOpen}>Audio</button></h3>} />
    </section>
  );
}
