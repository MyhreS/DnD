import { useBoard } from "../../board/context";

const screenIcon = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
  strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4.5h18v12H3zM9 20h6M12 16.5V20M7 8.5h5m-5 3h8" /></svg>;

/** A quiet way into the DM's private board, off by default. Right after an add
 *  it reads "Added · Open" in place, so the confirmation never covers a control. */
export function OpenDmScreen({ onOpen, added }: { onOpen: () => void; added?: string }) {
  const count = useBoard()?.count ?? 0;
  return (
    <button type="button" className="desk-dm-chip" onClick={onOpen} data-added={added ? "" : undefined}
      aria-label={"GM screen" + (count ? " " + count : "")}
      title={added ? `Added ${added}. Open your private GM screen.` : "Open your private GM screen. Players never see it."}>
      {screenIcon}{added ? <span>Added · Open</span> : <span>GM screen</span>}{!!count && <>{" "}<b>{count}</b></>}
    </button>
  );
}

export function CloseDmScreen({ onClose }: { onClose: () => void }) {
  return (
    <button type="button" className="desk-dm-close" onClick={onClose} title="Back to the Session screen controls">
      <span aria-hidden="true">‹</span> Close GM screen
    </button>
  );
}

/** Announces each add to assistive tech; the chip or rail shows it visually. */
export function BoardAdded({ title }: { title?: string }) {
  return <p className="desk-board-added" role="status">{title && `Added ${title} to GM screen`}</p>;
}
