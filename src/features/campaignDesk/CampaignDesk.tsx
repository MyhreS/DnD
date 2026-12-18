import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { SavedWorld } from "@/api/savedCampaigns";
import type { EnemyTemplate, Game, HunterCard } from "@/types";
import { CampaignParty } from "./CampaignParty";
import type { CampaignRoster } from "./hooks/useCampaignRoster";
import { CampaignPreparation } from "./CampaignPreparation";
import { BattlesChapter } from "./battles/BattlesChapter";
import type { useEncounterPlans } from "./battles/hooks/useEncounterPlans";
import { Bestiary } from "./bestiary/Bestiary";
import type { EnemyLibrary } from "./bestiary/lib/enemies";
import type { BattleCommands } from "./lib/battleCommands";
import { TableChat } from "./chat/TableChat";
import type { useTableChat } from "./hooks/useTableChat";
import { DisplayToolbar } from "./display/components/DisplayToolbar";
import { PresentationPanel } from "./display/components/PresentationPanel";
import { useControlPanel } from "./display/hooks/useControlPanel";
import { audienceFor } from "./display/lib/audience";
import { useTableDisplay } from "./display/useTableDisplay";
import { CampaignJournal } from "./journal/CampaignJournal";
import { MediaLibrary } from "./media/MediaLibrary";
import type { CampaignScope, PublicBattle } from "./types";
import "./sessions.css";

const chapters = ["Sessions", "Journal", "Bestiary", "Battles", "Media", "Chat", "Display"] as const;
type Chapter = typeof chapters[number];

interface Props {
  scope: CampaignScope;
  world: SavedWorld;
  roster: CampaignRoster;
  cards: HunterCard[];
  selected: Game | null;
  sessions: Game[];
  occupied: boolean;
  loading: boolean;
  creating: boolean;
  error: string | null;
  library: EnemyLibrary;
  catalogue: ReturnType<typeof useEncounterPlans>;
  onPrepare: (planId: string) => void;
  onAdd?: (template: EnemyTemplate) => Promise<boolean>;
  onOpen: (id: string) => void;
  onCreate: () => void;
  chat: ReturnType<typeof useTableChat>;
  battle: PublicBattle | null;
  commands: BattleCommands | null;
  children: ReactNode;
}

