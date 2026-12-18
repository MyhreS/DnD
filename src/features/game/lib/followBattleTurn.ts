/** Only move the desktop list when the turn changes or the pane is resized.
 * The DM can still scroll away to edit a different combatant. */
export function followBattleTurn(row: HTMLElement | null) {
  const list = row?.closest<HTMLElement>(".desktop-list");
  if (!row || !list) return;
  const reveal = () => {
    if (list.scrollHeight <= list.clientHeight || !window.matchMedia("(min-width: 980px)").matches) return;
    const bounds = list.getBoundingClientRect();
    const rect = row.getBoundingClientRect();
    if (rect.top < bounds.top || rect.height > bounds.height) list.scrollTop += rect.top - bounds.top;
    else if (rect.bottom > bounds.bottom) list.scrollTop += rect.bottom - bounds.bottom;
  };
  reveal();
  const observer = new ResizeObserver(reveal);
  observer.observe(list);
  return () => observer.disconnect();
}
