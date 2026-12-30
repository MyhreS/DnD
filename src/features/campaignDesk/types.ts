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
  /** Only assigned to shared catalogue art, never used for mutations. */
  artworkWorld?: string;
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

/** A coarse, public word for how a combatant is holding up. Only derived
 * from HP the table may already see (Hunters, or an enemy with HP shown). */
export type PublicWound = "unhurt" | "hurt" | "bloodied" | "near-death" | "down";

/** One combatant on the session screen: public fields only. */
export interface PublicFighter {
  /** The combatant id: a React key and the feed's identity, never rendered. */
  id: string;
  kind: "pc" | "monster";
  name: string;
  initiative: number;
  /** Hunter only: the character this row plays, so a player finds their own turn. */
  characterId?: string;
  /** The Hunter's public artwork (the same look the hall shows). */
  look?: string;
  /** Condition name, and how many rounds it has lasted so far. */
  conditions: { name: string; rounds: number | null }[];
  defeated: boolean;
  health?: { current: number | null; max: number | null; damage: number | null; temp: number };
  wound?: PublicWound;
  madness?: { value: number; max: number | null; insane: boolean };
  ac?: number;
  /** Hunter only: Not Tonight! is still held. */
  notTonight?: boolean;
}

/** Only information the DM has chosen to share with the table. */
export interface PublicBattle {
  title: string;
  round: number;
  activeIndex: number;
  rows: PublicFighter[];
}
