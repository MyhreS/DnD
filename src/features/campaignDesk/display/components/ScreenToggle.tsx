import { useBoard } from "../../board/context";
import type { Screen } from "../lib/screen";

const screens: [Screen, string][] = [["session", "Session screen"], ["dm", "DM screen"]];

/** Switches Controls between the table's session screen and the DM's private board. */
export function ScreenToggle({ screen, onChange }: { screen: Screen; onChange: (screen: Screen) => void }) {
  const count = useBoard()?.count ?? 0;
  return (
    <div className="desk-screen-toggle" role="group" aria-label="Controls screen">
      {screens.map(([id, label]) => (
        <button type="button" key={id} aria-pressed={screen === id} onClick={() => onChange(id)}
          title={id === "dm" ? "Your private DM screen. Players never see it." : "What the table sees and hears"}>
          {label}{id === "dm" && !!count && <>{" "}<b>{count}</b></>}
        </button>
      ))}
    </div>
  );
}
