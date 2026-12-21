import { Hall } from "@/features/campaignDesk/display/components/ScreenPreview";
import type { Game } from "@/types";
import { useLobbyLooks } from "../hooks/useLobbyLooks";
import "@/features/campaignDesk/display/screen.css";

/** A dark session screen shows the hall, the way the table and the DM's
 * Controls preview do: the gathered Hunters, or the title in an empty hall. */
export function SessionScreenLobby({ game }: { game: Game }) {
  const looks = useLobbyLooks(game);
  const label = !looks.length ? "The hall, waiting for Hunters"
    : looks.length === 1 ? "One Hunter in the hall" : looks.length + " Hunters in the hall";
  return <div className="session-screen-lobby" role="img" aria-label={label}>
    <Hall looks={looks} />
  </div>;
}
