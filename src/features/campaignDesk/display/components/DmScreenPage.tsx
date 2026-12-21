import { useBoard } from "../../board/context";
import "../screen.css";

/** The DM screen's page in Controls, laid out like the Session screen tab:
 *  the private board is its own window, opened (or brought forward) here. */
export function DmScreenPage() {
  const board = useBoard();
  if (!board) return null;
  const { popped, popOut, blocked, count } = board;
  const tiles = count ? count + (count === 1 ? " tile" : " tiles") : "No tiles yet";
  return (
    <section className="desk-overview" aria-label="DM screen">
      <div className="desk-display-heading"><h3>On the DM screen</h3></div>
      <div className="desk-session-screen-body desk-dm-screen-body">
        <div className="desk-session-screen" data-scene="closed">
          <button type="button" className="desk-session-screen-frame" onClick={popOut}
            aria-label={popped ? "Show DM screen" : "Open DM screen"}
            title={popped ? "Bring your DM screen window to the front" : "Open your private DM screen in its own window. Players never see it."}>
            <span className="desk-session-screen-open">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="M3 4.5h18v12H3zM9 20h6M12 16.5V20M7 8.5h5m-5 3h8" />
              </svg>
              {popped ? "Show DM screen" : "Open DM screen"}
            </span>
          </button>
        </div>
        <div className="desk-session-screen-status" data-state={popped ? "live" : "closed"}>
          <p role="status">
            <i aria-hidden="true" />
            <strong>{popped ? "Open" : "Closed"}</strong>
            <span>{tiles} · Only you see it</span>
          </p>
        </div>
        {blocked && <p role="alert">Allow pop-ups for this site and try again.</p>}
      </div>
    </section>
  );
}
