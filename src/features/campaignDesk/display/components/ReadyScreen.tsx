import { useHall, usePortrait } from "../hooks/useHall";

function Portrait({ look }: { look: string }) {
  const ref = usePortrait(look);
  return <div className="hall-hunter" ref={ref} />;
}

/** A cleared TV only receives a list of public costumes. Neither the
 * workshop's current selection nor a player's sheet belongs here. */
export function ReadyScreen({ looks }: { looks: string[] }) {
  const group = useHall(looks);
  return (
    <article className="table-scene table-ready">
      <div className="hall-arch" aria-hidden="true">
        {Array.from({ length: 14 }, (_, index) => <i key={index} style={{
          left: (index * 31 % 87 + 6) + "%", top: (index * 23 % 58 + 28) + "%",
          animationDelay: -index * 2.73 + "s", animationDuration: 13 + index % 7 + "s",
        }} />)}
      </div>
      {looks.length ? (
        <div className="hall-party" ref={group} role="img"
          aria-label={looks.length === 1 ? "One Hunter in the hall" : looks.length + " Hunters in the hall"}>
          {looks.map((look, i) => <Portrait look={look} key={look + i} />)}
        </div>
      ) : <div className="table-title" role="img" aria-label="Catacombs &amp; Starspawns" />}
    </article>
  );
}
