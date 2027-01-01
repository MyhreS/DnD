import { MapGallery } from "../delves/Delves";
import { useState } from "react";
import { MediaLibrary, type MediaProps } from "../media/MediaLibrary";
import { Library } from "./Library";
import { useShelf } from "./model";

export function MediaChapters({ chapter, visited, ...props }: MediaProps & { chapter: string; visited: ReadonlySet<string> }) {
  const { data, loading, error, retry } = useShelf();
  const [vtt, setVtt] = useState(false);
  const [choice, setChoice] = useState("");
  const kinds = [...new Set(data.albums.map(album => album.kind))].sort((a, b) => {
    const rank = (key: string) => key === "Scenes" ? 0 : key === "Factions" ? 1 : 2;
    return rank(a) - rank(b);
  });
  const active = choice || kinds[0] || "Files";
  return <>
    {visited.has("Maps") && <div className="desk-leaf" hidden={chapter !== "Maps"}><div className="map-book">
      <nav className="delve-ui delve-row" aria-label="Map collections">
        <button aria-pressed={!vtt} onClick={()=>setVtt(false)}>Map images</button>
        <button aria-pressed={vtt} onClick={()=>setVtt(true)}>VTT maps</button>
      </nav>
      {vtt ? chapter==="Maps" && <MapGallery/> : <MediaLibrary {...props} maps />}
    </div></div>}
    {visited.has("Media") && <div className="desk-leaf ref-media" hidden={chapter !== "Media"}>
      {error && <button type="button" className="game-text-button" onClick={retry}>Retry collections</button>}
      {!!kinds.length && <nav aria-label="Media collections">{[...kinds, "Sound", "Files"].map(name =>
        <button key={name} type="button" aria-pressed={active === name} onClick={e => {
          e.currentTarget.closest(".ref-media")?.querySelectorAll("video,audio").forEach(el => (el as HTMLMediaElement).pause());
          setChoice(name);
        }}>{name}</button>)}</nav>}
      {loading ? <p role="status">Opening media…</p> : <>
        {kinds.includes(active) && <Library key={active} album={active} />}
        <div className="ref-files" hidden={active !== "Files"}><MediaLibrary {...props} /></div>
        {!!kinds.length && <div className="ref-files" hidden={active !== "Sound"}><MediaLibrary {...props} sound /></div>}
      </>}
    </div>}
  </>;
}
