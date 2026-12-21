import { useBoard } from "../../board/context";

const screenIcon = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
  strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4.5h18v12H3zM9 20h6M12 16.5V20M7 8.5h5m-5 3h8" /></svg>;

/** A quiet way into the DM's private board, off by default. */
export function OpenDmScreen({ onOpen }: { onOpen: () => void }) {
  const count = useBoard()?.count ?? 0;
  return (
    <button type="button" className="desk-dm-chip" onClick={onOpen} aria-label={"DM screen" + (count ? " " + count : "")}
      title="Open your private DM screen. Players never see it.">
      {screenIcon}<span>DM screen</span>{!!count && <>{" "}<b>{count}</b></>}
    </button>
  );
}

export function CloseDmScreen({ onClose }: { onClose: () => void }) {
  return (
    <button type="button" className="desk-dm-close" onClick={onClose} title="Back to the Session screen controls">
      <span aria-hidden="true">‹</span> Close DM screen
    </button>
  );
}

/** "Added to DM screen · Open": confirms an add without taking over Controls. */
export function BoardAdded({ title, onOpen, onDismiss }: { title?: string; onOpen: () => void; onDismiss: () => void }) {
  return (
    <p className="desk-notice desk-board-added" role="status" hidden={!title}>
      {title && <>{screenIcon}<span>Added <b>{title}</b> to DM screen</span>
        <button type="button" onClick={() => { onDismiss(); onOpen(); }}>Open</button></>}
    </p>
  );
}
