import { useSyncExternalStore } from "react";
import type { SessionScreenController } from "../lib/session";
import { Playback } from "./Playback";

/** The film on the Session screen. Its sound belongs to the Audio section. */
export function VideoControls({ session, onOpen }: { session: SessionScreenController; onOpen: () => void }) {
  const screen = session.players.screen;
  const film = useSyncExternalStore(screen.subscribe, screen.snapshot);
  const note = film.kind === "video" && film.sound === false ? "No sound in this video" : undefined;
  return (
    <section className="desk-mixer desk-video" aria-label="Video">
      <Playback name="Video" track={screen} stop={session.ready} silent note={note}
        heading={<h3><button type="button" title="Open Media" onClick={onOpen}>Video</button></h3>} />
    </section>
  );
}
