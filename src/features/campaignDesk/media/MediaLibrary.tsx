import { useRef, useState, useSyncExternalStore } from "react";
import { Sigil } from "@/components/icons";
import type { MediaQueue } from "../display/lib/queue";
import type { CampaignMedia, CampaignScope, CueChannel, MediaKind } from "../types";
import { useMediaLibrary } from "./hooks/useMediaLibrary";
import { useMediaUpload } from "./hooks/useMediaUpload";
import { mediaAccept, mediaDetails } from "./lib/mediaFiles";
import { MediaMark } from "./MediaMark";
import { MediaPreview } from "./MediaPreview";
import "./media.css";

interface Props {
  audience: string;
  queue: MediaQueue;
  scope: CampaignScope;
  onCue: (media: CampaignMedia, channel: CueChannel) => void;
}

const filters = [["all", "All"], ["image", "Images"], ["audio", "Audio"], ["video", "Videos"], ["pdf", "PDFs"]] as const;

export function MediaLibrary(props: Props) {
  const { scope } = props;
  // Never render even a single frame of the previous DM or campaign.
  return <ScopedLibrary key={JSON.stringify([scope.uid, scope.worldId, scope.preview])} {...props} />;
}

function ScopedLibrary({ scope, audience, queue, onCue }: Props) {
  const { files, error, retry } = useMediaLibrary(scope, queue.sync);
  const { upload, transfer, cancel, notice, dismiss } = useMediaUpload(scope);
  const { items } = useSyncExternalStore(queue.subscribe, queue.snapshot);
  const queued = new Map<string, number>();
  for (const { media } of items) {
    if (media.kind !== "handout") queued.set(media.id, (queued.get(media.id) ?? 0) + 1);
  }
  const [dragging, setDragging] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<MediaKind | "all">("all");
  const [folder, setFolder] = useState("");
  const [current, setCurrent] = useState<string | null>(null);
  const [saving, setSaving] = useState<CampaignMedia | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const uploadControl = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const previous = useRef<HTMLButtonElement>(null);

  function reset() {
    setQuery("");
    setFolder("");
    setFilter("all");
    if (list.current) list.current.scrollTop = 0;
  }

  function add(selected: FileList | null) {
    if (transfer || !selected?.length) return;
    reset();
    void upload(Array.from(selected));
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
      <h1>Media</h1>
      {error ? <>
        <p role="alert">{error}</p>
        <button type="button" className="btn btn-ghost" onClick={retry}>Try again</button>
      </> : <p role="status">Opening library…</p>}
    </section>
  );

  // Keep a pending deletion on screen until the server confirms it, even if
  // Firestore's optimistic snapshot has already removed the last file.
  const selected = saving ?? files.find(file => file.id === current);
  const search = query.trim().toLocaleLowerCase();
  const folders = Array.from(new Set(files.flatMap(file => file.folder ? [file.folder] : []))).sort((a, b) => a.localeCompare(b));
  const selectedFolder = folders.includes(folder) ? folder : "";
  const results = files.filter(file =>
    (!selectedFolder || file.folder === selectedFolder) && (filter === "all" || file.kind === filter)
    && [file.title, file.folder].join(" ").toLocaleLowerCase().includes(search));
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
    <div className={`media-library${selected ? " media-open" : ""}${dragging ? " media-drag" : ""}`}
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
      <input hidden type="file" multiple accept={mediaAccept} ref={picker} aria-label="Choose media files"
        onChange={event => { add(event.target.files); event.target.value = ""; }} />
      {!files.length && !selected ? (
        <section className="desk-panel media-cover">
          <Sigil aria-hidden="true" width={58} height={58} />
          <h1 className="page-title">Media</h1>
          <p>Read PDFs here. Choose when to share images, films and sounds with the table.</p>
          {!transfer && uploadButton}
          {status}
          <p className="media-formats">Drop files here · Up to 250 MiB each<br />
            PDF, JPEG, PNG, WebP, GIF, MP3, WAV, M4A, Ogg, MP4, MOV and WebM
          </p>
          {scope.preview && <p className="media-temporary">Preview files disappear on reload.</p>}
        </section>
      ) : (
        <>
          <section className="desk-panel media-catalogue" aria-label="Media library">
            <div className="media-bar">
              <h1>Media</h1>
              {uploadButton}
            </div>
            {status}
            <label className="media-search">
              <MediaMark name="search" />
              <input type="search" className="input" aria-label="Search media" placeholder="Search media"
                value={query} autoComplete="off" onChange={event => setQuery(event.target.value)} />
            </label>
            {!!folders.length && <select className="input" aria-label="Media folder" value={selectedFolder}
              onChange={event => setFolder(event.target.value)}>
              <option value="">All folders</option>
              {folders.map(name => <option key={name} value={name}>{name}</option>)}
            </select>}
            <div className="media-filters" role="group" aria-label="Filter media">
              {filters.map(([value, label]) => (
                <button key={value} type="button" aria-pressed={filter === value}
                  onClick={() => setFilter(value)}>{label}</button>
              ))}
            </div>
            <div ref={list} className="media-results desktop-list" role="group" aria-label="Media files">
              {results.map(file => (
                <button key={file.id} type="button" ref={file.id === current ? previous : undefined} disabled={!!saving}
                  aria-current={file.id === current ? "true" : undefined}
                  onClick={() => { setCurrent(file.id); dismiss(); }}>
                  <MediaMark name={file.kind} />
                  <span>
                    <strong dir="auto">{file.title}</strong>
                    <small>{file.folder && file.folder + " · "}{mediaDetails(file)}
                      {queued.has(file.id) && <em> · Queued ×{queued.get(file.id)}</em>}
                    </small>
                  </span>
                </button>
              ))}
              {!results.length && <div className="media-none">
                <p role="status">No matching files.</p>
                <button type="button" className="game-text-button" onClick={reset}>Clear filters</button>
              </div>}
            </div>
          </section>
          {selected ? (
            <MediaPreview key={selected.id} scope={scope} audience={audience} media={selected} folders={folders}
              queued={queued.get(selected.id)} onClose={close} onCue={onCue}
              onQueue={queue.add} pending={!!saving} onPending={setSaving} />
          ) : (
            <section className="desk-panel media-idle">
              <Sigil aria-hidden="true" width={46} height={46} />
              <h2>Private preview</h2>
              <p>Choose a file to preview, queue or send to the table.</p>
              {scope.preview && <p className="media-temporary">Preview files disappear on reload.</p>}
            </section>
          )}
        </>
      )}
    </div>
  );
}
