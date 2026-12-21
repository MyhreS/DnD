import { SessionLootFeed } from "@/features/game/components/GameSessionPanels";
import { ShopRequestList } from "@/features/game/components/ShopRequestList";
import { useShopRequests } from "@/features/game/hooks/useShopRequests";
import type { Game } from "@/types";
import { useShelf } from "../../reference/model";
import { useTableShop } from "../hooks/useTableShop";
import type { SessionScreenController } from "../lib/session";
import { shopWares } from "../lib/shopWares";
import { ShopPicker } from "./Shop";

/** Controls → Shop: the session's one shop, its purchase requests and loot. */
export function ShopTab({ game, session, showing, preview, onShow }: {
  game: Game | undefined; session: SessionScreenController; showing: boolean; preview: boolean;
  /** Called before the shop goes on the session screen. */
  onShow: () => void;
}) {
  const { data, loading, error, retry } = useShelf();
  const wares = shopWares(data.items);
  const shop = useTableShop(game, session, showing, wares);
  const requests = useShopRequests(game?.id ?? "", !!game && !preview);
  if (!game) return <section className="shop-picker"><small>Start a session to open the shop. Players see it in their Shop and can ask to buy.</small></section>;
  return <>
    <ShopPicker game={game} wares={wares} loading={loading} failed={error} retry={retry}
      shop={{ ...shop, open: next => { onShow(); return shop.open(next); } }} />
    <ShopRequestList game={game} requests={requests} />
    {game.campaignId === null && !preview && <SessionLootFeed game={game} isDm />}
  </>;
}
