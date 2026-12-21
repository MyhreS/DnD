import { useHall, usePortrait } from "../hooks/useHall";

function Portrait({ look }: { look: string }) {
  const ref = usePortrait(look);
  return <div className="hall-hunter" ref={ref} />;
}

/** A cleared session screen only receives a list of public costumes. Neither the
 * workshop's current selection nor a player's sheet belongs here. */
export function ReadyScreen({ looks, children }: { looks: string[]; children?: import("react").ReactNode }) {
  const group = useHall(looks);
  return (
    <article className="table-scene table-ready">
      <div className="hall-arch" aria-hidden="true">
        {Array.from({ length: 14 }, (_, index) => <i key={index} style={{
          left: (index * 31 % 87 + 6) + "%", top: (index * 23 % 58 + 28) + "%",
          animationDelay: -index * 2.73 + "s", animationDuration: 13 + index % 7 + "s",
        }} />)}
      </div>
      {children ?? <div className="hall-party" ref={group} role="img"
        aria-label={!looks.length ? "Catacombs & Starspawns"
          : looks.length === 1 ? "One Hunter in the hall" : looks.length + " Hunters in the hall"}>
        {looks.length ? looks.map((look, i) => <Portrait look={look} key={look + i} />)
          : <div className="table-title" />}
      </div>}
    </article>
  );
}
