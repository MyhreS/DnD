import { withClassAbilityBonuses } from "@/lib/character";
import { carryCondition, totalCarriedWeight } from "@/lib/inventory";
import { breakdownFor } from "../../lib/calculationBreakdowns";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { ExplainValue } from "../character-sheet/CharacterSheetExplain";
import { CatalogCategoryIcon } from "./CatalogIcons";
import { ItemEngraving } from "./ItemEngraving";
import { NumericStepper, type AppSheetModel } from "./appSheetShared";

export function PackStatus() {
  const { card } = useCharacterAutomation();
  const str = withClassAbilityBonuses(card).abilities.str;
  const weight = totalCarriedWeight(card);
  const condition = carryCondition(str, weight);
  const capacity = str * 15;
  const pct = capacity ? (weight / capacity) * 100 : 0;
  return <section className="pack-load" aria-label="Carried load">
    <span className="pack-weight">
      <ItemEngraving name="Backpack" category="Gear" />
      <ExplainValue breakdown={breakdownFor(card, "weight")}>{weight} lb</ExplainValue>
    </span>
    <div className="pack-scale" role="meter" aria-label="Carrying capacity" aria-valuenow={Math.min(capacity, weight)}
      aria-valuemin={0} aria-valuemax={capacity} aria-valuetext={weight + " of " + capacity + " lb"}>
      <span style={{ width: Math.min(100, pct) + "%" }} data-burden={condition.speedDelta < 0} />
      {[2, 5, 10].map(point => <i key={point} style={{ left: point / 15 * 100 + "%" }} />)}
    </div>
    <div className="pack-condition">
      <ExplainValue breakdown={breakdownFor(card, "weightCondition")}>{condition.label}</ExplainValue>
      <span>{capacity} lb limit</span>
    </div>
    <p>{condition.speedDelta ? (condition.speedDelta > 0 ? "+" : "−") + Math.abs(condition.speedDelta) + " ft speed" : "Full movement"}</p>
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
