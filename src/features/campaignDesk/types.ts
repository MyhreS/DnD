/** The signed-in DM and one of their saved campaigns. */
export interface CampaignScope {
  uid: string;
  worldId: string;
  preview: boolean;
}

export type MediaKind = "image" | "video" | "audio" | "pdf";
// Keep the existing music key for the single shared audio track.
// "effect" is the voice layer: a one-shot line or sound over the music.
export type CueChannel = "screen" | "music" | "effect";

export interface CampaignMedia {
  id: string;
  title: string;
  folder?: string;
  kind: MediaKind;
  contentType: string;
  size: number;
  createdAt: number;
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
