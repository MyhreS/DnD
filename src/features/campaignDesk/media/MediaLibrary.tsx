import type { MediaAudience } from "../display/lib/audience";
import { useRef, useState } from "react";
import { Sigil } from "@/components/icons";
import type { CampaignMedia, CampaignScope, CueChannel } from "../types";
import { useMediaUpload } from "./hooks/useMediaUpload";
import { isMap, useShelf } from "../reference/model";
import { mediaAccept } from "./lib/mediaFiles";
import { MediaChoice } from "./MediaChoice";
import { MediaIndex, type MediaView } from "./MediaIndex";
import { MediaMark } from "./MediaMark";
import { MediaPreview } from "./MediaPreview";
import "./media.css";

export interface MediaProps {
  maps?: boolean;
  sound?: boolean;
  audience: MediaAudience;
  onPrepare?: (file: CampaignMedia) => void;
  prepared?: ReadonlySet<string>;
  preparing?: boolean;
  scope: CampaignScope;
  onCue: (media: CampaignMedia, channel: CueChannel) => void;
}

const allFiles = { query: "", folder: "", kind: "all" } as const;

export function MediaLibrary(props: MediaProps) {
  const { scope } = props;
  // Never render even a single frame of the previous DM or campaign.
  return <ScopedLibrary key={JSON.stringify([scope.uid, scope.worldId, scope.preview])} {...props} />;
}

function ScopedLibrary({ scope, audience, onCue, onPrepare, prepared, preparing, maps = false, sound = false }: MediaProps) {
  const { files: all, error, retry } = useShelf().media;
  const files = all?.filter(f => (isMap(f) && f.kind === "image") === maps && (!sound || f.kind === "audio"));
  const label = maps ? "Maps" : sound ? "Sound" : "Media";
  const { upload, transfer, cancel, notice, dismiss } = useMediaUpload(scope, maps ? "Maps" : undefined);
  const [dragging, setDragging] = useState(false);
  const [view, setView] = useState<MediaView>({ ...allFiles, byType: false });
  const [current, setCurrent] = useState<string | null>(null);
  const [saving, setSaving] = useState<CampaignMedia | null>(null);
  const library = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const uploadControl = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const previous = useRef<HTMLButtonElement>(null);

  function changeView(patch: Partial<MediaView>) {
    setView(current => ({ ...current, ...patch }));
    if (list.current) list.current.scrollTop = 0;
  }

  function add(selected: FileList | null) {
    if (transfer || !selected?.length) return;
    changeView(allFiles);
    void upload(Array.from(selected).filter(f => sound ? f.type.startsWith("audio/") : !maps || f.type.startsWith("image/")));
  }

  function start(file: CampaignMedia, channel: CueChannel) {
    if (file.kind === "pdf") return;
    library.current?.querySelector<HTMLMediaElement>(".media-stage audio, .media-stage video")?.pause();
    onCue(file, channel);
  }

  function close() {
    const button = previous.current;
    setCurrent(null);
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) {
        (button?.isConnected ? button : uploadControl.current)?.focus();
      }
    });
  }

  if (!files) return (
    <section className="desk-panel media-cover">
      <h1>{label}</h1>
      {error ? <>
        <p role="alert">{error}</p>
        <button type="button" className="btn btn-ghost" onClick={retry}>Try again</button>
      </> : <p role="status">Opening library…</p>}
    </section>
  );

  // Keep a pending deletion on screen until the server confirms it, even if
  // Firestore's optimistic snapshot has already removed the last file.
  const selected = saving ?? files.find(file => file.id === current);
  const folders = Array.from(new Set(files.flatMap(file => file.folder ? [file.folder] : []))).sort((a, b) => a.localeCompare(b));
  const uploadButton = (
    <button type="button" className="btn btn-primary media-upload" ref={uploadControl}
      disabled={!!transfer} onClick={() => picker.current?.click()}>
      <MediaMark name="upload" />Upload files
    </button>
  );

  const status = transfer ? (
    <div className="media-progress">
      <div>
        <span>{transfer.title}</span>
        <button type="button" className="game-text-button" onClick={cancel}
          disabled={transfer.cancelling || (transfer.percent === null && transfer.index === transfer.count)}>
          {transfer.cancelling ? "Cancelling…" : "Cancel"}
        </button>
      </div>
      <div role="status">
        <progress aria-label="Upload progress" value={transfer.percent ?? 100} max={100} />
        {transfer.index} of {transfer.count} · {transfer.percent === null ? "Saving…" : `${transfer.percent}%`}
      </div>
    </div>
  ) : notice && (
    <div className="media-notice">
      <span role={notice.error ? "alert" : "status"}>{notice.text}</span>
      <button type="button" className="game-text-button" onClick={dismiss} aria-label="Dismiss">×</button>
    </div>
  );

  return (
    <div ref={library} className={`media-library${selected ? " media-open" : ""}${dragging ? " media-drag" : ""}`}
      onDragOver={event => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        if (!transfer) setDragging(true);
      }}
      onDragLeave={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={event => {
        event.preventDefault();
        setDragging(false);
        add(event.dataTransfer.files);
      }}>
      <input hidden type="file" multiple accept={sound ? "audio/*" : maps ? "image/*" : mediaAccept} ref={picker} aria-label="Choose media files"
        onChange={event => { add(event.target.files); event.target.value = ""; }} />
      {!files.length && !selected ? (
        <section className="desk-panel media-cover">
          <Sigil aria-hidden="true" width={58} height={58} />
          <h1 className="page-title">{label}</h1>
          <p>{maps ? "Add a map to preview it privately." : sound ? "Add music or sound for the table." : "Choose when to share images, films and sounds with the table."}</p>
          {!transfer && uploadButton}
          {status}
          <p className="media-formats">Drop files here · Up to 250 MiB each<br />
            {maps ? "JPEG, PNG, WebP and GIF" : sound ? "MP3, WAV, M4A, Ogg and WebM"
              : "PDF, JPEG, PNG, WebP, GIF, MP3, WAV, M4A, Ogg, MP4, MOV and WebM"}
          </p>
          {scope.preview && <p className="media-temporary">Preview files disappear on reload.</p>}
        </section>
      ) : (
        <>
          <section className="desk-panel media-catalogue" aria-label="Media library">
            <div className="media-bar">
              <div>
                <h1>{label}</h1>
                <p>Open a file to preview it privately.</p>
              </div>
              {uploadButton}
            </div>
            {status}
            <MediaIndex imagesOnly={maps} files={files} folders={folders} view={view} list={list}
              onChange={changeView} onReset={() => changeView(allFiles)}>
              {file => (
                <MediaChoice key={file.id} file={file} current={file.id === current}
                  openRef={file.id === current ? previous : undefined} disabled={!!saving}
                  audience={file.kind === "audio" ? audience.audio : audience.screen} onStart={start} onOpen={() => { setCurrent(file.id); dismiss(); }}
                  onPrepare={onPrepare} preparing={preparing} saved={prepared?.has(file.id)} />
              )}
            </MediaIndex>
          </section>
          {selected && (
            <MediaPreview key={selected.id} scope={scope} media={selected}
              audience={selected.kind === "audio" ? audience.audio : audience.screen} folders={folders}
              onClose={close} onCue={onCue} pending={!!saving} onPending={setSaving}
              onPrepare={onPrepare} preparing={preparing} saved={prepared?.has(selected.id)} />
          )}
        </>
      )}
    </div>
  );
}
