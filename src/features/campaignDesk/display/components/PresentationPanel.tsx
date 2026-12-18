import { useSyncExternalStore } from "react";
import type { Game } from "@/types";
import { TableChat } from "../../chat/TableChat";
import type { useTableChat } from "../../hooks/useTableChat";
import type { BattleCommands } from "../../lib/battleCommands";
import type { PublicBattle } from "../../types";
import { sections, type useControlPanel } from "../hooks/useControlPanel";
import { audienceFor } from "../lib/audience";
import type { Player } from "../lib/player";
import type { useTableDisplay } from "../useTableDisplay";
import { DisplayToolbar } from "./DisplayToolbar";
import { HandoutComposer } from "./HandoutComposer";
import { Mixer } from "./Mixer";
import { OnScreen } from "./OnScreen";
import { Playback } from "./Playback";
import { QuickBattle } from "./QuickBattle";
import "../display.css";
import "../panel.css";

interface Props {
  display: ReturnType<typeof useTableDisplay>;
  panel: ReturnType<typeof useControlPanel>;
  live: boolean;
  game: Game | null;
  chat: ReturnType<typeof useTableChat>;
  battle: PublicBattle | null;
  commands: BattleCommands | null;
  onSessions: () => void;
  pausePreview: () => void;
}

function Playing({ name, player }: { name: string; player: Player }) {
  const { title, playing, loading } = useSyncExternalStore(player.subscribe, player.snapshot);
  return title ? <span title={title}>{name} · {loading ? "…" : playing ? "♪" : "Ⅱ"} {title}</span> : null;
}

export function PresentationPanel({ display, panel, live, game, chat, battle, commands, onSessions, pausePreview }: Props) {
  const { session, isOpen } = display;
  const { section, collapsed, chatVisible, fold, toggle, body } = panel;
  const audience = audienceFor(isOpen, live);
  const viewing = section === "Display";
  const active = battle && commands && display.hasBattle;

  return (
    <aside id="desk-controls" className="desk-panel desk-console" aria-label="Presentation controls" hidden={collapsed}>
      <header>
        <h2>Controls</h2>
        <div className="desk-control-sections" role="group" aria-label="Control sections">
          {sections.map(item => {
            const unread = item === "Chat" && panel.unread && !collapsed;
            return (
              <button type="button" key={item} aria-pressed={section === item} onClick={() => panel.choose(item)}
                className={unread ? "chat-unread" : undefined} title={unread ? "New table message" : undefined}>{item}</button>
            );
          })}
        </div>
        <button type="button" className="desk-fold" aria-label="Collapse controls" aria-controls="desk-controls"
          aria-expanded ref={fold} onClick={toggle}><span>Collapse</span> <b aria-hidden="true">›</b></button>
      </header>
      {display.notice && <p className="desk-console-notice" role="status">{display.notice}</p>}
      <div className="desk-console-body" ref={body} data-section={section}>
        <section className="desk-overview" aria-label="Table display">
          <OnScreen session={session} live={live} />
          {!collapsed && <DisplayToolbar display={display} panel={panel} live={live} />}
          {viewing && <Playback name="Video" track={session.players.screen} stop={session.ready} hideIdle />}
        </section>
        {viewing ? <>
          {active && <QuickBattle key={game?.id + ":" + game?.combat?.encounterId} battle={battle} commands={commands}
            showing={display.scene === "battle"} onShow={display.showBattle} />}
          <Mixer session={session} active={isOpen || live} />
        </> : (
          <div className="desk-running" aria-label="Ongoing activity">
            {active && <span>Battle · Round {battle.round} · {battle.rows[battle.activeIndex].name}</span>}
            <Playing name="Music" player={session.players.music} />
            <Playing name="Ambience" player={session.players.ambience} />
            <Playing name="Sound effect" player={session.players.effect} />
          </div>
        )}
        <div hidden={section !== "Handout"} className="desk-write">
          <HandoutComposer audience={audience} showText={text => { pausePreview(); display.showText(text); }} />
        </div>
        {game ? (
          <TableChat key={game.id} visible={chatVisible} game={game} feed={chat} onPresent={display.showChat} />
        ) : chatVisible && (
          <div className="desk-chat-prompt">
            <p>Open a session to see its conversation.</p>
            <button type="button" className="game-text-button" onClick={onSessions}>Go to sessions ›</button>
          </div>
        )}
        {viewing && (live || isOpen) && <div className="desk-destination">
          <span>{audience}</span>
          {isOpen && <button type="button" className="game-text-button" onClick={session.close}
            title="Close the TV and stop sharing media">Close TV</button>}
        </div>}
      </div>
    </aside>
  );
}
