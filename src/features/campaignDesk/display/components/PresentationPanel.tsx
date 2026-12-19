import type { ReactNode } from "react";
import type { BattleCommands } from "../../lib/battleCommands";
import type { PublicBattle } from "../../types";
import { sections, type useControlPanel } from "../hooks/useControlPanel";
import { Chevron } from "./ControlRail";
import { audienceFor } from "../lib/audience";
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
  players: ReactNode;
  battle: PublicBattle | null;
  commands: BattleCommands | null;
  onChapter: (chapter: "Battles" | "Media") => void;
  pausePreview: () => void;
}

export function PresentationPanel({ display, panel, live, players, battle, commands, onChapter, pausePreview }: Props) {
  const { session, isOpen } = display;
  const { section, collapsed, fold, toggle, body } = panel;
  return (
    <aside id="desk-controls" className="desk-panel desk-console" aria-label="Presentation controls"
      data-collapsed={collapsed || undefined} inert={collapsed}>
      <header>
        <h2>Controls</h2>
        <div className="desk-control-sections" role="group" aria-label="Control sections">
          {sections.map(item => (
            <button type="button" key={item} aria-pressed={section === item} onClick={() => panel.choose(item)}>{item}</button>
          ))}
        </div>
        <button type="button" className="desk-fold" aria-label="Collapse controls" aria-controls="desk-controls"
          aria-expanded ref={fold} onClick={toggle} title="Collapse controls"><span>Collapse</span> <b aria-hidden="true"><Chevron /></b></button>
      </header>
      {display.notice && <p className="desk-console-notice" role="status">{display.notice}</p>}
      <div className="desk-console-body" ref={body} data-section={section}>
        {section === "Display" && <>
          <section className="desk-overview" aria-label="Table display">
            <OnScreen session={session} live={live} looks={display.looks} />
            <DisplayToolbar display={display} live={live} />
            <Playback name="Video" track={session.players.screen} stop={session.ready} hideIdle />
          </section>
          <Mixer session={session} onOpen={() => onChapter("Media")} />
          <QuickBattle battle={battle} commands={commands} onOpen={() => onChapter("Battles")}
            showing={display.scene === "battle"} onShow={display.showBattle} />
        </>}
        <div hidden={section !== "Handout"} className="desk-write">
          <HandoutComposer audience={audienceFor(isOpen, live)} showText={text => { pausePreview(); display.showText(text); }} />
        </div>
        {section === "Players" && players}
      </div>
    </aside>
  );
}
