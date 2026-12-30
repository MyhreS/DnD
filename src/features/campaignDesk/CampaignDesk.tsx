import type { EncounterPlan } from "./battles/lib/encounters";
import { Sources } from "./board/Find";
import { Rules } from "../rules/Rules";
import { DelveProvider, Delves, ReturnToMap } from "./delves/Delves";
import { BoardProvider } from "./board/Board";
import { RestContext, type RestRolls } from "./battles/lib/restOrder";
import { RestInitiative } from "./battles/RestInitiative";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SavedWorld } from "@/api/savedCampaigns";
import type { EnemyTemplate, Game, HunterCard } from "@/types";
import { RealmHeader } from "@/components/RealmHeader";
import { DeskChoice } from "./DeskChoice";
import { DeleteCampaign } from "./DeleteCampaign";
import { Mark } from "./journal/components/JournalArt";
import { useJournal } from "./journal/hooks/useJournal";
import { useSessionPrep } from "./prep/hooks/useSessionPrep";
import type { SessionActions } from "./prep/SessionHeading";
import { SessionPrep } from "./prep/SessionPrep";
import { CampaignCode, CampaignParty } from "./CampaignParty";
import type { CampaignRoster } from "./hooks/useCampaignRoster";
import { BattlesChapter } from "./battles/BattlesChapter";
import type { useEncounterPlans } from "./battles/hooks/useEncounterPlans";
import { Bestiary } from "./bestiary/Bestiary";
import type { EnemyLibrary } from "./bestiary/lib/enemies";
import type { BattleCommands } from "./lib/battleCommands";
import { RestoreControls } from "./display/components/ControlRail";
import { ControlRail } from "./display/components/ControlRail";
import { PresentationPanel } from "./display/components/PresentationPanel";
import { useControlPanel } from "./display/hooks/useControlPanel";
import { mediaAudience } from "./display/lib/audience";
import { lobbyLooks } from "./display/lib/hall";
import { useSessionScreen } from "./display/useTableDisplay";
import { CampaignJournal } from "./journal/CampaignJournal";
import { ReferenceContext } from "./reference/model";
import { useReferences } from "./hooks/useReferences";
import { Library } from "./reference/Library";
import { Traits } from "./bestiary/Traits";
import { Rites } from "./reference/Rites";
import { MediaChapters } from "./reference/MediaChapters";
import type { CampaignMedia, CampaignScope, CueChannel, PublicBattle } from "./types";
import { DeskNotice } from "./display/components/DeskNotice";
import { BoardAdded } from "./display/components/DmScreenButton";
import { useBoardNotice } from "./display/hooks/useBoardNotice";
import "./sessions.css";

const chapters = ["Sessions", "Journal", "Notes", "Battles", "Delves", "Bestiary", "Items", "Rites", "Traits", "Maps", "Media", "Rules"] as const;
type Chapter = typeof chapters[number];

interface Props {
  scope: CampaignScope;
  world: SavedWorld;
  battleParty: import("@/types").GameParticipant[];
  roster: CampaignRoster;
  cards: HunterCard[];
  selected: Game | null;
  sessions: Game[];
  loading: boolean;
  creator: ReactNode;
  openSession: Game | null;
  setup: ReactNode;
  renderBattle: ((back: () => void) => ReactNode) | null;
  actions: SessionActions;
  error: string | null;
  library: EnemyLibrary;
  catalogue: ReturnType<typeof useEncounterPlans>;
  onPrepare: (planId: string, map?: EncounterPlan) => void;
  /** Start the waiting session, or open and start a new one. */
  onStartTable: () => void;
  /** Bring back a running battle the DM stepped away from. */
  onBattle: () => void;
  onAdd?: (template: EnemyTemplate) => Promise<boolean>;
  onOpen: (id: string | null) => void;
  onCreate: () => void;
  battle: PublicBattle | null;
  commands: BattleCommands | null;
  /** Delete this campaign (DM only); resolves to an error message or null. */
  onDelete?: () => Promise<string | null>;
  children: ReactNode;
}