export function CampaignDesk(props: Props) {
  const { scope, selected, chat, battle, library } = props;
  const [chapter, setChapter] = useState<Chapter>("Sessions");
  const [visited, setVisited] = useState<Set<Chapter>>(() => new Set());
  const [readMessage, setReadMessage] = useState<string>();
  const unread = selected && selected.status !== "ended" && chapter !== "Chat" && chat.incoming && chat.incoming !== readMessage;
  const media = useRef<HTMLDivElement>(null);
  const active = props.sessions.find(session => session.status !== "ended");
  const liveId = !scope.preview && active?.status === "active" ? active.id : undefined;
  const display = useTableDisplay({
    ...scope, liveId, joinCode: props.world.joinCode, sessionId: selected?.id, encounterId: selected?.combat?.encounterId,
  }, battle, chat.messages, props.commands);
  const panel = useControlPanel(chapter !== "Display" && (display.isOpen || !!liveId));
  const audience = audienceFor(display.isOpen, !!liveId);
  function pausePreview() {
    media.current?.querySelectorAll("video, audio").forEach((node) => (node as HTMLMediaElement).pause());
  }
  function turn(next: Chapter) {
    if (chapter === "Media" && next !== chapter) pausePreview();
    if (chapter === "Chat") setReadMessage(chat.incoming);
    setVisited((seen) => new Set(seen).add(next));
    setChapter(next);
  }
  const missingSession = (
    <section className="desk-panel desk-empty">
      <p className="eyebrow">{props.world.name}</p>
      <h2>Table chat</h2>
      <p>Open a session to see its conversation.</p>
      <button type="button" className="btn btn-ghost" onClick={() => turn("Sessions")}>Go to sessions</button>
    </section>
  );

  return (
    <div className="campaign-desk">
      <header className="desk-bar">
        <Link to="/play/dm" title={props.world.name}>‹ Campaigns</Link>
        <nav aria-label="Campaign chapters">
          {chapters.map((item) => (
            <button key={item} type="button" onClick={() => turn(item)} aria-current={chapter === item ? "page" : undefined}
              className={item === "Chat" && unread ? "chat-unread" : undefined}
              title={item === "Chat" && unread ? "New table message" : undefined}>
              {item}
            </button>
          ))}
        </nav>
        <DisplayToolbar display={display} live={!!liveId} panel={panel} />
        <CampaignParty code={props.world.joinCode} roster={props.roster} cards={props.cards} active={active} />
      </header>
      <PresentationPanel display={display} panel={panel} live={!!liveId} pausePreview={pausePreview} turn={turn} />
      <main aria-label={props.world.name} className="campaign-chapter">
        {props.creating || (chapter === "Sessions" && selected)
          ? <div className="desk-session desk-panel" hidden={chapter !== "Sessions"}>{props.children}</div>
          : chapter === "Sessions" && <Sessions {...props} turn={turn} />}
        {/* Keep drafts and active uploads in this campaign across chapter changes. */}
        {visited.has("Journal") && <div className="desk-leaf" hidden={chapter !== "Journal"}>
          <CampaignJournal scope={scope} audience={audience} onPresent={display.showText} queue={display.session.queue} />
        </div>}
        {visited.has("Bestiary") && <div className="desk-leaf" hidden={chapter !== "Bestiary"}>
          <Bestiary scope={scope} library={library} onAdd={props.onAdd} />
        </div>}
        {visited.has("Media") && <div className="desk-leaf" ref={media} hidden={chapter !== "Media"}>
          <MediaLibrary scope={scope} audience={audience} onCue={display.cue} queue={display.session.queue} />
        </div>}
        {visited.has("Battles") && <div className="desk-leaf" hidden={chapter !== "Battles"}>
          <BattlesChapter game={selected} preview={scope.preview} catalogue={props.catalogue} enemies={library.templates}
            onSessions={() => turn("Sessions")} onBestiary={() => turn("Bestiary")}
            onPrepare={(id) => { props.onPrepare(id); turn("Sessions"); }} />
        </div>}
        {visited.has("Chat") && selected && (
          <TableChat key={selected.id} visible={chapter === "Chat"} game={selected} feed={chat} onPresent={display.showChat} />
        )}
        {chapter === "Chat" && !selected && missingSession}
        {chapter === "Display" && display.controls}
      </main>
      {display.notice && !panel.docked && !panel.overlay && <p className="desk-notice" role="status">{display.notice}</p>}
      {display.output}
    </div>
  );
}

function Sessions({ scope, world, sessions, library, catalogue, occupied, loading, onCreate, onOpen, error, turn }: Props & { turn: (chapter: Chapter) => void }) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLocaleLowerCase();
  const matches = sessions.length > 1 ? sessions.filter(session => session.title.toLocaleLowerCase().includes(term)) : sessions;
  return (
    <section className="desk-panel desk-sessions">
      <header>
        <div><p className="eyebrow">Sessions</p><h1>{world.name}</h1></div>
        {!occupied && <button type="button" className="btn btn-primary" onClick={onCreate} disabled={loading}>New session</button>}
      </header>
      {error && <p role="alert">{error}</p>}
      {occupied && !sessions.some((session) => session.status !== "ended") &&
        <p>Finish your <Link to="/game">current session</Link> before starting one here.</p>}
      {sessions.length > 1 && <input className="input" type="search" placeholder="Find a session…" aria-label="Find a session"
        value={query} onChange={(event) => setQuery(event.currentTarget.value)} />}
      {!loading && sessions.length === 0 && !error ? (
        <CampaignPreparation scope={scope} turn={turn}
          enemies={library.templates.filter(enemy => !enemy.archived).length} encounters={catalogue.plans?.length} />
      ) : <nav aria-label="Saved sessions" className="desktop-list">
        {loading ? <p role="status">Loading sessions…</p> : matches.length ? matches.map((session) => (
          <button type="button" key={session.id} onClick={() => onOpen(session.id)}>
            <span>
              <strong>{session.title}</strong>
              <small>{new Date(session.endedAt || session.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
                {" · "}{(session.attendeeRoster ?? session.participantRoster).length} at the table</small>
            </span>
            <span>{session.status === "ended" ? "Ended" : session.combat?.active ? "In battle" : session.status === "active" ? "Live" : "Waiting"} ›</span>
          </button>
        )) : query ? <p>No sessions match your search.</p> : null}
      </nav>}
    </section>
  );
}
