import { useRef, type RefObject } from "react";
import type { Combatant, HunterCard } from "@/types";
import { BattlePortrait } from "./BattleEmblem";

/** Keep the current name in the visible part of the rail, without scrolling
 * the page away from a Hunter's own actions or a DM editing someone else. */
function reveal(button: HTMLButtonElement | null) {
  const rail = button?.closest("ol");
  if (!button || !rail) return;
  function follow() {
    if (!button || !rail) return;
    const rect = button.getBoundingClientRect();
    const box = rail.getBoundingClientRect();
    if (rect.left < box.left || rect.right > box.right) rail.scrollLeft += rect.left - box.left - (box.width - rect.width) / 2;
    if (rect.top < box.top || rect.bottom > box.bottom) rail.scrollTop += rect.top - box.top - (box.height - rect.height) / 2;
  }
  follow();
  const observer = new ResizeObserver(follow);
  observer.observe(rail);
  return () => observer.disconnect();
}

export function BattleTurnTrack({ order, currentId, characters, roster, onJump, disabled }: {
  order: Combatant[];
  currentId: string | null;
  characters: HunterCard[];
  roster: RefObject<HTMLDivElement | null>;
  onJump?: (id: string) => void;
  disabled: boolean;
}) {
  const last = useRef<HTMLElement | null>(null);
  function find(id: string) {
    const row = Array.from(roster.current?.querySelectorAll<HTMLElement>(".battle-row") ?? [])
      .find(element => element.dataset.testid === "battle-combatant-" + id);
    if (!row) return;
    last.current?.removeAttribute("data-located");
    row.dataset.located = "";
    last.current = row;
    row.focus({ preventScroll: true });
    row.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "nearest" });
  }

  return (
    <nav className="battle-turn-order" aria-label="Turn order overview">
      <h2>Turn order</h2>
      <ol>
        {order.map((row, index) => {
          const monster = row.kind === "monster";
          const dead = row.defeated || (monster && row.currentHp != null && row.currentHp <= 0);
          const card = monster ? undefined : characters.find(c => c.id === row.characterId);
          const active = row.id === currentId;
          return (
            <li key={row.id}>
              <button type="button" ref={active ? reveal : undefined} aria-disabled={disabled || undefined}
                data-order-id={onJump && row.id}
                aria-keyshortcuts={onJump ? "Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight" : undefined}
                title={onJump && !active ? "Jump to " + row.name + "’s turn" : row.name}
                aria-description={onJump ? "Select to jump to this turn. Drag or use Alt and the arrow keys to reorder." : undefined}
                data-monster={monster || undefined} data-dead={dead || undefined}
                aria-current={active ? "step" : undefined} onClick={() => {
                  if (disabled) return;
                  if (!active) onJump?.(row.id);
                  find(row.id);
                }}>
                <b data-grip={onJump ? "" : undefined} title={onJump ? "Drag to reorder" : undefined}>{index + 1}</b>
                {onJump && <BattlePortrait monster={monster} card={card} />}
                <span>{row.name}</span>
                <small aria-label={`Initiative ${row.initiative}`}>{row.initiative}</small>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
