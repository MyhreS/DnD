import { WeaponMark } from "@/features/hunter/components/appsheet/WeaponMark";
import { weaponTag } from "@/features/hunter/lib/weaponTrainingList";
import { lineItem } from "@/features/play/lib/shop";
import { MAX_LINE_QTY } from "@/features/play/lib/shopTrade";
import type { HunterCard, ShopLine } from "@/types";
import { useShopTradeStore } from "../store/shopTradeStore";
import { PlayerShopRow } from "./PlayerShopRow";

/** The shop's wares, grouped by type once the list is long; "Add" puts one
 * in the basket. */
export function ShopBuyList({ lines, hunter, fresh, coins, disabled }: {
  lines: ShopLine[]; hunter?: HunterCard; fresh: Set<string>; coins: number; disabled: boolean;
}) {
  const basket = useShopTradeStore((state) => state.baskets.buy);
  const setQty = useShopTradeStore((state) => state.setQty);
  const groups = new Map<string, ShopLine[]>();
  for (const line of lines) {
    const kind = lineItem(line)?.category ?? "Curiosities";
    groups.set(kind, [...groups.get(kind) ?? [], line]);
  }
  const grouped = groups.size > 1 && lines.length >= 6;
  return <>{[...groups].map(([kind, wares]) => <div className="player-shop-group" key={kind}>
    {grouped && <h4>{kind}</h4>}
    <ul className="player-shop-list">
      {wares.map((line) => {
        const item = lineItem(line);
        const weapon = hunter && item?.category === "Weapon" ? weaponTag(hunter, item.id) : null;
        const meta = [!grouped && (weapon?.kind ?? item?.category), item?.weightLb ? `${item.weightLb} lb` : null, line.note].filter(Boolean).join(" · ");
        const qty = basket[line.id] ?? 0;
        return <PlayerShopRow key={line.id} name={line.name} price={`${line.priceGp} GP`} qty={qty} max={MAX_LINE_QTY}
          badge={fresh.has(line.id) ? <span className="player-shop-badge">New</span> : undefined}
          meta={(meta || weapon) && <>{meta}{weapon && <>{meta && " · "}<WeaponMark proficient={weapon.proficient} mastery={weapon.mastery} /></>}</>}
          short={qty === 0 && coins < line.priceGp} disabled={disabled} onQty={(next) => setQty("buy", line.id, next)} />;
      })}
    </ul>
  </div>)}</>;
}
