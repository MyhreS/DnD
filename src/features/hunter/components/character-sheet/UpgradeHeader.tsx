import { useUpgradeStepFocus } from "../../hooks/useOverlayFocus";
import { LevelSeal } from "../appsheet/HunterInsignia";

export function UpgradeHeader({ creating, target, level, steps, index, goTo }: {
  creating: boolean;
  target: number;
  level: number;
  steps: { id: string; title: string }[];
  index: number;
  goTo: (index: number) => void;
}) {
  const fraction = (index + 1) / steps.length;
  const { heading, current } = useUpgradeStepFocus();
  return <>
    {!creating && <aside className="upgrade-index">
      <LevelSeal level={target} fraction={fraction} />
      <ol aria-label="Upgrade steps">
        {steps.map((step, number) =>
          <li key={step.id} ref={number === index ? current : undefined} aria-current={number === index ? "step" : undefined}>
            <button type="button" disabled={number >= index} onClick={() => goTo(number)}>
              <span>{number + 1}</span>{step.title}
            </button>
          </li>)}
      </ol>
    </aside>}
    <header className="character-sheet-upgrade-step-header">
      <span>{creating ? <><span className="appsheet-visually-hidden">Character creation · </span>Step {index + 1}</>
        : <>{target > level && "Level " + level + " → " + target + " · "}Step {index + 1} of {steps.length}</>}</span>
      <i aria-hidden="true"><b style={{ width: fraction * 100 + "%" }} /></i>
      <h3 ref={heading} tabIndex={-1}>{steps[index].title}</h3>
    </header>
  </>;
}
