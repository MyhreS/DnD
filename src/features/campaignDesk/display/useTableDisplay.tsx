import { formatCampaignCode } from "@/features/game/lib/campaignCode";
import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { CampaignMedia, CampaignScope, PublicBattle } from "../types";
import { ShopGrid } from "./components/ShopGrid";
import { ReadyScreen } from "./components/ReadyScreen";
import { Battle } from "./components/BattleScreen";
import { Handout } from "./components/SessionScreenViews";
import { useSessionScreenController } from "./hooks/useDisplaySession";
import { useResumeSessionScreen } from "./hooks/useResumeSessionScreen";
import { autoplay } from "./lib/session";

type SessionScreenScope = CampaignScope & { joinCode?: string; sessionId?: string; encounterId?: number; liveId?: string; title?: string };

export function useSessionScreen(
  scope: SessionScreenScope, battle: PublicBattle | null,
  looks: string[], files: ReadonlyMap<string, CampaignMedia>,
) {
  const hasBattle = !!battle?.rows.length;
  const battleSource = hasBattle ? JSON.stringify([scope.sessionId, scope.encounterId]) : "";
  const { session, view, stale } = useSessionScreenController(scope, battleSource, scope.liveId, scope.title);
  useResumeSessionScreen(session, view, { has: hasBattle, source: battleSource }, files);
  const showBattle = () => hasBattle ? session.show("battle", "", battleSource) : session.missing("Start a battle to show initiative.");
  const showText = (text: string) => session.show("handout", text);
  const film = useSyncExternalStore(session.players.screen.subscribe, session.players.screen.snapshot);

  // A presentation is a projection of the chosen public fields only. Media
  // elements are attached beside this portal and outlive chapter navigation.
  const projection = view.host && !stale && createPortal(
    <>
      {view.scene === "shop" && view.offers && <ReadyScreen looks={[]}><ShopGrid offers={view.offers} /></ReadyScreen>}
      {view.scene === "ready" && <ReadyScreen looks={looks} />}
      {view.scene === "battle" && battle && hasBattle && <Battle battle={battle} />}
      {view.scene === "handout" && <Handout text={view.text} page={view.page} countPages={session.countPages} />}
    </>,
    view.host,
  );
  // A direct popup inherits the DM route as its referrer. The blank frame
  // must already exist when the click occurs to receive browser activation.
  const output = (
    <>
      <iframe hidden title="Display launcher" ref={(frame) => session.launcher(frame)} referrerPolicy="no-referrer"
        srcDoc='<meta name="referrer" content="no-referrer">' />
      <div hidden className="desk-output" ref={host => session.remote(host)} aria-hidden="true" />
      {projection}
      {view.host && view.scene !== "battle" && view.notice === autoplay && createPortal(
        <button type="button" className="table-unlock">{film.sound === false ? "Click to play" : "Click for sound"}</button>,
        view.host.ownerDocument.body,
      )}
      {view.host && view.scene !== "shop" && scope.joinCode && createPortal(
        <aside className="table-code" aria-label="Campaign code">{formatCampaignCode(scope.joinCode)}</aside>,
        view.host.ownerDocument.body,
      )}
    </>
  );

  return {
    blackout: !!view.blackout, open: session.open, isOpen: !!view.host, cue: session.cue,
    showBattle, showText, ready: session.ready,
    scene: view.scene, hasBattle, session,
    output, notice: view.notice, looks, videoSound: film.kind === "video" && !!film.sound,
  };
}
