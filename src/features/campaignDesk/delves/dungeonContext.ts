import { createContext, type ReactNode } from "react";
import type { Camera } from "./Chart";
export const DungeonViews = createContext<{
  game: import("@/types").Game | null;
  roomId: string;
  selectRoom: (id: string) => void;
  queue: (id: string) => void;
  queued: string;
  id: string;
  cam: Camera;
  overview: Camera;
  preview: ReactNode;
} | null>(null);
