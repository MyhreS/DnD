import { useHapticOnComplete } from "../../hooks/useHapticOnComplete";

export type UpgradeTodo = { label: string; done: boolean };

/** Show only outstanding tasks. The footer already confirms completion. */
export function CharacterSheetUpgradeTodo({ items }: { items: UpgradeTodo[] }) {
  const pending = items.filter(item => !item.done);
  useHapticOnComplete(items.length > 0 && !pending.length);
  if (!pending.length) return null;
  return <div className="character-sheet-upgrade-todo" aria-label="Required choices" role="status">
    {pending.map(item => <p key={item.label}>{item.label}</p>)}
  </div>;
}
