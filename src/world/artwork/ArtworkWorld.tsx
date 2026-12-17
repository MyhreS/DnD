import type { Room } from "./page";
import { Storm } from "../Storm";
import { HunterCanvas } from "../WorldLayers";
import { hunterArt } from "../hunterArt";
import { useFolio } from "./hooks/useFolio";
import { LivingPaint } from "./LivingPaint";
import "./artwork.css";

const paintings = ["citadel", "chapel", "sheet", "council", "archive"] as const;

function Artwork({ place, active }: { place: Room; active: boolean }) {
  const name = place === "sheet" ? "chapel" : place;
  return (
    <div className="artwork-paint">
      <img src={`/world/${name}.webp`} alt="" width={1672} height={941} draggable={false} />
      {active && <LivingPaint name={name} />}
    </div>
  );
}

type Props = { room: Room; model?: string | null; onReady: (value: boolean) => void };

export function ArtworkWorld({ room, model, onReady }: Props) {
  const { stage, leaf, from, moving, direction, depth, liveGames } = useFolio(room, onReady);
  const hunter = model && hunterArt(model) ? model : "warden";
  return (
    <div
      className="artwork-world"
      ref={stage}
      data-room={from.room}
      data-moving={moving || undefined}
      data-direction={moving ? direction : undefined}
      data-depth={depth}
      data-from-depth={moving ? from.depth : undefined}
    >
      {paintings.map((place) => {
        const active = place === room || place === from.room;
        const hall = place === "chapel" || place === "sheet";
        // Warm the selected rig while the player is on the title page.
        // Keep it paused behind the sheet and Live games so the return
        // reveals the same painted rig, even if the hunter has been turned.
        const prepare =
          !!model &&
          ((place === "chapel" && (room === "citadel" || room === "sheet" || liveGames)) ||
            (place === "sheet" && room === "chapel" && !moving));
        return (
          <div
            key={place}
            className="artwork-panel"
            data-place={place}
            data-active={active || undefined}
            data-front={(moving && place === from.room) || undefined}
          >
            <Artwork place={place} active={active} />
            {place === "citadel" && <Storm />}
            {hall && (active || prepare) && (
              <>
                {active && (
                  <div className="artwork-portrait" style={{ backgroundImage: `url(${hunterArt(hunter)})` }} />
                )}
                <HunterCanvas active={active} model={hunter} editing={place === "sheet"} />
              </>
            )}
          </div>
        );
      })}
      <canvas className="artwork-leaf" width="1" height="1" ref={leaf} />
    </div>
  );
}
