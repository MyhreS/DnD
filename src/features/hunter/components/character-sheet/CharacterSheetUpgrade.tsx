import { useState } from "react";
import { portraitLook } from "../../lib/papersheet";
import { CreationName } from "./CreationArtwork";
import { AppAbilitiesSection } from "../appsheet/AppAbilitiesSection";
import type { AppSheetModel } from "../appsheet/appSheetShared";
import { useAppEditStage } from "../appsheet/appEditStageContext";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { CharacterSheetEquipment } from "./CharacterSheetEquipment";
import { CharacterSheetPageLayout } from "./CharacterSheetPageLayout";
import { CharacterSheetUpgradeChoices, type UpgradeChoiceKind } from "./CharacterSheetUpgradeChoices";
import { CharacterSheetUpgradeFeatPage } from "./CharacterSheetUpgradeFeatPage";
import type { UpgradeSummary } from "./CharacterSheetUpgradeCelebration";
import { CharacterSheetUpgradeTodo, type UpgradeTodo } from "./CharacterSheetUpgradeTodo";
import { earnedLevel, featureTodos, upgradeFeatureComplete, upgradeFeatures, type UpgradeFeature } from "./upgradeModel";
import { UpgradeHeader } from "./UpgradeHeader";
import { AutomaticChanges, Review, type Change, type PendingChoice } from "./UpgradeReview";

type Step = {
  id: string;
  title: string;
  kind: "automatic" | "name" | "abilities" | "choice" | "equipment" | "feature" | "review";
  choice?: UpgradeChoiceKind;
  feature?: UpgradeFeature;
};