export function CampaignDesk(props: Props) {
  const { scope, selected, openSession, battle, library } = props;
  const [rolls, setRolls] = useState<RestRolls | null>(null);
  const [split,setSplit]=useState(false);
  const hunters = props.cards.filter(card => props.roster.members?.some(p => p.uid === card.ownerUid && p.characterId === card.id));
  const [chapter, setChapter] = useState<Chapter>("Sessions");
  const [visited, setVisited] = useState<Set<Chapter>>(() => new Set());
  const main = useRef<HTMLElement>(null);
  const session = openSession ?? selected;
  const prep = useSessionPrep(scope, session?.id);
  const shelf = useReferences(scope, true, props.world.catalogueId);
  const book = useJournal(scope, true, shelf.imported);
  const materials = session && session.status !== "ended" ? prep.items : null;
  const active = props.sessions.find(session => session.status !== "ended");
  const liveId = !scope.preview && active?.status === "active" ? active.id : undefined;
  const sessionScreen = useSessionScreen({
    ...scope, liveId, joinCode: props.world.joinCode, title: props.world.name, sessionId: selected?.id, encounterId: selected?.combat?.encounterId,
  }, battle, lobbyLooks(active, props.roster.members, props.cards), shelf.files);
  const panel = useControlPanel(
    sessionScreen.hasBattle ? selected?.id + ":" + selected?.combat?.encounterId : undefined,
  );
  function cue(file: CampaignMedia, channel: CueChannel) {
    sessionScreen.cue(file, channel);
    panel.reveal(channel);
  }
  function show(text: string) {
    sessionScreen.showText(text);
    panel.reveal("screen");
  }
  const added = useBoardNotice();
  const { session: output, isOpen: hasScreen, blackout } = sessionScreen;
  useEffect(() => {
    if (!hasScreen) return;
    function conceal(e: KeyboardEvent) {
      if (e.key !== "Escape" || !e.shiftKey || e.isComposing) return;
      e.preventDefault();
      e.stopPropagation();
      output.cover(true);
    }
    window.addEventListener("keydown", conceal, true);
    return () => window.removeEventListener("keydown", conceal, true);
  }, [output, hasScreen]);
  const audience = mediaAudience(sessionScreen.isOpen, !!liveId, sessionScreen.videoSound);
  function pausePreview() {
    main.current?.querySelectorAll("video, audio").forEach((node) => (node as HTMLMediaElement).pause());
  }
  function turn(next: Chapter) {
    if (next !== chapter) {
      pausePreview();
      main.current?.scrollTo(0, 0);
    }
    setVisited((seen) => new Set(seen).add(next));
    setChapter(next);
  }
  function review(id: string) {
    props.onPrepare(id);
    turn("Battles");
  }
  return (
    <RestContext.Provider value={rolls && hunters.length && hunters.every(h => rolls[h.id]) ? rolls : null}>
      <ReferenceContext.Provider value={{ ...shelf, audience: audience.screen, show: file => cue(file, "screen") }}>
    <Sources.Provider value={{ party:hunters.flatMap(hunter=>{
      const member=props.roster.members?.find(m=>m.uid===hunter.ownerUid&&m.characterId===hunter.id);
      return member?[{hunter,member}]:[];
    }), loadShop: value=>{panel.expand("Shop");window.dispatchEvent(new CustomEvent("gm-load-shop",{detail:value}));}, enemies:library.templates, tactics:library.tactics, saved:book.state.saved }}><DelveProvider key={JSON.stringify([scope.uid,scope.worldId,scope.preview])} game={selected} session={sessionScreen.session}><BoardProvider key={scope.uid+":"+scope.worldId} storeKey={scope.uid+":"+scope.worldId} onOpen={tile => {
      // Adding a tile confirms it and leaves Controls alone. Only "Open" shows the board.
      if (!tile) panel.openBoard();
      else if (panel.collapsed || panel.screen !== "dm") added.flash(tile.title);
    }}>
    <div className="campaign-desk">
      <RealmHeader className="desk-bar" back="/play/dm" label="Campaigns">
        <nav aria-label="Campaign chapters">
          {chapters.map((item) => (
            <button key={item} type="button" onClick={(event) => { turn(item); event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" }); }} aria-current={chapter === item ? "page" : undefined}>
              {item === "Items" ? "Gear" : item}
            </button>
          ))}
        </nav>
        <ReturnToMap/>
        {hasScreen && <button type="button" className="desk-blackout" aria-pressed={blackout}
          title="Local player window only · Shift + Escape hides the screen. Audio continues."
          onClick={() => output.cover(!blackout)}>{blackout ? "Reveal screen" : "Blackout"}</button>}
        {panel.collapsed && <RestoreControls panel={panel} added={!!added.title} />}
        <CampaignCode code={props.world.joinCode} roster={props.roster} />
      </RealmHeader>

      <main ref={main} aria-label={props.world.name} className="campaign-chapter">
        {props.creator ? (
          <div className="desk-session desk-panel" hidden={chapter !== "Sessions"}>
            {props.error && <p role="alert">{props.error}</p>}
            <div className="game-page">{props.creator}</div>
          </div>
        ) : openSession ? (
          <div className="desk-leaf" hidden={chapter !== "Sessions"}>
            <SessionPrep key={openSession.id} {...{ scope, prep, book, audience, review }} game={openSession} error={props.error}
              actions={props.actions} catalogue={props.catalogue} cue={cue} show={show} openShop={() => panel.expand("Shop")}
              back={() => props.onOpen(null)} browse={source => turn(source === "entry" ? "Journal" : source === "media" ? "Media" : "Battles")} />
          </div>
        ) : chapter === "Sessions" && <Sessions {...props} />}
        {/* Keep drafts and active uploads in this campaign across chapter changes. */}
        {(chapter === "Journal" || chapter === "Notes") && <div className="desk-leaf">
          <CampaignJournal key={chapter} notes={chapter === "Notes"} scope={scope} book={book} audience={audience.screen} onPresent={show}
            prepared={new Set(prep.items?.filter(item => item.kind === "entry").map(item => item.id))}
            onPrepare={materials ? id => void prep.save([...materials, { kind: "entry", id }]) : undefined} />
        </div>}
        {visited.has("Bestiary") && <div className="desk-leaf" hidden={chapter !== "Bestiary"}>
          <Bestiary scope={scope} library={library} onAdd={props.onAdd} />
        </div>}
        {visited.has("Items") && <div className="desk-leaf" hidden={chapter !== "Items"}><Library /></div>}
        {chapter === "Traits" && <div className="desk-leaf"><Traits /></div>}
        {visited.has("Rites") && <div className="desk-leaf" hidden={chapter !== "Rites"}><Rites /></div>}
        {chapter === "Rules" && <div className="desk-leaf">
          <Rules scope={{ ...scope, worldId: props.world.catalogueId ?? scope.worldId }} extras={shelf.data.dmBooks} />
        </div>}
        <MediaChapters chapter={chapter} visited={visited} preparing={prep.busy} scope={scope} audience={audience} onCue={cue}
            prepared={new Set(prep.items?.filter(item => item.kind === "media").map(item => item.id))}
            onPrepare={materials ? file => void prep.save([...materials, { kind: "media", id: file.id }]) : undefined} />
        {(chapter==="Delves"||chapter==="Battles")&&<button type="button" className="btn desk-split-toggle" aria-pressed={split} onClick={()=>setSplit(!split)}>{split?"Single view":"Battles + Delves"}</button>}
        <div className={split&&(chapter==="Battles"||chapter==="Delves")?"delve-split":"desk-leaf"} hidden={chapter!=="Battles"&&chapter!=="Delves"}>
        {(chapter==="Delves"||split)&&<div><Delves bridge={{party:props.battleParty,game:selected,available:selected?.status==="active"&&!selected.combat?.active&&!props.actions.busy, running:!!selected?.combat?.active,
          review:map=>{if(!selected||selected.status!=="active"||selected.combat?.active||props.actions.busy)return;setSplit(true);props.onPrepare(map.id,map);turn("Battles");}}}/></div>}
        {(visited.has("Battles")||split) && <div className="desk-leaf" hidden={chapter !== "Battles"&&!split}>
          <BattlesChapter game={selected} history={session} preview={scope.preview} catalogue={props.catalogue} enemies={library.templates}
            onSessions={() => { if (selected) props.onOpen(selected.id); turn("Sessions"); }} onBestiary={() => turn("Bestiary")}
            rest={<RestInitiative game={selected} cards={hunters} rolls={rolls} set={setRolls} scope={scope} saved={book.state.saved} show={show} audience={audience.screen} />}
            setup={props.setup} renderBattle={props.renderBattle} onPrepare={review}
            busy={props.actions.busy} onStartTable={props.onStartTable} onBattle={props.onBattle} />
        </div>}
        </div>
      </main>

      <PresentationPanel sessionScreen={sessionScreen} panel={panel} added={added.title} live={!!liveId} pausePreview={pausePreview}
        game={active?.status === "active" ? active : undefined} preview={scope.preview}
        onChapter={turn} battle={battle} commands={props.commands}
        players={<CampaignParty roster={props.roster} cards={props.cards} active={active} />} />
      {panel.collapsed && <ControlRail panel={panel} added={!!added.title} onEndBattle={props.commands?.end} />}
      {sessionScreen.notice && panel.collapsed && <DeskNotice className="desk-notice" notice={sessionScreen.notice} open={sessionScreen.open} />}
      <BoardAdded title={added.title} />
      {prep.error && chapter !== "Sessions" && <p className="desk-notice" role="alert">{prep.error}</p>}
      {props.children}
      {sessionScreen.output}
    </div>
    </BoardProvider></DelveProvider></Sources.Provider></ReferenceContext.Provider>
    </RestContext.Provider>
  );
}

function Sessions({ scope, world, sessions, roster, loading, onCreate, onOpen, onDelete, error }: Props) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLocaleLowerCase();
  const matches = sessions.length > 1 ? sessions.filter(session => session.title.toLocaleLowerCase().includes(term)) : sessions;
  return (
    <section className="desk-panel desk-sessions">
      <header>
        <div><p className="eyebrow">Sessions</p><h1>{world.name}</h1></div>
        {!sessions.some(session => session.status !== "ended") && <button type="button" className="btn btn-primary" onClick={onCreate} disabled={loading}>New session</button>}
      </header>
      {error && <p role="alert">{error}</p>}
      {sessions.length > 1 && <input className="input" type="search" placeholder="Find a session…" aria-label="Find a session"
        value={query} onChange={(event) => setQuery(event.currentTarget.value)} />}
      <nav aria-label="Saved sessions" className="desktop-list desk-choices">
        {loading ? <p role="status">Loading sessions…</p> : matches.length ? matches.map((session) => (
          <DeskChoice key={session.id} title={session.title} onClick={() => onOpen(session.id)} art={<Mark name="plan" />}
            caption={session.status === "ended" ? "Ended" : session.status === "active" ? "Live" : "Preparing"}
            detail={new Date(session.endedAt || session.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })
              + " · " + (session.attendeeRoster ?? session.participantRoster).length + " at the table"} />
        )) : query ? <p>No sessions match your search.</p> : !error && <p>No sessions yet.</p>}
      </nav>
      {onDelete && <DeleteCampaign sharedSource={world.catalogueId === world.id} name={world.name} scope={scope} members={roster.members} sessions={sessions.length} onDelete={onDelete} />}
    </section>
  );
}
