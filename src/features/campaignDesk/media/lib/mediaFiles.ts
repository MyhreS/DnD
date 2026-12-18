import type { CampaignMedia, CueChannel, MediaKind } from "../../types";

const formats = new Map<string, MediaKind>([
  ["application/pdf", "pdf"],
  ["image/jpeg", "image"], ["image/png", "image"], ["image/webp", "image"], ["image/gif", "image"],
  ["audio/mpeg", "audio"], ["audio/mp3", "audio"], ["audio/wav", "audio"], ["audio/x-wav", "audio"],
  ["audio/mp4", "audio"], ["audio/x-m4a", "audio"], ["audio/ogg", "audio"], ["audio/webm", "audio"],
  ["video/mp4", "video"], ["video/webm", "video"], ["video/quicktime", "video"],
]);

export const mediaAccept = Array.from(formats.keys()).join(",");
const mediaLimit = 250 * 1024 * 1024;
export const titleLimit = 120;

// Only the dedicated sound folders change the one-click action. The private
// preview always offers all three audio channels, regardless of folder.
export function startAction(file: Pick<CampaignMedia, "kind" | "folder">): { label: string; channel: CueChannel } | null {
  if (file.kind === "pdf") return null;
  if (file.kind === "image") return { label: "Show image", channel: "screen" };
  if (file.kind === "video") return { label: "Play video", channel: "screen" };
  const folder = file.folder?.trim().toLowerCase();
  if (folder === "ambience" || folder === "ambiance") return { label: "Play ambience", channel: "ambience" };
  if (folder === "effects" || folder === "sound effects" || folder === "sfx") return { label: "Play effect", channel: "effect" };
  return { label: "Play music", channel: "music" };
}

export class MediaError extends Error {}

export function mediaErrorMessage(error: unknown, fallback: string) {
  if (error instanceof MediaError) return error.message;
  switch ((error as { code?: string } | null)?.code) {
    case "storage/unauthenticated":
    case "storage/unauthorized":
    case "unauthenticated":
    case "permission-denied":
      return "Access denied. Check that you’re signed in as this campaign’s DM.";
    case "storage/object-not-found":
    case "not-found":
      return "This file is missing. Remove its entry and upload it again.";
    case "storage/quota-exceeded":
      return "The storage limit has been reached. Try again later.";
    case "storage/retry-limit-exceeded":
    case "unavailable":
      return "Couldn’t connect. Check your connection and try again.";
    default:
      return fallback;
  }
}

export function mediaKind(contentType: string, size: number) {
  if (!Number.isSafeInteger(size) || size < 1) throw new MediaError("Choose a file that isn’t empty.");
  if (size > mediaLimit) throw new MediaError("Choose a file up to 250 MiB.");
  const kind = formats.get(contentType);
  if (!kind) throw new MediaError("Use PDF, JPEG, PNG, WebP, GIF, MP3, WAV, M4A, Ogg, WebM, MP4 or MOV.");
  return kind;
}

// A browser can infer the MIME type from the extension alone. Check the
// container signature before uploading or handing a blob to a media element.
export async function checkMediaHeader(file: Blob, type: string) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const header = String.fromCharCode(...bytes);
  const at = (offset: number, ...values: string[]) => values.some(value => header.startsWith(value, offset));
  let valid: boolean;
  switch (type) {
    case "application/pdf": {
      const end = await file.slice(-1024).text();
      valid = /^%PDF-(?:1\.[0-7]|2\.0)[\r\n]/.test(header) && /%%EOF\s*$/.test(end);
      break;
    }
    case "image/jpeg": valid = at(0, "\xff\xd8\xff"); break;
    case "image/png": valid = at(0, "\x89PNG\r\n\x1a\n"); break;
    case "image/gif": valid = at(0, "GIF87a", "GIF89a"); break;
    case "image/webp": valid = at(0, "RIFF") && at(8, "WEBP"); break;
    case "audio/mpeg":
    case "audio/mp3": valid = at(0, "ID3") || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0); break;
    case "audio/wav":
    case "audio/x-wav": valid = at(0, "RIFF", "RIFX", "RF64") && at(8, "WAVE"); break;
    case "audio/ogg": valid = at(0, "OggS"); break;
    case "audio/webm":
    case "video/webm": valid = at(0, "\x1a\x45\xdf\xa3"); break;
    case "audio/mp4":
    case "audio/x-m4a":
    case "video/mp4":
    case "video/quicktime":
      valid = bytes[0] < 0x20 && at(4, "ftyp", "moov", "mdat", "wide", "free", "skip");
      break;
    default: valid = false;
  }
  if (!valid) throw new MediaError("The file doesn’t match its format. Try exporting it again.");
}

export function mediaTitle(title: string) {
  const trimmed = title.trim();
  if (!trimmed || trimmed.length > titleLimit) throw new MediaError("Enter a title of 1 to 120 characters.");
  return trimmed;
}

export function fileTitle(file: File) {
  const name = file.name.replace(/\.[^.]+$/, "").trim() || "Untitled";
  // Avoid splitting a surrogate pair at the input's maximum length.
  return name.slice(0, titleLimit).replace(/[\ud800-\udbff]$/, "").trimEnd();
}

export function mediaDetails({ contentType, size }: CampaignMedia) {
  const ext = contentType.split("/")[1].replace(/^x-/, "").replace("mpeg", "mp3").replace("quicktime", "mov");
  const bytes = size < 1024 ? `${size} B` : size < 1024 ** 2
    ? `${Math.ceil(size / 1024)} KiB` : `${(size / 1024 ** 2).toFixed(1)} MiB`;
  return `${ext.toUpperCase()} · ${bytes}`;
}
