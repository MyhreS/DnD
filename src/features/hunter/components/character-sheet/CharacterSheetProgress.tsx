import { proficiencyBonus } from "@/lib/character";
import { insightProgress } from "@/lib/insight";
import { insightAwardPatch } from "../../lib/insightAward";
import type { AppSheetModel } from "../appsheet/appSheetShared";
import { sheetText } from "../appsheet/appSheetValues";
import { hasStagedUpgrade, useAppEditStage } from "../appsheet/appEditStageContext";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { LevelSeal } from "../appsheet/HunterInsignia";
import { CharacterSheetLevelHistory } from "./CharacterSheetLevelHistory";
import { useCharacterSheetPageNavigation } from "./characterSheetPageNavigation";
import { CharacterSheetResourceControl } from "./CharacterSheetResourceControl";
import { characterSheetNumber } from "./characterSheetValues";
import { ExplainValue } from "./CharacterSheetExplain";
import { breakdownFor } from "../../lib/calculationBreakdowns";

export function CharacterSheetProgress({ model, upgradePending, onUpgrade }: { model: AppSheetModel; upgradePending: boolean; onUpgrade: () => void }) {
  const stage = useAppEditStage();
  const { result } = useCharacterAutomation();
  const navigation = useCharacterSheetPageNavigation();
  const insight = stage.previewCard.insight ?? characterSheetNumber(sheetText(model.data, "insight"));
  const level = stage.savedCard.level;
  const { availableLevel, nextThreshold, progress, remaining } = insightProgress(level, insight);

  // At the same level, the upgrade is only asking for choices this level still
  // needs (e.g. a Warden path at level 3) — say so instead of "Upgrade".
  const missing = Object.values(result.pending).filter((entry) => entry != null).map((entry) => entry.label);
  const choicesOnly = availableLevel === level && missing.length > 0 && !hasStagedUpgrade(stage.patch);
  const launchLabel = hasStagedUpgrade(stage.patch) ? "Resume upgrade" : choicesOnly ? `Choose ${missing.join(" and ")}` : "Upgrade character";
  const launchNote = choicesOnly ? `Finish your choices for level ${level}.`
    : availableLevel > level + 1 ? `Review each level from ${level + 1} to ${availableLevel}, then save once.`
    : "Review your gains and save your choices.";
  const progressTitle = availableLevel > level + 1 ? `${availableLevel - level} levels ready · ${level} → ${availableLevel}`
    : availableLevel > level ? `Level ${availableLevel} is ready`
    : nextThreshold == null ? "Maximum level reached" : `${remaining} Insight to level ${availableLevel + 1}`;
  const progressNote = nextThreshold == null ? `${insight} total Insight`
    : availableLevel > level ? `${insight} / ${nextThreshold} Insight · ${remaining} to level ${availableLevel + 1}`
    : `${insight} / ${nextThreshold} total Insight`;

  function setInsight(nextInsight: number) {
    const patch = insightAwardPatch(stage.previewCard, nextInsight - insight);
    model.setFields({ insight: String(nextInsight) }, patch);
  }

  function openUpgrade() {
    stage.stageLevel(availableLevel);
    onUpgrade();
  }

  return <div className="character-sheet-progress-page">
    <section className="character-sheet-level-summary" aria-label="Level and Insight progress">
      <div>
        <ExplainValue breakdown={breakdownFor(stage.savedCard, "level")}>
          <LevelSeal level={level} fraction={availableLevel > level ? 1 : progress / 100} />
        </ExplainValue>
      </div>
      <div className="character-sheet-proficiency">
        <small>Proficiency bonus</small>
        {/* The saved level's bonus: a staged upgrade must not show here before it is saved. */}
        <strong><ExplainValue breakdown={breakdownFor(stage.savedCard, "profBonus")}>{`+${proficiencyBonus(level)}`}</ExplainValue></strong>
        <span>{level >= 17 ? "Highest bonus reached" : `Rises at level ${Math.floor((level - 1) / 4) * 4 + 5}`}</span>
      </div>
      <div className="character-sheet-insight-progress">
        <span><b>{progressTitle}</b><small>{progressNote}</small></span>
        <i role="progressbar" aria-label="Insight progress to next level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
          <span style={{ width: `${progress}%` }} />
        </i>
      </div>
    </section>
    <CharacterSheetResourceControl label="Insight" value={insight} note="Insight accumulates as you play. Levelling up keeps your total." disabled={model.readOnly} onChange={setInsight} />
    {!model.readOnly && <button data-haptic="light" type="button" className={`character-sheet-upgrade-launch ${upgradePending ? "pending" : ""}`}
      disabled={!upgradePending} onClick={openUpgrade}>
      <b>{upgradePending ? launchLabel : "No upgrade pending"}</b>
      <small>{upgradePending ? launchNote : nextThreshold == null ? "You have reached the maximum level." : "Earn more Insight to unlock the next level."}</small>
    </button>}
    <button type="button" className="character-sheet-history-launch" onClick={() => navigation.pushPage({ id: "level-history", title: "Level history", content: <CharacterSheetLevelHistory /> })}>
      <span><b>See level history</b><small>Review your hit points, proficiency, choices and features at each level.</small></span>
      <i aria-hidden="true">→</i>
    </button>
  </div>;
}
