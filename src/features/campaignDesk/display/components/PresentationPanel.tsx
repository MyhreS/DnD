import { Fragment } from "react";
import { GameClock } from "./GameClock";
import type { ReactNode } from "react";
import type { BattleCommands } from "../../lib/battleCommands";
import type { PublicBattle } from "../../types";
import type { Game } from "@/types";
import { sections, type useControlPanel } from "../hooks/useControlPanel";
import { Chevron } from "./ControlRail";
import { audienceFor } from "../lib/audience";
import type { useSessionScreen } from "../useTableDisplay";
import { HandoutComposer } from "./HandoutComposer";
import { ShopTab } from "./ShopTab";
import { Mixer } from "./Mixer";
import { OnScreen } from "./OnScreen";
import { VideoControls } from "./VideoControls";
import { QuickBattle } from "./QuickBattle";
import "../display.css";
import { DeskNotice } from "./DeskNotice";
import { CloseDmScreen, OpenDmScreen } from "./DmScreenButton";
import { DmScreenPage } from "./DmScreenPage";
import "../panel.css";
import "../controls-screen.css";

interface Props {
  sessionScreen: ReturnType<typeof useSessionScreen>;
  panel: ReturnType<typeof useControlPanel>;
  live: boolean;
  players: ReactNode;
  battle: PublicBattle | null;
  commands: BattleCommands | null;
  onChapter: (chapter: "Battles" | "Media") => void;
  pausePreview: () => void;
  /** Title of a tile just added to the DM screen. */
  added?: string;
  /** The running session, whose one shop this panel opens and closes. */
  game?: Game;
  preview: boolean;
}

export function PresentationPanel({ sessionScreen, panel, live, players, battle, commands, onChapter, pausePreview, added, game, preview }: Props) {
  const { session, isOpen } = sessionScreen;
  const { section, collapsed, fold, toggle, body, screen } = panel;
  return (
    <aside id="desk-controls" className="desk-panel desk-console" aria-label="Presentation controls"
      data-collapsed={collapsed || undefined} data-screen={screen} inert={collapsed}>
      <header>
        {screen === "dm" ? <CloseDmScreen onClose={() => panel.show("session")} /> : <>
          <h2>Controls</h2>
        </>}
        {screen === "session" && <div className="desk-control-sections" role="group" aria-label="Control sections">
          {sections.map(item => (
            <Fragment key={item}>
            <button type="button" key={item} aria-pressed={section === item} onClick={() => panel.choose(item)}>{item}</button>
            {item==="Session screen" && <OpenDmScreen onOpen={() => panel.show("dm")} added={added} />}</Fragment>
          ))}
        </div>}
        <button type="button" className="desk-fold" aria-label="Collapse controls" aria-controls="desk-controls"
          aria-expanded ref={fold} onClick={toggle} title="Collapse controls"><span>Collapse</span> <b aria-hidden="true"><Chevron /></b></button>
      </header>
      {sessionScreen.notice && <DeskNotice className="desk-console-notice" notice={sessionScreen.notice} open={sessionScreen.open} />}
      {screen === "dm" && <div className="desk-console-body"><DmScreenPage /></div>}
      <div className="desk-console-body" ref={body} data-section={section} hidden={screen !== "session"}>
        <GameClock session={session} visible={section === "Session screen"} battle={game?.combat?.active ? game.id + "." + game.combat.encounterId : ""} round={game?.combat?.round ?? 0} />
        {section === "Session screen" && <>
          <section className="desk-overview" aria-label="Session screen">
            <OnScreen session={session} live={live} looks={sessionScreen.looks} battle={battle} />
          </section>
          <VideoControls session={session} onOpen={() => onChapter("Media")} />
          <Mixer session={session} onOpen={() => onChapter("Media")} />
          <QuickBattle battle={battle} commands={commands} onOpen={() => onChapter("Battles")}
            showing={sessionScreen.scene === "battle"} onShow={sessionScreen.showBattle} />
        </>}
        <div hidden={section !== "Handout"} className="desk-write">
          <HandoutComposer audience={audienceFor(isOpen, live)} showText={text => { pausePreview(); sessionScreen.showText(text); }} />
        </div>
        <div hidden={section !== "Shop"}>
          <ShopTab game={game} session={session} showing={sessionScreen.scene === "shop"} preview={preview} onShow={pausePreview} />
        </div>
        {section === "Players" && players}
      </div>
    </aside>
  );
}
