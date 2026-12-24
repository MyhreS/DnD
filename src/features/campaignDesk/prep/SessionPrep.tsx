import { ChapterTools } from "../journal/components/ChapterTools";
import { JournalReader } from "../journal/components/JournalReader";
import { isMap } from "../reference/model";
import type { MediaAudience } from "../display/lib/audience";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { Game } from "@/types";
import type { useEncounterPlans } from "../battles/hooks/useEncounterPlans";
import type { useJournal } from "../journal/hooks/useJournal";
import { Mark } from "../journal/components/JournalArt";
import { useMediaLibrary } from "../media/hooks/useMediaLibrary";
import { MediaPreview } from "../media/MediaPreview";
import type { CampaignMedia, CampaignScope, CueChannel } from "../types";
import type { useSessionPrep } from "./hooks/useSessionPrep";
import { prepLimits, type Material } from "./lib/materials";
import { itemKey, resource, resources, type Resource, type Source, type Written } from "./lib/resources";
import { SessionHeading, type SessionActions } from "./SessionHeading";
import { EditMaterial, MaterialDetails } from "./MaterialDetails";
import { MaterialList } from "./MaterialList";
import { MaterialPicker } from "./MaterialPicker";
import "./prep.css";

interface Props {
  game: Game;
  scope: CampaignScope;
  actions: SessionActions;
  prep: ReturnType<typeof useSessionPrep>;
  book: ReturnType<typeof useJournal>;
  catalogue: ReturnType<typeof useEncounterPlans>;
  audience: MediaAudience;
  error: string | null;
  back: () => void;
  browse: (source: Source) => void;
  cue: (file: CampaignMedia, channel: CueChannel) => void;
  show: (text: string) => void;
  review: (id: string) => void;
  /** Opens Controls → Shop, where the session's one shop is managed. */
  openShop: () => void;
}

type Dialog =
  | { mode: "pick"; source: Source }
  | { mode: "read" | "remove"; key: string }
  | { mode: "write"; item: Written; original?: Written };

