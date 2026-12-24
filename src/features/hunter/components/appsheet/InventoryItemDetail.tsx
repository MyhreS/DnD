import { HunterGearCard } from "./HunterGearCard";
import { armorFor } from "@/lib/customItems";
import { WEAPON_FACTS } from "@/data/weapons";
import { BLOODVIAL_PURITY_BY_ID } from "@/data/bloodvial";
import { STORAGE_BY_ITEM_ID } from "@/data/storage";
import { resolveInventory } from "@/lib/inventory";
import { SLOT_LOCATION_LABEL } from "@/lib/slots";
import { inventoryLines } from "./inventoryLines";
import { InventoryPlacement } from "./InventoryPlacement";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { weaponFactsFor } from "../../lib/trainedWeapons";
import { ItemEngraving } from "./ItemEngraving";
import { weaponTag } from "../../lib/weaponTrainingList";
import "../character-sheet/attacks.css";
import { InventoryItemWeapon } from "./InventoryItemWeapon";
import { ItemStat } from "./InventoryItemParts";
import { AskToSellButton } from "@/features/game/components/AskToSellButton";
import "./item-placement.css";

const CARRY_NOTE: Record<string, string> = {
  Insignificant: "Takes no carrying slot",
  Significant: "Takes one carrying slot",
  Oversized: "Needs both hands",
};

