/** The signed-in DM and one of their saved campaigns. */
export interface CampaignScope {
  uid: string;
  worldId: string;
  preview: boolean;
}

export type MediaKind = "image" | "video" | "audio" | "pdf";
// Two layers: the screen (image or film, with its own sound) and one plain
// audio track, kept under the existing "music" key. Both mix at their volumes.
export type CueChannel = "screen" | "music";

export interface CampaignMedia {
  id: string;
  title: string;
  folder?: string;
  kind: MediaKind;
  contentType: string;
  size: number;
  createdAt: number;
  /** Videos only: whether the file has a soundtrack. Unset until checked. */
  sound?: boolean;
}

/** Only information the DM has chosen to share with the table. */
export interface PublicBattle {
  title: string;
  round: number;
  activeIndex: number;
  rows: {
    name: string;
    initiative: number;
    conditions: string[];
    health?: { current: number | null; max: number | null; damage: number | null; temp: number };
    madness?: { value: number; max: number | null; insane: boolean };
    ac?: number;
  }[];
}