export function SessionPrep({ game, scope, actions, prep, book, catalogue, audience, error, back, browse, cue, show, review, openShop }: Props) {
  const media = useMediaLibrary(scope);
  const [dialog, setDialog] = useState<Dialog>();
  const [ordering, organize] = useState(false);
  const [adding, setAdding] = useState(false);
  const canEdit = game.status !== "ended";
  const organizing = ordering && canEdit;
  const [query, search] = useState("");
  const { items, busy, save } = prep;
  const [only, filter] = useState("");
  const [maps, mapsOnly] = useState(false);
  const all = resources(media.files, book.state.saved, catalogue.plans);
  const loading = {
    media: !media.files && !media.error, entry: book.state.phase === "loading", encounter: !catalogue.plans && !catalogue.error,
  };
  const rows = (items ?? []).map(item => resource(item, all, !("title" in item) && loading[item.kind]));
  const [chapter, selectChapter] = useState("");
  const chapters = rows.filter(r => r.entry && r.entry.kind !== "note");
  const active = organizing || chapter === "*" ? undefined :
    chapters.find(r => r.item.id === chapter) ?? chapters[0];
  const start = active ? rows.indexOf(active) : -1;
  const end = chapters.map(r => rows.indexOf(r)).find(n => n > start) ?? rows.length;
  const term = query.trim().toLocaleLowerCase();
  const filtered = organizing ? rows : (active ? rows.slice(start,end) : rows).filter(row => (!only || (row.file && isMap(row.file) ? "map" : row.item.kind) === only)
    && (row.title + " " + row.caption).toLocaleLowerCase().includes(term));
  const editing = dialog?.mode === "write" ? dialog : null;
  const selected = dialog && "key" in dialog ? rows.find(row => itemKey(row.item) === dialog.key) : undefined;
  const source = dialog?.mode === "pick" ? dialog.source : null;
  const full = rows.length >= prepLimits.items;
  const canReview = game.status === "active" && !game.combat?.active;
  const close = () => setDialog(undefined);

  function create(kind: Written["kind"]) {
    setDialog({ mode: "write", item: { kind, id: crypto.randomUUID(), title: "", notes: "", handout: "" } });
  }

  async function update(next: Material[]) {
    if (canEdit && await save(next)) {
      search("");
      if (!next.length) organize(false);
      setAdding(false);
      close();
    }
  }

  function move(index: number, delta: number) {
    if (!items || !items[index + delta]) return;
    const next = [...items];
    next.splice(index + delta, 0, ...next.splice(index, 1));
    void save(next);
  }

  function open(row: Resource) {
    setDialog({ mode: "read", key: itemKey(row.item) });
  }
  function openBattle(id: string) {
    close();
    review(id);
  }
  if (dialog?.mode === "read" && selected?.file) return (
    <div className="media-library media-open media-session">
      <MediaPreview key={selected.file.id} scope={scope} media={selected.file}
        audience={selected.file.kind === "audio" ? audience.audio : audience.screen} onClose={close} onCue={cue} />
    </div>
  );
  const previous = editing?.original;
  const conflict = !!previous && !items?.some(item => "title" in item && itemKey(item) === itemKey(previous)
    && item.title === previous.title && item.notes === previous.notes && item.handout === previous.handout);

  return (
    <section className="desk-panel session-prep" aria-label={game.title + " session"}>
      <SessionHeading {...{ game, actions, back, openShop }} preview={scope.preview} />
      {error && <p role="alert">{error}</p>}
      {prep.error && !dialog && <p role="alert">{prep.error} <button className="game-text-button" onClick={prep.retry}>Retry</button></p>}
      {!items ? !prep.error && <p role="status">Opening session materials…</p> : <>
        <div className="prep-tools">
          <h2 aria-label="Session materials"><span>Session </span>materials</h2>
          {canEdit && !!items.length && !organizing && !full && (
            <button type="button" className="game-text-button prep-toggle-add" aria-controls="prep-add"
              aria-expanded={adding} disabled={busy} onClick={() => setAdding(!adding)}>
              {adding ? "Close" : "+ Add"}
            </button>
          )}
          {canEdit && !!items.length && <button type="button" className="game-text-button" disabled={busy}
            onClick={() => { setAdding(false); organize(!organizing); }}>{organizing ? "Done" : "Organize"}</button>}
        </div>
        {canEdit && !organizing && (full ? <p>Remove a material to add another.</p> : (
          <div className="prep-add" id="prep-add" data-folded={!!items.length && !adding} role="group" aria-label="Add material">
            {(["media", "map", "entry", "note", "encounter"] as const).map(kind => (
              <button key={kind} type="button"
                aria-label={{ media: "Add media", entry: "Add from journal", map: "Add maps", note: "New note", encounter: "Add encounter" }[kind]}
                disabled={busy} onClick={() => { mapsOnly(kind === "map"); if(kind === "note") create(kind); else setDialog({mode:"pick", source:kind === "map" ? "media" : kind}); }}>
                <Mark name="plus" />{{ media: "Media", entry: "Journal", map: "Maps", note: "Note", encounter: "Encounter" }[kind]}
              </button>
            ))}
          </div>
        ))}
        {!organizing && items.length > 0 && <select aria-label="Filter materials" className="input" value={only} onChange={e=>filter(e.target.value)}>
          <option value="">All materials</option><option value="entry">Journal</option><option value="media">Media</option>
          <option value="map">Maps</option><option value="note">Notes</option><option value="encounter">Encounters</option>
        </select>}
        {!organizing && (items.length > 6 || !!query) && (
          <input type="search" className="input" aria-label="Find session material" placeholder="Find session material…"
            value={query} onChange={event => search(event.target.value)} />
        )}
        {!organizing && !!chapters.length && <nav aria-label="Session chapters" style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          <button className="btn" aria-pressed={!active} onClick={()=>selectChapter("*")}>All materials</button>
          {chapters.map(c=><button className={active===c?"btn btn-primary":"btn"} key={c.item.id} aria-pressed={active===c} onClick={()=>selectChapter(c.item.id)}>{c.title}</button>)}
        </nav>}
        {organizing && !!chapters.length && <small>Drag each resource below its Journal entry. Everything up to the next entry belongs to that chapter.</small>}
        <div className={active ? "session-reading" : undefined}>
        {active && <article key={active.item.id}><h3>{active.title}</h3>{active.entry && <ChapterTools key={active.entry.id} entry={active.entry}/>}<JournalReader notes={active.notes ?? ""}/></article>}
        <div>
        {!items.length ? (
          <div className="prep-empty">
            <Mark name="plan" />
            <p>{canEdit ? "Keep what you’ll need for this session here." : "No materials saved for this session."}</p>
            {canEdit && <small>Private until you choose what to show or play.</small>}
          </div>
        ) : !filtered.length ? <p>No matching materials.</p> : (
          <MaterialList {...{ audience, busy, open, move, show, cue, organizing }} rows={filtered}
            review={canReview ? openBattle : undefined} remove={row => setDialog({ mode: "remove", key: itemKey(row.item) })} />
        )}
        </div></div>
        {canEdit && source && <MaterialPicker {...{ source, items, busy, close }} all={source === "media" ? new Map([...all].filter(([,r])=>r.file && isMap(r.file)===maps)) : all} loading={loading[source]}
          saveError={prep.error} add={next => {
            const insert = active && !next.some(m=>m.kind==="entry" && book.state.saved.get(m.id)?.kind!=="note") ? end : items.length;
            void update([...items.slice(0, insert), ...next, ...items.slice(insert)]);
          }}
          error={{ media: media.error, entry: book.state.phase === "failed" ? "Couldn’t load the journal." : "", encounter: catalogue.error }[source]}
          retry={{ media: media.retry, entry: book.retry, encounter: catalogue.retry }[source]}
          browse={() => { close(); browse(source); }} />}
        {canEdit && editing && <EditMaterial item={editing.item} close={close} busy={busy}
          error={conflict ? "This material changed elsewhere. Close and reopen it before editing." : prep.error}
          save={next => {
            if (!conflict) void update(previous
              ? items.map(item => itemKey(item) === itemKey(previous) ? next : item)
              : [...items, next]);
          }} />}
        {dialog?.mode === "read" && selected && (
          <MaterialDetails row={selected} audience={audience.screen} close={close} onShow={show}
            onEdit={canEdit && "title" in selected.item ? () => {
              if ("title" in selected.item) setDialog({ mode: "write", item: selected.item, original: selected.item });
            } : undefined}
            onReview={canReview && selected.plan ? () => openBattle(selected.item.id) : undefined} />
        )}
        {canEdit && dialog?.mode === "remove" && selected && (
          <ConfirmDialog title="Remove from session?" confirmLabel="Remove" cancelLabel="Keep" onCancel={close}
            description={"title" in selected.item ? "This deletes “" + selected.title + "” and its notes from this session."
              : "“" + selected.title + "” will stay in your campaign."}
            onConfirm={() => { close(); void update(items.filter(item => itemKey(item) !== dialog.key)); }} />
        )}
      </>}
    </section>
  );
}
