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
import { QueueBar } from "./display/components/QueueBar";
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
        <aside aria-label="Table display controls">
          <button type="button" onClick={display.open} aria-label={display.isOpen ? "Focus TV" : "Open TV"}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <rect x="2" y="4" width="20" height="14" rx="1" /><path d="M12 18v3m-5 0h10" />
            </svg>
            <span>{display.isOpen ? "Focus TV" : "Open TV"}</span>
          </button>
          <button type="button" aria-label="Blank TV" onClick={display.ready} disabled={!display.isOpen && !liveId}
            aria-pressed={(display.isOpen || !!liveId) && display.scene === "ready"} title="Clear shared artwork and return the TV to the welcome screen">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <rect x="2" y="4" width="20" height="16" rx="2" /><path d="m2 16 5-5 5 5 3-3 7 6" /><circle cx="16" cy="9" r="1.5" />
            </svg>
            <span>Blank</span>
          </button>
          <button type="button" aria-label="Blackout TV" onClick={display.blackout} disabled={!display.isOpen}
            aria-pressed={display.isOpen && display.scene === "blackout"} title="Turn the screen black and keep audio playing">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M3 3l18 18M2 12q3-6 7-7m5 0q5 1 8 7l-2 3M5 8l-3 4q5 8 14 6m-7-8a4 4 0 0 0 5 5" />
            </svg>
            <span>Blackout</span>
          </button>
        </aside>
        <CampaignParty code={props.world.joinCode} roster={props.roster} cards={props.cards} active={active} />
      </header>
      <QueueBar session={display.session} pausePreview={pausePreview} />
      <main aria-label={props.world.name} className="campaign-chapter">
        {props.creating || (chapter === "Sessions" && selected)
          ? <div className="desk-session desk-panel" hidden={chapter !== "Sessions"}>{props.children}</div>
          : chapter === "Sessions" && <Sessions {...props} turn={turn} />}
        {/* Keep drafts and active uploads in this campaign across chapter changes. */}
        {visited.has("Journal") && <div className="desk-leaf" hidden={chapter !== "Journal"}>
          <CampaignJournal scope={scope} onPresent={display.showText} />
        </div>}
        {visited.has("Bestiary") && <div className="desk-leaf" hidden={chapter !== "Bestiary"}>
          <Bestiary scope={scope} library={library} onAdd={props.onAdd} />
        </div>}
        {visited.has("Media") && <div className="desk-leaf" ref={media} hidden={chapter !== "Media"}>
          <MediaLibrary scope={scope} live={!!liveId} onCue={display.cue} queue={display.session.queue} />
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
      {display.notice && <p className="desk-notice" role="status">{display.notice}</p>}
      {display.output}
    </div>
  );
}

function Sessions({ scope, world, sessions, library, catalogue, occupied, loading, onCreate, onOpen, error, turn }: Props & { turn: (chapter: Chapter) => void }) {
  const [query, setQuery] = useState("");
  const matches = sessions.filter((session) => session.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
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
