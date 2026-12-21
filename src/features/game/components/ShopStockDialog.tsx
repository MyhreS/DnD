import { ShopPricing } from "./ShopPricing";
import { SessionDialog } from "./SessionDialog";
import { useMemo, useState } from "react";
import type { Item, ShopLine, ShopState } from "@/types";
import { itemPriceLabel } from "@/data/items";
import {
  MAX_SHOP_LINES,
  parsePriceInput,
  patchLine,
  removeLine,
  searchCatalog,
  stockCatalogItem,
  stockCustomItem,
} from "@/features/play/lib/shop";
import { ShopStockRow } from "./ShopStockRow";

/** The DM's stock list: pick catalog items (prices prefilled from the price
 * list), override any price, and add custom wares the catalogue doesn't sell. */
export function ShopStockDialog({
  shop,
  busy,
  onSave,
  onOpenShop,
  onClose,
}: {
  shop: ShopState;
  busy: boolean;
  onSave: (next: ShopState) => Promise<boolean>;
  onOpenShop: (next: ShopState) => Promise<boolean>;
  onClose: () => void;
}) {
  const [name, setName] = useState(shop.name ?? "");
  const [lines, setLines] = useState<ShopLine[]>(shop.lines);
  const [query, setQuery] = useState("");
  const [feedback, setFeedback] = useState("");
  const [failed, setFailed] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customPrice, setCustomPrice] = useState("");

  const stockedIds = useMemo(
    () => new Set(lines.flatMap((line) => (line.itemId ? [line.itemId] : []))),
    [lines],
  );
  const results = useMemo(() => searchCatalog(query, stockedIds), [query, stockedIds]);
  const full = lines.length >= MAX_SHOP_LINES;

  function draft(): ShopState {
    const clean = name.trim();
    return { open: shop.open, ...(clean ? { name: clean } : {}), lines };
  }

  async function publish() {
    setFailed(false);
    const ok = await (shop.open ? onSave : onOpenShop)(draft());
    if (ok) onClose();
    else setFailed(true);
  }

  function stock(item: Item) {
    setFeedback(`Added ${item.name}`);
    setQuery("");
    setLines((current) => stockCatalogItem(current, item));
  }

  function addCustom() {
    if (!customName.trim()) return;
    setLines((current) => stockCustomItem(current, customName, parsePriceInput(customPrice)));
    setFeedback(`Added ${customName.trim()}`);
    setCustomName("");
    setCustomPrice("");
  }

  return (
    <SessionDialog titleId="shop-stock-title" onClose={onClose} busy={busy}>
      <section className="game-dialog game-shop-dialog">
        <header>
          <div><p className="eyebrow">Shop</p><h2 id="shop-stock-title">{shop.open ? "Edit the shop" : "Stock the shop"}</h2></div>
          <button className="game-dialog-close" type="button" onClick={onClose} disabled={busy} aria-label="Close">×</button>
        </header>

        <div className="shop-stock-body desktop-list">
          <label className="game-field">
            <span>Shop name</span>
            <input className="input" value={name} maxLength={60} placeholder="The Grey Market" onChange={(event) => setName(event.target.value)} />
          </label>

          <p className="eyebrow">Stock · {lines.length}/{MAX_SHOP_LINES}</p>
          {lines.length > 0 && <ShopPricing
            prices={Object.fromEntries(lines.map(line => [line.id, line.priceGp]))}
            change={prices => setLines(current => current.map(line => ({ ...line, priceGp: prices[line.id] })))} />}
          {lines.length === 0 ? (
            <p className="game-dialog-note">Nothing stocked yet. Pick items from the catalogue below, or add your own.</p>
          ) : (
            <div className="shop-stock-list">
              {lines.map((line) => (
                <ShopStockRow
                  key={line.id}
                  line={line}
                  onPrice={(value) => setLines((current) => patchLine(current, line.id, { priceGp: parsePriceInput(value) }))}
                  onNote={(value) => setLines((current) => patchLine(current, line.id, { note: value }))}
                  onRemove={() => {
                    setFeedback(`Removed ${line.name}`);
                    setLines((current) => removeLine(current, line.id));
                  }}
                />
              ))}
            </div>
          )}

          <p className="eyebrow shop-section-gap">Add a custom item</p>
          <div className="shop-custom-row">
            <input className="input" value={customName} maxLength={60} placeholder="Name" aria-label="Custom item name" onChange={(event) => setCustomName(event.target.value)} />
            <input className="input" value={customPrice} inputMode="decimal" placeholder="GP" aria-label="Custom item price" onChange={(event) => setCustomPrice(event.target.value)} />
            <button className="btn btn-ghost" type="button" disabled={full || !customName.trim()} onClick={addCustom}>Add</button>
          </div>

          <p className="eyebrow shop-section-gap">Catalogue</p>
          <input className="input" type="search" value={query} placeholder="Search items…" aria-label="Search the item catalogue" onChange={(event) => setQuery(event.target.value)} />
          <div className="game-battle-picker shop-catalog">
            {results.length === 0 ? (
              <p className="game-dialog-note">No catalogue item matches that.</p>
            ) : results.map((item) => (
              <button key={item.id} className="shop-catalog-row" type="button" disabled={full} onClick={() => stock(item)}>
                <span><strong>{item.name}</strong><small>{item.category} · {item.carry} · {itemPriceLabel(item.priceGp) || "no listed price"}</small></span>
                <span className="shop-catalog-add" aria-hidden="true">＋</span>
              </button>
            ))}
          </div>
        </div>

        {failed && <p role="alert">Couldn’t update the shop. Your stock is still here. Check the connection and try again.</p>}
        <footer>
          {!failed && <span role="status" title={feedback}>{feedback}</span>}
          <button className="btn btn-ghost" type="button" disabled={busy} onClick={onClose}>Cancel</button>
          <button data-haptic="success" className="btn btn-primary" type="button" disabled={busy || (!shop.open && !lines.length)}
            onClick={() => void publish()}>
            {busy ? "Saving…" : shop.open ? (lines.length ? "Save shop" : "Close shop") : "Open shop"}
          </button>
        </footer>
      </section>
    </SessionDialog>
  );
}
