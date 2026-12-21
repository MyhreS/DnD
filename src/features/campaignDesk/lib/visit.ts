import { createContext, useContext, useState } from "react";

/** The DM desk stays mounted (hidden) while the DM is elsewhere in the app,
 * so the Session screen and the DM screen keep running. `shown` is whether
 * the desk is on screen; `visit` counts each time the DM comes back. */
export const DeskVisit = createContext({ shown: true, visit: 0 });

export const useDeskVisit = () => useContext(DeskVisit);

/** This scope's visit: shown only when it and every outer scope are. */
export function useVisitScope(local: boolean) {
  const outer = useDeskVisit();
  const shown = outer.shown && local;
  const [seen, see] = useState({ shown, visit: 0 });
  if (seen.shown !== shown) see({ shown, visit: seen.visit + (shown ? 1 : 0) });
  return { shown, visit: seen.visit };
}
