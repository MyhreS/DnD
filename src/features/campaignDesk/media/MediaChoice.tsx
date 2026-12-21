import type { Ref } from "react";
import { DeskChoice } from "../DeskChoice";
import { soundFromVideo } from "../display/lib/audience";
import type { CampaignMedia, CueChannel } from "../types";
import { mediaDetails, startAction } from "./lib/mediaFiles";
import { MediaMark } from "./MediaMark";

interface SaveProps {
  file: CampaignMedia;
  saved?: boolean;
  preparing?: boolean;
  disabled?: boolean;
  onPrepare?: (file: CampaignMedia) => void;
}

export function PrepareMedia({ file, saved, disabled, preparing, onPrepare }: SaveProps) {
  if (!onPrepare && !saved && !preparing) return null;
  return (
    <button type="button" className="media-prepare" disabled={disabled || saved || preparing} onClick={() => onPrepare?.(file)}
      aria-description={file.title + " · DM only"}>
      {saved ? "Saved to session" : "Save to session"}
    </button>
  );
}

interface Props extends SaveProps {
  current: boolean;
  audience: string;
  openRef?: Ref<HTMLButtonElement>;
  onOpen: () => void;
  onStart: (file: CampaignMedia, channel: CueChannel) => void;
}

/** A video known to have no soundtrack, so the DM knows before showing it. */
export function SilentBadge() {
  return <span className="media-silent">No sound</span>;
}

const captions = { image: "Image", video: "Video", audio: "Audio", pdf: "PDF · DM only" };

export function MediaChoice({ file, current, openRef, audience, onOpen, onStart, ...save }: Props) {
  const { kind, title, folder } = file;
  const action = startAction(file);
  const silent = kind === "video" && file.sound === false;
  const detail = [folder, mediaDetails(file)].filter(Boolean).join(" · ");
  return (
    <div role="group" aria-label={title}>
      <DeskChoice title={title} caption={silent ? <>{captions[kind]} <SilentBadge /></> : captions[kind]} detail={detail}
        art={<MediaMark name={kind} />} aria-label={"Open " + title} aria-description={["Private preview", detail, silent && "No sound"].filter(Boolean).join(" · ")}
        aria-current={current || undefined} ref={openRef} disabled={save.disabled}
        onClick={event => {
          // Opening the preview narrows the list. Keep the selected row in reach.
          const row = event.currentTarget.closest(".desk-choice");
          onOpen();
          requestAnimationFrame(() => row?.scrollIntoView({ block: "nearest" }));
        }}>
        {(action || save.onPrepare || save.saved || save.preparing) && <>
          {action && (
            <button className="media-start" type="button" disabled={save.disabled || (kind === "audio" && audience === soundFromVideo)} onClick={() => onStart(file, action.channel)}
              aria-label={action.label + " now"} aria-description={title + " · " + audience}>
              {action.label}
              <small aria-hidden="true">{audience}</small>
            </button>
          )}
          <PrepareMedia file={file} {...save} />
        </>}
      </DeskChoice>
    </div>
  );
}
