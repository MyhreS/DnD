import { formatCampaignCode } from "@/features/game/lib/campaignCode";
import { createPortal } from "react-dom";
import type { CampaignScope, PublicBattle, TableMessage } from "../types";
import type { BattleCommands } from "../lib/battleCommands";
import { TableBattleControls } from "./components/TableBattleControls";
import { ReadyScreen } from "./components/ReadyScreen";
import { Battle, Chat, Handout } from "./components/TableViews";
import { useDisplaySession } from "./hooks/useDisplaySession";
import { autoplay } from "./lib/session";

type DisplayScope = CampaignScope & { joinCode?: string; sessionId?: string; encounterId?: number; liveId?: string };

export function useTableDisplay(
  scope: DisplayScope, battle: PublicBattle | null, chat: TableMessage[], commands: BattleCommands | null,
  looks: string[],
) {
  const hasBattle = !!battle?.rows.length;
  const hasChat = chat.length > 0;
  const battleSource = hasBattle ? JSON.stringify([scope.sessionId, scope.encounterId]) : "";
  const chatSource = hasChat ? JSON.stringify([scope.sessionId]) : "";
  const { session, view, stale } = useDisplaySession(scope, battleSource, chatSource, scope.liveId);
  const showBattle = () => hasBattle ? session.show("battle", "", battleSource) : session.missing("Start a battle to show initiative.");
  const showChat = () => hasChat ? session.show("chat", "", chatSource) : session.missing("Send a table message first.");
  const showText = (text: string) => session.show("handout", text);

  // A presentation is a projection of the chosen public fields only. Media
  // elements are attached beside this portal and outlive chapter navigation.
  const projection = view.host && !stale && createPortal(
    <>
      {view.scene === "ready" && <ReadyScreen looks={looks} />}
      {view.scene === "battle" && battle && commands && <TableBattleControls battle={battle} commands={commands} />}
      {view.scene === "battle" && battle && hasBattle && <Battle battle={battle} />}
      {view.scene === "chat" && hasChat && <Chat messages={chat} />}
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
      <div hidden ref={host => session.remote(host)} aria-hidden="true" />
      {projection}
      {view.host && view.notice === autoplay && createPortal(
        <button type="button" className="table-unlock">Click for sound</button>,
        view.host.ownerDocument.body,
      )}
      {view.host && scope.joinCode && createPortal(
        <aside className="table-code" aria-label="Campaign code">{formatCampaignCode(scope.joinCode)}</aside>,
        view.host.ownerDocument.body,
      )}
    </>
  );

  return {
    open: session.open, isOpen: !!view.host, cue: session.cue,
    showBattle, showChat, showText, ready: session.ready,
    scene: view.scene, hasBattle, session,
    output, notice: view.notice, looks,
  };
}
