import { createContext, useContext } from "react";

/** Opens the open editor's "delete hunter" confirmation; null when the
 * editor cannot delete (read-only, creating, or no delete handler). */
export const HunterDeleteContext = createContext<(() => void) | null>(null);

export function useHunterDeleteRequest() {
  return useContext(HunterDeleteContext);
}
