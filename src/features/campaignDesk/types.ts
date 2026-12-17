/** The signed-in DM and one of their saved campaigns. */
export interface CampaignScope {
  uid: string;
  worldId: string;
  preview: boolean;
}

export type MediaKind = "image" | "video" | "audio" | "pdf";
export type CueChannel = "screen" | "music" | "ambience" | "effect";

export interface CampaignMedia {
  id: string;
  title: string;
  folder?: string;
  kind: MediaKind;
  contentType: string;
  size: number;
  createdAt: number;
}

export interface TableMessage {
  id: string;
  author: string;
  text: string;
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
    hp?: string;
    ac?: number;
  }[];
}
