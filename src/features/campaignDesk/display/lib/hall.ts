import { baseFigure } from "@/world/hunterArt";
import type { Game, HunterCard } from "@/types";
import { portraitLook } from "@/features/hunter/lib/papersheet";
import type { CampaignRoster } from "../../hooks/useCampaignRoster";

/** Only built-in appearance keys cross into the session screen. An empty session is
 * intentional. Don't fill its places with players from an earlier night. */
export function lobbyLooks(session: Game | undefined, members: CampaignRoster["members"], cards: HunterCard[]) {
  const seats = session ? session.participantRoster.filter(p => p.role === "player") : members ?? [];
  return [...seats].sort((a, b) => a.joinedAt - b.joinedAt).flatMap(seat => {
    const card = cards.find(c => c.id === seat.characterId && c.ownerUid === seat.uid);
    const look = card && portraitLook(card);
    return look ? [look.id] : [];
  });
}

export type Place = { x: number; feet: number; height: number };

// Left and right extents of the front silhouettes, as hundredths of their
// standing height. Leave room for asymmetric arms without treating all the
// transparent padding in each square portrait as part of the costume.
const silhouettes: Record<string, [number, number]> = {
  warden: [29, 29], bellknight: [20, 20], wayfinder: [20, 19], scout: [20, 20],
  brute: [25, 26], ironwright: [23, 23], deepcaller: [27, 23], tidereader: [20, 20],
  stormbinder: [23, 21], cinder: [25, 24], moonveil: [23, 24], mothwitch: [20, 18],
  frostthorn: [19, 18], bonecaller: [22, 22], stalker: [20, 20], rook: [18, 17],
  crimson: [22, 22], gravehand: [19, 28], palesaint: [27, 29], greyfang: [19, 19],
  redtusk: [22, 22], bloodbound: [23, 23],
};

/** Every seat shares one boot line, scale and depth, even in portrait.
 * Use spare space between small groups and close ranks on a busy session screen. */
export function arrangeHunters(looks: string[], aspect: number): Place[] {
  if (!looks.length || aspect <= 0) return [];
  const sizes = looks.map(id => silhouettes[baseFigure(id)] ?? [33, 33]);
  const span = sizes.reduce((sum, [left, right]) => sum + left + right, 0);
  const gaps = sizes.length - 1;
  const available = 0.945 * aspect;
  const height = Math.min(0.73, 100 * available / (span + 6 * gaps));
  const unit = height / (100 * aspect);
  const gap = gaps ? Math.min(15, (available * 100 / height - span) / gaps) : 0;
  const feet = 0.75 + 0.2 * height;
  let edge = (1 - (span + gaps * gap) * unit) / 2;
  return sizes.map(([left, right]) => {
    const x = edge + left * unit;
    edge += (left + right + gap) * unit;
    return { x, feet, height };
  });
}
