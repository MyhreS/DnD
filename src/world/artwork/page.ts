import { create } from "zustand";
import type { Location } from "react-router-dom";

export type Room = "citadel" | "chapel" | "sheet" | "council" | "archive";

// Preserve a single routed page while its ink disappears behind the fold.
export const usePrintedPage = create<{ page?: Location }>(() => ({}));
