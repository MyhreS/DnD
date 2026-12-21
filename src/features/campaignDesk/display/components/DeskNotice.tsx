import { autoplay, orphaned } from "../lib/session";

/** A display notice. When only the screen's sound is waiting for a click,
 * offer to bring that window forward instead of covering the session screen. */
export function DeskNotice({ notice, className, open }: { notice: string; className: string; open: () => void }) {
  return (
    <p className={className} role="status">
      {notice}
      {notice === autoplay && <> <button type="button" className="game-text-button" onClick={open}>Show session screen</button></>}
      {notice === orphaned && <> <button type="button" className="game-text-button" onClick={open}>Reopen session screen</button></>}
    </p>
  );
}
