import { useState } from "react";
import type { Room } from "./page";
import { Storm } from "../Storm";
import { HunterCanvas } from "../WorldLayers";
import { hunterArt, resolveFigure } from "../hunterArt";
import { useFolio } from "./hooks/useFolio";
import { LivingPaint } from "./LivingPaint";
import { TurningLeaf } from "./TurningLeaf";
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

type Props = { room: Room; model?: string | null; hunterId?: string; onReady: (value: boolean) => void };

export function ArtworkWorld({ room, model, hunterId, onReady }: Props) {
  const { stage, leaf, ink, id, sheet, from, moving, direction, depth, liveGames } = useFolio(room, onReady);
  const selected = (model && resolveFigure(model)) || "stalker-watch";
  // Closing a party member's sheet restores the player's own selection.
  // Keep the departing figure with the name on that page until it folds.
  const [settledHunter, setSettledHunter] = useState({ model: selected, hunterId });
  if (!moving && (settledHunter.model !== selected || settledHunter.hunterId !== hunterId))
    setSettledHunter({ model: selected, hunterId });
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
      {moving && from.room === room && (
        <div className="artwork-panel" data-place={room} data-active>
          <Artwork place={room} active />
          {room === "citadel" && <Storm />}
        </div>
      )}
      {paintings.map((place) => {
        const active = place === room || place === from.room;
        const front = moving && place === from.room;
        const hunter = front ? settledHunter.model : selected;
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
            data-front={front || undefined}
          >
            <Artwork place={place} active={active} />
            {place === "citadel" && <Storm />}
            {hall && (active || prepare) && (
              <>
                {active && (
                  <div className="artwork-portrait" style={{ backgroundImage: `url(${hunterArt(hunter)})` }} />
                )}
                <HunterCanvas active={active} model={hunter} editing={place === "sheet"}
                  hunterId={front ? settledHunter.hunterId : hunterId} />
              </>
            )}
            {front && <div data-ink={direction} ref={ink} inert />}
          </div>
        );
      })}
      <TurningLeaf page={id} room={room} sheet={sheet} ink={ink} leaf={leaf} />
    </div>
  );
}
