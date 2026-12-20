import type { ShopLine, ShopState } from "@/types";
import { lineItem } from "@/features/play/lib/shop";
import { StatusPanel } from "./StatusPanel";

/** Read-only shop board for the big screen — the DM's open stock, priced, at
 * the same scale as the combat board so the table can read it across a room. */
export function ShopBoard({ shop }: { shop: ShopState }) {
  if (!shop.open || shop.lines.length === 0) return null;
  return (
    <StatusPanel className="status-shop" label="Shop" title="Shop" meta={[shop.name, `${shop.lines.length} for sale`].filter(Boolean).join(" · ")}>
      {shop.lines.map((line) => <ShopRow key={line.id} line={line} />)}
    </StatusPanel>
  );
}

function ShopRow({ line }: { line: ShopLine }) {
  const item = lineItem(line);
  return (
    <article className="status-row status-ware">
      <header className="status-row-head">
        <h3>{line.name}</h3>
        <span className="status-price">{line.priceGp}<small> gp</small></span>
      </header>
      <p className="status-facts">{item ? `${item.category} · ${item.carry} · ${item.weightLb} lb` : "Curiosity"}</p>
      {line.note && <p className="status-note">{line.note}</p>}
    </article>
  );
}
