/** The projector may be unattended. Follow a change of turn within its
 * roster, without moving the page or interrupting manual browsing on mobile. */
export function revealTurn(row: HTMLElement | null) {
  const list = row?.parentElement;
  if (!row || !list?.classList.contains("desktop-list") || list.scrollHeight <= list.clientHeight) return;
  if (!window.matchMedia("(min-width: 980px)").matches) return;
  const bounds = list.getBoundingClientRect();
  const current = row.getBoundingClientRect();
  if (current.top < bounds.top || current.height > bounds.height) {
    list.scrollTop += current.top - bounds.top;
  } else if (current.bottom > bounds.bottom) {
    list.scrollTop += current.bottom - bounds.bottom;
  }
}
