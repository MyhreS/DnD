import { Fragment, useContext, useState, type RefObject } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { CompactSheet } from "../appsheet/compactSheet";
import { CompactDetail } from "./CompactDetail";
import { HunterBook } from "../appsheet/HunterBook";
import { levelForInsight } from "@/lib/insight";
import { AppAutoReasonsHidden, type AppSheetModel } from "../appsheet/appSheetShared";
import { AppAbilitiesSection } from "../appsheet/AppAbilitiesSection";
import { AppGearSection } from "../appsheet/AppGearSection";
import { hasStagedUpgrade, useAppEditStage } from "../appsheet/appEditStageContext";
import { useCharacterSheetPageSafeArea } from "../../hooks/useCharacterSheetPageSafeArea";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { CharacterSheetActionNeeded } from "./CharacterSheetActionNeeded";
import { useTimedBanner } from "../../hooks/useTimedBanner";
import { CharacterSheetUpgradeCelebration, type UpgradeSummary } from "./CharacterSheetUpgradeCelebration";
import { CharacterSheetClassAbilities } from "./CharacterSheetClassAbilities";
import { CharacterSheetDerivedStat } from "./CharacterSheetDerivedStat";
import { CharacterSheetEquipment } from "./CharacterSheetEquipment";
import { CharacterSheetHealth } from "./CharacterSheetHealth";
import { CharacterSheetHunter } from "./CharacterSheetHunter";
import { CharacterSheetPageStack } from "./CharacterSheetPageStack";
import { CharacterSheetProgress } from "./CharacterSheetProgress";
import { CharacterSheetResources } from "./CharacterSheetResources";
import { CharacterSheetRites } from "./CharacterSheetRites";
import { CharacterSheetNotes } from "./CharacterSheetNotes";
import { CharacterSheetSanity } from "./CharacterSheetSanity";
import { CharacterSheetUpgrade } from "./CharacterSheetUpgrade";

