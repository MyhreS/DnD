import type { ReactNode } from "react";
import type { EnemyLibrary } from "../lib/enemies";

/** Keep an unsaved draft or copy selection mounted if the listener disconnects. */
export function LibraryStatus({ library, attempted, children }: {
  library: EnemyLibrary;
  attempted: boolean;
  children?: ReactNode;
}) {
  if (library.failed) {
    return (
      <p role="alert">
        {library.error} <button type="button" className="game-text-button" onClick={library.retry}>Try again</button>
      </p>
    );
  }
  if (library.loading) return <p role="status">Reconnecting…</p>;
  if (attempted && library.error) return <p role="alert">{library.error}</p>;
  return children;
}
