import type { DisplaySession } from "../lib/session";
import { Playback } from "./Playback";

export function Mixer({ session, active, compact }: { session: DisplaySession; active: boolean; compact?: boolean }) {
  return (
    <section className="desk-mixer" aria-label="Playback">
      <div className="desk-display-heading">
        <h3>Playback</h3>
        {active
          ? <button className="game-text-button" type="button" onClick={session.stopAll}
              title="Stop all sound and video and clear the picture">Stop all</button>
          : <span>Choose files in Media</span>}
      </div>
      <Playback name="Music" track={session.players.music} stop={() => session.stop("music")} />
      <Playback name="Ambience" track={session.players.ambience} stop={() => session.stop("ambience")} />
      <Playback name="Sound effect" track={session.players.effect} stop={() => session.stop("effect")} />
      <Playback name="Video" track={session.players.screen} stop={session.ready} hideIdle={compact} />
    </section>
  );
}
