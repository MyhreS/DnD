import { useShelf } from "../../reference/model";
import type { DisplaySession } from "../lib/session";
import { Playback } from "./Playback";

/** The film on the Session screen. Its sound belongs to the Audio section. */
export function VideoControls({ session, onOpen }: { session: DisplaySession; onOpen: () => void }) {
  const { media, show } = useShelf();
  const films = media.files?.filter(file => file.kind === "video") ?? [];
  const picker = films.length > 0 && (
    <select className="desk-video-pick" aria-label="Show a video" value=""
      onChange={event => {
        const film = films.find(file => file.id === event.currentTarget.value);
        if (film) show(film);
      }}>
      <option value="" disabled>Show a video…</option>
      {films.map(file => <option key={file.id} value={file.id}>{file.title}</option>)}
    </select>
  );
  return (
    <section className="desk-mixer desk-video" aria-label="Video">
      <Playback name="Video" track={session.players.screen} stop={session.ready} silent empty={picker}
        heading={<h3><button type="button" title="Open Media" onClick={onOpen}>Video</button></h3>} />
    </section>
  );
}