export function InventoryItemDetail({ id }: { id: string }) {
  const { card, readOnly } = useCharacterAutomation();
  const line = inventoryLines(card).lines.find(entry => entry.id === id);
  if (!line) return <p>This item is no longer in this part of your pack.</p>;
  const { item, qty, purity, where } = line;
  const facts = weaponFactsFor(card, item.id);
  const custom = (card.customItems ?? []).find((entry) => entry.id === item.id);
  const weapon = facts && facts.category !== "Unarmed" ? weaponTag(card, item.id) : null;
  const armor = armorFor(card, item.id);
  const storage = STORAGE_BY_ITEM_ID[item.id];
  const blood = purity ? BLOODVIAL_PURITY_BY_ID[purity] : undefined;
  const kind = facts && facts.category !== "Unarmed" ? `${facts.category} ${facts.attack} Weapon` : armor ? armor.category : item.category;
  const firedBy = item.category === "Ammunition"
    ? resolveInventory(card).filter(({ item: weapon }) => /Bullet/.test(WEAPON_FACTS[weapon.id]?.properties ?? "")).map(({ item: weapon }) => weapon.name)
    : [];

  return <article className={`item-detail is-${item.category.toLowerCase()}`}>
    <header className="item-detail-hero">
      <span className="item-detail-art"><ItemEngraving name={item.name} category={item.category} purity={purity} /></span>
      <div>
        <small>{kind}{item.unique ? " · Unique" : ""}</small>
        <h3>{item.name}{blood ? <em>{blood.name}</em> : null}</h3>
        <span className="item-detail-where">
          {!line.worn && <strong>{qty} carried</strong>}
          {(readOnly || line.worn || storage) && where.map((entry) => <strong key={entry} className="is-equipped">{entry}</strong>)}
        </span>
        {weapon && <span className="item-detail-badges" data-testid="item-weapon-badges">
          <span className="weapon-mark" data-proficient={weapon.proficient || undefined}>{weapon.proficient ? "Proficient ✓" : "Not proficient"}</span>
          <span className="weapon-mark" data-mastery data-proficient={weapon.mastery.mastered || undefined}>{weapon.mastery.label}</span>
        </span>}
      </div>
    </header>
    <HunterGearCard key={JSON.stringify([card.ownerUid,card.id,item.id,purity])} owner={card.ownerUid} character={card.id}
      slot={encodeURIComponent(JSON.stringify([card.id,item.id,purity??""]))}/>
    <InventoryPlacement item={item} qty={qty} />
    {!readOnly && <AskToSellButton characterId={card.id} itemId={item.id} purity={purity} />}

    <div className="item-reading">
      {facts && facts.damage !== "—" && <InventoryItemWeapon name={item.name} facts={facts} custom={custom ? { attackBonus: custom.attackBonus, damage: custom.damage } : undefined} />}

      {!facts && (custom?.attackBonus || custom?.damage) && <div className="item-detail-stats">
        {custom.attackBonus && <ItemStat label="Attack" caption="to hit, recorded when found">{custom.attackBonus}</ItemStat>}
        {custom.damage && <ItemStat label="Damage" caption="Recorded when found">{custom.damage}</ItemStat>}
      </div>}

      {armor && <>
        <div className="item-detail-stats">
          <ItemStat label="Armor Class" caption={armor.category === "Main Armor" ? "Base AC while worn" : "Added to your AC"}>{armor.ac}</ItemStat>
          {armor.subcategory && <ItemStat label="Worn on" caption="One per spot">{armor.subcategory}</ItemStat>}
        </div>
        {armor.special && <section className="item-detail-feature is-active"><header><small>While worn</small></header><p>{armor.special}</p></section>}
        {armor.impression && <p className="item-detail-quote">Others read you as {armor.impression}.</p>}
      </>}

      {blood && <>
        <div className="item-detail-stats">
          {blood.healing && <ItemStat label="Heals" caption="Hit Points">{blood.healing}</ItemStat>}
          {blood.madnessRemoved != null && <ItemStat label="Calms" caption="Madness removed">−{blood.madnessRemoved}</ItemStat>}
          <ItemStat label="Grit check" caption="When you drink">DC {blood.gritDc}</ItemStat>
        </div>
        {blood.choices.length > 0 && <section className="item-detail-section"><h4>Choose one</h4><ul className="item-detail-bonuses">{blood.choices.map((choice) => <li key={choice}><span><small>{choice}</small></span></li>)}</ul></section>}
        <p className="item-detail-callout is-warning"><b>If the Grit check fails</b>You gain {blood.transformationLevelsOnFailure} Transformation {blood.transformationLevelsOnFailure === 1 ? "Level" : "Levels"}. No Madness.</p>
        <p className="item-detail-quote">{blood.note}</p>
      </>}

      {storage && <div className="item-detail-stats">
        <ItemStat label="Gives" caption={storage.gives.only ? `${storage.gives.only.join(" or ")} only` : "Significant item slots"}>{storage.gives.count} × {SLOT_LOCATION_LABEL[storage.gives.location]}</ItemStat>
        <ItemStat label="Worn on" caption={storage.requires ? `Uses a ${storage.requires.kind} slot` : "Takes no slot"}>{storage.requires ? SLOT_LOCATION_LABEL[storage.requires.location] : "Ankle"}</ItemStat>
      </div>}

      {firedBy.length > 0 && <p className="item-detail-callout is-good"><b>Fired by</b>{firedBy.join(", ")}</p>}

      {(custom?.weaponNotes || (item.note && !blood && !armor && !storage)) && <p className="item-detail-quote">{custom?.weaponNotes || item.note}</p>}

      <div className="item-detail-facts">
        <ItemStat label="Weight" caption={item.weightLb === 0 ? "Too light to count" : qty > 1 ? `${Math.round(item.weightLb * qty * 10) / 10} lb for ${qty}` : "Each"}>{item.weightLb === 0 ? "None" : `${item.weightLb} lb`}</ItemStat>
        <ItemStat label="Carry" caption={armor ? "Uses an armor slot when worn" : storage ? "Can be worn as storage" : CARRY_NOTE[item.carry]}>{item.carry}</ItemStat>
        {item.priceGp != null && <ItemStat label="Value" caption="From the item cost list">{item.priceGp === "varies" ? "Varies" : `${item.priceGp} gp`}</ItemStat>}
      </div>
    </div>
  </article>;
}
