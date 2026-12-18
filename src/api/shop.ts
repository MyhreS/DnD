import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase";
import type { ShopState } from "@/types";

const save = httpsCallable<{ gameId: string; shop: ShopState }, { ok: boolean }>(functions, "setSessionShop");

/** The callable validates the active DM and writes only the shop field. */
export async function setGameShop(gameId: string, shop: ShopState): Promise<void> {
  await save({ gameId, shop });
}
