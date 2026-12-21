import { useBoard } from "./context";
import { dress } from "./dress";

const blank = "<!doctype html><html><head></head><body></body></html>";

/** Hosts the private DM screen inside Controls. The board keeps its own
 *  document (fonts, realm palette, board.css), exactly as in its old pop-up,
 *  so its page-level styles never reach the desk. */
export function BoardFrame() {
  const board = useBoard();
  if (!board) return null;
  const { attach } = board;
  return <>
    <button type="button" className="game-text-button" onClick={board.popOut}>
      {board.popped ? "Focus private window" : "Pop out DM screen ↗"}
    </button>
    {board.blocked && <small role="alert">Allow pop-ups for this site and try again.</small>}
    <iframe className="desk-board-frame" title="DM screen" srcDoc={blank}
    ref={() => () => attach(null)}
    onLoad={(event) => {
      const doc = event.currentTarget.contentDocument;
      if (!doc) return;
      dress(doc);
      attach(doc.body);
    }} />
  </>;
}
