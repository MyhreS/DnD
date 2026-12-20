import { useHapticOnComplete } from "../../hooks/useHapticOnComplete";

export type UpgradeTodo = { label: string; done: boolean };

/** One fixed line: the next outstanding choice, or a done state. It never
 * disappears or grows, so the choices below it hold still as they are made. */
export function CharacterSheetUpgradeTodo({ items }: { items: UpgradeTodo[] }) {
  const pending = items.filter(item => !item.done);
  const done = items.length > 0 && !pending.length;
  useHapticOnComplete(done);
  if (!items.length) return null;
  const label = pending[0]?.label ?? (items[0].label.startsWith("Feat chosen") ? items[0].label : "Choice made");
  return <div className="character-sheet-upgrade-todo" aria-label="Required choices" role="status" data-done={done || undefined}>
    <p title={label}>{label}{pending.length > 1 && <small> · {pending.length - 1} more</small>}</p>
  </div>;
}