export function CharacterSheetUpgrade({ model, onComplete, creating = false }: { model: AppSheetModel; onComplete: (summary: UpgradeSummary) => void; creating?: boolean }) {
  const [requestedStep, setRequestedStep] = useState(0);
  const stage = useAppEditStage();
  const automation = useCharacterAutomation();
  const { card, klass, result, state } = automation;
  const saved = stage.savedCard;
  const target = earnedLevel(card);
  // Choosing a class for a new hunter deliberately stages lastSeenLevel 0.
  // Read the staged value so the class's level-one feature choices join the
  // flow immediately instead of being silently treated as already reviewed.
  const startLevel = creating ? 0 : Math.min(saved.level, card.lastSeenLevel ?? saved.lastSeenLevel ?? saved.level);
  const features = upgradeFeatures(klass, card.subclassId, startLevel, target);
  const needsSetup = !state.setupComplete;
  const needsSubclass = !!result.pending.subclass;
  const backgroundRemaining = needsSetup && automation.background ? Math.max(0, 3 - automation.bonusUsed) : 0;
  const distinctClassSkills = state.classSkills.filter((skill) => !automation.background?.skills.includes(skill));
  const classRemaining = needsSetup && klass ? Math.max(0, klass.skillChoices.count - distinctClassSkills.length) : 0;
  const featRemaining = needsSetup && automation.background?.feat === "Skilled" ? Math.max(0, 3 - (card.featSkills?.length ?? 0)) : 0;
  const expertiseRemaining = Math.max(0, automation.expertiseLimit - (state.expertiseSkills?.length ?? 0));
  const masteryRemaining = Math.max(0, automation.masteryCount - (state.weaponMasteries?.length ?? 0));
  const whisperRemaining = Math.max(0, automation.whisperLimit - (card.preparedWhispers?.length ?? 0));
  const incompleteFeatures = features.filter((feature) => !upgradeFeatureComplete(feature, state));
  const pendingChoices = ([
    creating && !card.name.trim() ? { stepId: "name", label: "Hunter name", detail: "Give this hunter a name.", status: "Enter a name", count: 1 } : null,
    needsSetup && !card.classId ? { stepId: "class", label: "Hunter class", detail: "Choose the class that defines this hunter.", status: "Choose a class", count: 1 } : null,
    needsSetup && !card.backgroundId ? { stepId: "background", label: "Background", detail: "Choose this hunter's background.", status: "Choose a background", count: 1 } : null,
    creating && automation.pointsLeft !== 0 ? { stepId: "abilities", label: "Ability scores", detail: "Spend the full ability-score budget.", status: automation.pointsLeft == null ? "Choose valid scores" : `${automation.pointsLeft} points left`, count: 1 } : null,
    needsSetup && automation.background && !automation.bonusComplete ? { stepId: "background-abilities", label: "Background abilities", detail: "Place +2 and +1 on different abilities, or +1 on all three.", status: backgroundRemaining > 0 ? `${backgroundRemaining} point${backgroundRemaining === 1 ? "" : "s"} needed` : "Choose a valid +2/+1 or +1/+1/+1 split", count: Math.max(1, backgroundRemaining) } : null,
    classRemaining > 0 ? { stepId: "class-skills", label: "Class skills", detail: `Choose ${classRemaining} more trained skill${classRemaining === 1 ? "" : "s"}.`, status: `${classRemaining} skill${classRemaining === 1 ? "" : "s"} needed`, count: classRemaining } : null,
    featRemaining > 0 ? { stepId: "skilled", label: "Skilled feat", detail: `Choose ${featRemaining} more skill or tool proficienc${featRemaining === 1 ? "y" : "ies"}.`, status: `${featRemaining} choice${featRemaining === 1 ? "" : "s"} needed`, count: featRemaining } : null,
    needsSubclass ? { stepId: "subclass", label: `${klass?.name ?? "Hunter"} path`, detail: "Choose the subclass gained at this level.", status: "Choose a subclass", count: 1 } : null,
    expertiseRemaining > 0 ? { stepId: "expertise", label: "Expertise", detail: `Choose ${expertiseRemaining} more skill${expertiseRemaining === 1 ? "" : "s"} for Expertise.`, status: `${expertiseRemaining} choice${expertiseRemaining === 1 ? "" : "s"} needed`, count: expertiseRemaining } : null,
    masteryRemaining > 0 ? { stepId: "mastery", label: "Weapon mastery", detail: `Choose ${masteryRemaining} more weapon${masteryRemaining === 1 ? "" : "s"} to master.`, status: `${masteryRemaining} weapon${masteryRemaining === 1 ? "" : "s"} needed`, count: masteryRemaining } : null,
    whisperRemaining > 0 ? { stepId: "whispers", label: "Prepared Whispers", detail: `Prepare ${whisperRemaining} more Whisper${whisperRemaining === 1 ? "" : "s"}.`, status: `${whisperRemaining} Whisper${whisperRemaining === 1 ? "" : "s"} needed`, count: whisperRemaining } : null,
    ...incompleteFeatures.map((feature) => ({ stepId: feature.key, label: feature.name, detail: `Complete this level ${feature.level} choice.`, status: "Choice needed", count: 1 })),
  ] satisfies Array<PendingChoice | null>).filter((choice): choice is PendingChoice => choice !== null);
  const remaining = pendingChoices.reduce((total, choice) => total + choice.count, 0);
  const levelChange = target > saved.level;
  const unacknowledged = target > (saved.lastSeenLevel ?? 0);
  const canSave = !model.readOnly && (levelChange || unacknowledged || stage.hasChanges) && remaining === 0;
  const changes = ([
    ["Level", saved.level, target, "Insight unlock"],
    ["Maximum HP", stage.currentResult.fields.hpMax, stage.previewResult.fields.hpMax, "Fixed class value + Constitution + feats"],
    ["Maximum sanity", stage.currentResult.fields.sanityMax, stage.previewResult.fields.sanityMax, "Class progression"],
    ["Hit dice", stage.currentResult.fields.hdMax, stage.previewResult.fields.hdMax, "One die per level"],
    ["Proficiency", stage.currentResult.fields.profBonus, stage.previewResult.fields.profBonus, "Class table"],
  ] as Change[]).filter(([, before, after]) => before !== after);
  const selectedSubclass = klass?.subclasses.find((entry) => entry.id === card.subclassId);
  const subclassChanged = !!selectedSubclass && saved.subclassId !== selectedSubclass.id;
  const gainedSubclassFeatures = subclassChanged ? selectedSubclass.features.filter((feature) => feature.level <= target) : [];
  const gainedSubclassKeys = new Set(gainedSubclassFeatures.map((feature) => `${feature.level}:${feature.name}`));
  const creationValues: Array<[string, unknown]> = creating ? [
    ["Hunter", card.name || "Unnamed"],
    ["Appearance", portraitLook(card)?.name ?? "Class default"],
    ["Class", klass?.title ?? "Not chosen"],
    ["Background", automation.background?.name ?? "Not chosen"],
    ["Trained skills", card.skillProficiencies.join(", ") || "None"],
    ["Scores", Object.entries(card.abilities).map(([key, score]) => key.toUpperCase() + " " + score).join(" · ")],
    ["Armor", String(result.fields.mainArmor || "Unarmored")],
    ["Armor Class", result.fields.ac ?? "—"],
    ["Carrying", `${String(result.fields.weight ?? "0 lb")} · ${String(result.fields.weightCondition ?? "Unburdened")}`],
  ] : [];
  // Automatic changes may appear after class selection, but inserting a page
  // before the active class step would move the player backwards. The actual
  // choice pages are derived live so newly unlocked decisions can never remain
  // counted without a page of their own.
  const [showAutomatic] = useState(() => changes.length > 0);
  const liveChoicePages = {
    // An optional subclass is never *pending*, so without this the opt-in page
    // is never generated at all. core-rulebook.txt [pages 70–71] offers the
    // Hunter Zealot Prestige Class from level 3; choosing to keep the base path
    // leaves the subclass unset.
    subclass: needsSubclass || subclassChanged || (!!klass?.subclassOptional && target >= 3 && !card.subclassId),
    expertise: expertiseRemaining > 0 || features.some((feature) => /^expertise$/i.test(feature.name)),
    mastery: masteryRemaining > 0
      || features.some((feature) => /weapon mastery/i.test(feature.name))
      || automation.masteryCount > (saved.sheetAutomation?.weaponMasteries?.length ?? 0),
    whispers: whisperRemaining > 0 || automation.whisperLimit > (saved.preparedWhispers?.length ?? 0),
  };
  // A choice page that was in the flow when it opened stays there after it is
  // completed, so the player sees "Done" instead of being jumped onwards.
  const [openedWithPages] = useState(() => liveChoicePages);
  const choicePages = {
    subclass: liveChoicePages.subclass || openedWithPages.subclass,
    expertise: liveChoicePages.expertise || openedWithPages.expertise,
    mastery: liveChoicePages.mastery || openedWithPages.mastery,
    whispers: liveChoicePages.whispers || openedWithPages.whispers,
  };

  const steps: Step[] = [];
  if (showAutomatic) steps.push({ id: "automatic", title: "Automatic changes", kind: "automatic" });
  if (creating) steps.push({ id: "name", title: "Name your hunter", kind: "name" });
  if (needsSetup) steps.push({ id: "class", title: "Choose class", kind: "choice", choice: "class" });
  if (needsSetup) steps.push({ id: "background", title: "Choose background", kind: "choice", choice: "background" });
  if (creating) steps.push({ id: "abilities", title: "Set ability scores", kind: "abilities" });
  if (needsSetup && automation.background) steps.push({ id: "background-abilities", title: "Background abilities", kind: "choice", choice: "background-abilities" });
  if (needsSetup && klass) steps.push({ id: "class-skills", title: "Class skills", kind: "choice", choice: "class-skills" });
  if (needsSetup && automation.background?.feat === "Skilled") steps.push({ id: "skilled", title: "Skilled feat", kind: "choice", choice: "skilled" });
  if (choicePages.subclass && klass?.subclasses.length) steps.push({ id: "subclass", title: "Choose subclass", kind: "choice", choice: "subclass" });
  if (choicePages.expertise) steps.push({ id: "expertise", title: "Choose Expertise", kind: "choice", choice: "expertise" });
  if (choicePages.mastery) steps.push({ id: "mastery", title: "Weapon mastery", kind: "choice", choice: "mastery" });
  if (choicePages.whispers) steps.push({ id: "whispers", title: "Prepare Whispers", kind: "choice", choice: "whispers" });
  // A path's features are described on the path page, but one that asks for a
  // pick (Hunter's Prey, Student of War, One Form) still needs its own step.
  for (const feature of features.filter((entry) => !/subclass|^expertise$|weapon mastery/i.test(entry.name) && (entry.choice || !(choicePages.subclass && gainedSubclassKeys.has(`${entry.level}:${entry.name}`))))) steps.push({ id: feature.key, title: target - startLevel > 1 ? `Level ${feature.level} · ${feature.name}` : feature.name, kind: "feature", feature });
  if (creating) steps.push({ id: "equipment", title: "Armor & carrying", kind: "equipment" });
  steps.push({ id: "review", title: creating ? "Review your hunter" : "Review & save", kind: "review" });
  const stepIndex = Math.min(requestedStep, steps.length - 1);
  const step = steps[stepIndex];
  const stepPending = pendingChoices.find((choice) => choice.stepId === step.id);
  const todos: UpgradeTodo[] = step.kind === "feature" && step.feature
    ? featureTodos(step.feature, state, card, klass)
    : [];

  function saveUpgrade() {
    if (!canSave) return;
    const setupComplete = !!card.name.trim()
      && !!card.classId
      && !!card.backgroundId
      && automation.pointsLeft === 0
      && automation.bonusComplete
      && remaining === 0;
    stage.apply({ lastSeenLevel: target, sheetAutomation: setupComplete ? { ...state, setupComplete: true } : state });
    onComplete({
      level: target,
      fromLevel: saved.level,
      changes: changes.filter(([label]) => label !== "Level").map(([label, before, after]) => [label, String(before ?? "—"), String(after ?? "—")]),
      features: features.filter((feature) => !/subclass/i.test(feature.name)).map((feature) => feature.name),
    });
  }

  function goToStep(next: number) {
    setRequestedStep(next);
  }

  function goToRequiredChoice(stepId: string) {
    const next = steps.findIndex((entry) => entry.id === stepId);
    if (next >= 0) goToStep(next);
  }

  const reviewing = step.kind === "review";
  const status = reviewing
    ? remaining > 0 ? remaining + (remaining === 1 ? " choice left" : " choices left") : creating ? "Ready to create" : "Ready to save"
    : stepPending?.status ?? (step.kind === "equipment" ? "Armor is optional" : "Step complete");
  return <CharacterSheetPageLayout
    key={step.id}
    className={`character-sheet-upgrade-flow${creating ? " creating-" + step.kind : ""}`}
    contentClassName="character-sheet-upgrade-step"
    header={<UpgradeHeader creating={creating} target={target} level={saved.level} steps={steps} index={stepIndex} goTo={goToStep} />}
    footer={<footer className="character-sheet-upgrade-actions">
      <button type="button" className="back" disabled={stepIndex === 0} onClick={() => goToStep(stepIndex - 1)}>Previous</button>
      <span role="status">{status}</span>
      {reviewing
        ? <button type="button" disabled={!canSave} data-haptic="success" onClick={saveUpgrade}>
          {creating ? "Create hunter" : "Save upgrade"}
        </button>
        : <button type="button" disabled={!!stepPending} onClick={() => goToStep(stepIndex + 1)}>Next</button>}
    </footer>}
  >
      {step.kind === "feature" && <CharacterSheetUpgradeTodo items={todos} />}
      {step.kind === "automatic" && <AutomaticChanges changes={changes} />}
      {step.kind === "name" && <CreationName model={model} next={() => { if (!stepPending) goToStep(stepIndex + 1); }} />}
      {step.kind === "abilities" && <AppAbilitiesSection model={model} view="abilities" creation />}
      {step.kind === "choice" && step.choice && <CharacterSheetUpgradeChoices kind={step.choice} target={target} />}
      {step.kind === "equipment" && <CreationEquipment model={model} />}
      {step.kind === "feature" && step.feature && <CharacterSheetUpgradeFeatPage feature={step.feature} state={state} />}
      {step.kind === "review" && <Review changes={changes} creationValues={creationValues} features={features.filter((feature) => !/subclass/i.test(feature.name) && !gainedSubclassKeys.has(`${feature.level}:${feature.name}`))} state={state} remaining={remaining} pendingChoices={pendingChoices} onResolve={goToRequiredChoice} subclass={subclassChanged ? selectedSubclass : undefined} subclassFeatures={gainedSubclassFeatures} />}
  </CharacterSheetPageLayout>;
}

function CreationEquipment({ model }: { model: AppSheetModel }) {
  return <div className="character-sheet-creation-equipment"><p>Equip armor or stay unarmored. Your Background Garments are always the first layer. Check how your gear affects Armor Class and carrying weight below.</p><CharacterSheetEquipment model={model} /></div>;
}
