import { breakdownFor } from "../../lib/calculationBreakdowns";
import { carryLoad, headroomSentence } from "../../lib/carryLoad";
import { LoadScale } from "./CarryLoad";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { ExplainValue } from "../character-sheet/CharacterSheetExplain";
import { CatalogCategoryIcon } from "./CatalogIcons";
import { ItemEngraving } from "./ItemEngraving";
import { NumericStepper, type AppSheetModel } from "./appSheetShared";

export function PackStatus() {
  const { card } = useCharacterAutomation();
  const load = carryLoad(card);
  const { condition } = load;
  return <section className="pack-load" aria-label="Carried load">
    <span className="pack-weight">
      <ItemEngraving name="Backpack" category="Gear" />
      <ExplainValue breakdown={breakdownFor(card, "weight")}>{load.weight} lb</ExplainValue>
    </span>
    <div className="pack-scale-bands"><LoadScale load={load} /></div>
    <div className="pack-condition">
      <ExplainValue breakdown={breakdownFor(card, "weightCondition")}>{condition.label}</ExplainValue>
      <span>{condition.maxLb == null ? `over ${load.capacity} lb` : `up to ${condition.maxLb} lb`}</span>
    </div>
    <p>{condition.speedDelta ? (condition.speedDelta > 0 ? "+" : "−") + Math.abs(condition.speedDelta) + " ft speed" : "Full movement"}. {headroomSentence(load)}</p>
  </section>;
}

export function Purse({ model }: { model: AppSheetModel }) {
  return <div className="inventory-gold-card">
    <span><CatalogCategoryIcon category="Coins" /><b>Gold pieces</b></span>
    <NumericStepper editable="coins" value={model.card.coins ?? 0} label="gold pieces" disabled={model.readOnly}
      onChange={next => {
        const coins = Math.round(next * 100) / 100;
        model.setFields({ coins: String(coins) }, { coins });
      }} />
  </div>;
}