export type CharacterSheetPanel = "profile" | "abilities" | "skills" | "classAbilities" | "ac" | "speed" | "passive" | "initiative" | "inventory" | "notes" | "equipment" | "health" | "sanity" | "progress" | "resources" | "rites" | "upgrade";
const PANELS: Record<CharacterSheetPanel, { title: string }> = {
  profile: { title: "Hunter & build" },
  abilities: { title: "Abilities" },
  skills: { title: "Skills" },
  classAbilities: { title: "Class abilities" },
  ac: { title: "Armor Class" },
  speed: { title: "Speed" },
  passive: { title: "Passive Perception" },
  initiative: { title: "Initiative" },
  inventory: { title: "Inventory" },
  notes: { title: "Notes" },
  equipment: { title: "Equipment" },
  health: { title: "Health" },
  sanity: { title: "Madness" },
  progress: { title: "Insight & level" },
  resources: { title: "Resources" },
  rites: { title: "Rites & Whispers" },
  upgrade: { title: "Upgrade character" },
};
export function CharacterSheetHome({ model, directModel, panel, onPanelChange, onBack, backRef, saveMsg }: { model: AppSheetModel; directModel: AppSheetModel; panel: CharacterSheetPanel | null; onPanelChange: (panel: CharacterSheetPanel | null) => void; onBack: () => void; backRef: RefObject<HTMLButtonElement | null>; saveMsg: string }) {
  const stage = useAppEditStage();
  const compact = useContext(CompactSheet);
  const [confirmExit, setConfirmExit] = useState(false);
  const Detail = compact ? CompactDetail : Fragment;
  function exitPanel() {
    if (panel === "upgrade") onPanelChange("progress");
    else if (compact && hasStagedUpgrade(stage.patch)) setConfirmExit(true);
    else onPanelChange(null);
  }
  const { result } = useCharacterAutomation();
  const insight = stage.previewCard.insight ?? (Number(model.data.insight) || 0);
  const earned = Math.max(stage.savedCard.level, levelForInsight(insight));
  const upgradePending = earned > stage.savedCard.level || hasStagedUpgrade(stage.patch) || Object.values(result.pending).some(Boolean);
  const [completedUpgrade, setCompletedUpgrade] = useState(0);
  const [celebration, setCelebration] = useState<UpgradeSummary | null>(null);
  const missingChoices = Object.values(result.pending).filter((entry) => entry != null).map((entry) => entry.label);
  // Levelling up can wait for the table, so the front-page banner steps aside
  // after a minute (or when closed); Level / Insight keep their pending glow
  // and Insight & Level keeps the upgrade button.
  const [actionBannerVisible, dismissActionBanner] = useTimedBanner(60_000);
  const showAction = !model.readOnly && upgradePending && !hasStagedUpgrade(stage.patch) && panel === null && actionBannerVisible;
  const pageDefinition = panel ? PANELS[panel] : null;
  useCharacterSheetPageSafeArea(!!pageDefinition);
  return <>
    {completedUpgrade > 0 && <span key={completedUpgrade} className="character-sheet-upgrade-complete" role="status">Upgrade complete</span>}
    {celebration && <CharacterSheetUpgradeCelebration summary={celebration} onClose={() => setCelebration(null)} />}
    <HunterBook model={model} directModel={directModel} backRef={backRef} onBack={onBack} saveMsg={saveMsg}
      open={onPanelChange} panel={pageDefinition ? panel : null} insight={insight} upgradePending={upgradePending}
      prompt={showAction && <CharacterSheetActionNeeded
        newLevel={earned > stage.savedCard.level ? earned : null}
        currentLevel={stage.savedCard.level}
        missing={missingChoices}
        onAct={() => { stage.stageLevel(earned); onPanelChange("upgrade"); }}
        onDismiss={dismissActionBanner}
      />}
    />
    {panel && pageDefinition && <Detail>
      <CharacterSheetPageStack
        key={panel}
        panel={panel}
        onExit={exitPanel}
        root={{
          id: panel,
          title: pageDefinition.title,
          content: <AppAutoReasonsHidden>
            {panel === "profile" && <CharacterSheetHunter model={model} directModel={directModel} />}
            {panel === "abilities" && <AppAbilitiesSection model={model} view="abilities" />}
            {panel === "skills" && <AppAbilitiesSection model={model} view="skills" />}
            {panel === "classAbilities" && <CharacterSheetClassAbilities />}
            {panel === "ac" && <CharacterSheetDerivedStat model={model} kind="ac" />}
            {panel === "speed" && <CharacterSheetDerivedStat model={model} kind="speed" />}
            {panel === "passive" && <CharacterSheetDerivedStat model={model} kind="passive" />}
            {panel === "initiative" && <CharacterSheetDerivedStat model={model} kind="initiative" />}
            {panel === "inventory" && <AppGearSection model={model} hideGoldSummary manageEquipmentSeparately />}
            {panel === "notes" && <CharacterSheetNotes model={directModel} saveMsg={saveMsg} />}
            {panel === "equipment" && <CharacterSheetEquipment model={model} />}
            {panel === "health" && <CharacterSheetHealth model={model} />}
            {panel === "sanity" && <CharacterSheetSanity model={model} />}
            {panel === "progress" && <CharacterSheetProgress model={model} upgradePending={upgradePending} onUpgrade={() => onPanelChange("upgrade")} />}
            {panel === "resources" && <CharacterSheetResources model={model} />}
            {panel === "rites" && <CharacterSheetRites />}
            {panel === "upgrade" && <CharacterSheetUpgrade model={model} onComplete={(summary) => { setCompletedUpgrade((value) => value + 1); setCelebration(summary); onPanelChange(null); }} />}
          </AppAutoReasonsHidden>,
        }}
      />
      {confirmExit && <ConfirmDialog
        title="Discard changes?"
        description="This upgrade has unfinished choices. Discard them to return to your hunter."
        confirmLabel="Discard changes"
        onCancel={() => setConfirmExit(false)}
        onConfirm={() => {
          stage.cancel();
          setConfirmExit(false);
          onPanelChange(null);
        }}
      />}
    </Detail>}
  </>;
}
