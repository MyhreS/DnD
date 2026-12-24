import { BoardButton } from "../board/Board";
import { useRef, useState } from "react";
import { deleteCampaignMedia, renameCampaignMedia } from "@/api/campaignMedia";
import type { CampaignMedia, CampaignScope, CueChannel } from "../types";
import { useMediaPreview } from "./hooks/useMediaPreview";
import { mediaDetails, mediaErrorMessage, titleLimit } from "./lib/mediaFiles";
import { PdfReader } from "./PdfReader";
import { MediaActions } from "./MediaActions";
import { PrepareMedia } from "./MediaChoice";
import { Lyre } from "./Lyre";
import "./media.css";

interface Props {
  audience: string;
  onPrepare?: (file: CampaignMedia) => void;
  saved?: boolean;
  preparing?: boolean;
  scope: CampaignScope;
  media: CampaignMedia;
  folders?: string[];
  pending?: boolean;
  onPending?: (file: CampaignMedia | null) => void;
  onClose: () => void;
  onCue: (media: CampaignMedia, channel: CueChannel) => void;
}

export function MediaPreview(props: Props) {
  const { scope, audience, media, folders = [], onClose, onCue, pending, onPending, onPrepare, saved, preparing } = props;
  const { url, error: previewError, retry, unsupported, attach, pause } = useMediaPreview(scope, media);
  const [mode, setMode] = useState<"rename" | "delete" | null>(null);
  const [title, setTitle] = useState(media.title);
  const [folder, setFolder] = useState(media.folder ?? "");
  const back = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState("");

  function cancel() {
    setMode(null);
    setError("");
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) back.current?.focus();
    });
  }

  async function save() {
    if (pending || !mode || !onPending) return;
    onPending(media);
    setError("");
    try {
      if (mode === "rename") {
        await renameCampaignMedia(scope, media.id, title, folder);
        cancel();
      } else {
        await deleteCampaignMedia(scope, media.id);
        onClose();
      }
    } catch (reason) {
      setError(mediaErrorMessage(reason, mode === "rename"
        ? "Couldn’t save the title. Try again."
        : "Couldn’t finish deleting. Check your connection and try again."));
    } finally {
      onPending(null);
    }
  }

  function cue(channel: CueChannel) {
    pause();
    onCue(media, channel);
  }

  const playable = !!url && !previewError;
  return (
    <section className="desk-panel media-preview" aria-label="Private preview"
      onKeyDown={event => {
        if (event.key === "Escape" && !pending && !event.defaultPrevented) {
          event.stopPropagation();
          if (mode) cancel();
          else onClose();
        }
      }}>
      <div className="media-tools">
        <button type="button" className="game-text-button" ref={back} autoFocus onClick={onClose} disabled={pending}>
          <span aria-hidden="true">‹ </span>{onPending ? "Back to files" : "Back to session"}
        </button>
        {onPending && !mode && <>
          <button type="button" className="game-text-button"
            onClick={() => { setTitle(media.title); setFolder(media.folder ?? ""); setMode("rename"); }}>Organize</button>
          <button type="button" className="game-text-button"
            onClick={() => { pause(); setMode("delete"); }}>Delete</button>
        </>}
      </div>
      <div className="media-heading">
        <div>
          <h2 dir="auto" title={media.title}>{media.title}</h2>
          <p>{mediaDetails(media)}{media.kind === "video" && media.sound === false && " · No sound"} · <span>{media.kind === "pdf" ? "GM only" : "Private preview"}</span>
            {media.kind === "pdf" && playable && <a className="pdf-original" href={url} download={media.title + ".pdf"}>Download PDF</a>}
          </p>
        </div>
        {!mode && media.kind === "image" && <BoardButton tile={{id:"image:"+media.id,title:media.title,pictures:[media.id]}}/>}
        {!mode && <PrepareMedia file={media} onPrepare={onPrepare} saved={saved} preparing={preparing} />}
      </div>
      <div className="media-stage">
        {previewError ? (
          <div role="alert">
            <p>{previewError}</p>
            <button type="button" className="game-text-button" onClick={retry}>Retry preview</button>
          </div>
        ) : !url ? (
          <p role="status">Loading preview…</p>
        ) : media.kind === "pdf" ? (
          <PdfReader key={url} url={url} title={media.title} />
        ) : media.kind === "image" ? (
          <img src={url} alt={media.title} onError={unsupported} draggable={false} />
        ) : media.kind === "video" ? (
          <video ref={attach} controls playsInline preload="metadata"
            disablePictureInPicture controlsList="nodownload noremoteplayback"
            aria-label={media.title} onError={unsupported} />
        ) : (
          <div className="media-audio">
            <Lyre />
            <audio ref={attach} aria-label={media.title} controlsList="nodownload noremoteplayback"
              controls preload="metadata" onError={unsupported} />
          </div>
        )}
      </div>
      {mode ? (
        <form className="media-edit" onSubmit={event => { event.preventDefault(); void save(); }}>
          {mode === "rename" ? (
            <><label>File title
              <input autoFocus className="input" value={title} maxLength={titleLimit} required autoComplete="off"
                disabled={pending} onFocus={event => event.target.select()}
                onChange={event => setTitle(event.target.value)} />
            </label>
            <label>Folder
              <input className="input" list="campaign-folders" value={folder} placeholder="Choose or name a folder"
                maxLength={60} autoComplete="off" disabled={pending} onChange={event => setFolder(event.target.value)} />
              <datalist id="campaign-folders">{folders.map(name => <option key={name} value={name} />)}</datalist>
            </label></>
          ) : (
            <p>Delete this file permanently from the campaign?</p>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="media-actions">
            <button type="button" className="btn btn-ghost" autoFocus={mode === "delete"}
              onClick={cancel} disabled={pending}>Cancel</button>
            <button className="btn btn-primary" disabled={pending || (mode === "rename" && !title.trim())}>
              {mode === "rename" ? (pending ? "Saving…" : "Save changes") : (pending ? "Deleting…" : "Delete file")}
            </button>
          </div>
        </form>
      ) : media.kind !== "pdf" && (
        <MediaActions kind={media.kind} audience={audience} playable={playable} send={cue} />
      )}
    </section>
  );
}
