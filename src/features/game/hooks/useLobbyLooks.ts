import { lobbyLooks } from "@/features/campaignDesk/display/lib/hall";
import type { Game } from "@/types";
import { useTableCharacters } from "./useTableCharacters";

/** The public costumes the session screen's hall shows for this session:
 * the seated players' chosen looks, in the order they joined. */
export function useLobbyLooks(game: Game) {
  const seats = game.participantRoster.filter(seat => seat.role === "player");
  const { characters } = useTableCharacters(seats.flatMap(seat => seat.characterId ? [seat.characterId] : []));
  return lobbyLooks(game, null, characters ?? []);
}
