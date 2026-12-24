import { createContext, useContext } from "react";
import type { CampaignMedia, CampaignScope } from "../types";

export interface Item {
  id: string; name: string; category: string; type: string; aliases: string;
  origin?: string;
  price: string; weight: string; carry: string; facts: [string, string][];
  rules: string[]; notes: string[]; source: string; images: string[];
}
export interface Album {
  id: string; name: string; kind: string; scope: string; images: string[]; text: string;
}
export interface Catalogue {
  dmBooks?: { id: string; title: string }[];
  rites?: import("./riteIndex").Reading[];
  performers?: Record<string, string[]>;
  items: Item[];
  albums: Album[];
  links: Record<string, { images: string[]; bio: string }>;
  imports: string[];
}
export const empty: Catalogue = { items: [], albums: [], links: {}, imports: [] };

export function isMap(file: Pick<CampaignMedia, "folder">) {
  return /^maps?(?:$|[\s·/:])/i.test(file.folder?.trim() ?? "");
}

interface Shelf {
  scope: CampaignScope;
  data: Catalogue;
  loading: boolean;
  error: boolean;
  retry: () => void;
  media: { files: CampaignMedia[] | null; error: string; retry: () => void };
  files: Map<string, CampaignMedia>;
  audience: string;
  show: (file: CampaignMedia) => void;
}
export const ReferenceContext = createContext<Shelf | undefined>(undefined);
export function useShelf() {
  const shelf = useContext(ReferenceContext);
  if (!shelf) throw new Error("No active campaign.");
  return shelf;
}
