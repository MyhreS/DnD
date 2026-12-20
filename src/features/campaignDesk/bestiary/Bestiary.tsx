import { useMemo, useRef, useState } from "react";
import type { EnemyTemplate } from "@/types";
import type { CampaignScope } from "../types";
import { BeastMark } from "./components/BeastMark";
import { CopyEnemies } from "./components/CopyEnemies";
import { EnemyForm, type EditChoice } from "./components/EnemyForm";
import { EnemyIndex } from "./components/EnemyIndex";
import { EnemyRecord } from "./components/EnemyRecord";
import { indexEnemies, type EnemyLibrary } from "./lib/enemies";
import "./bestiary.css";
import { RealmSelect } from "@/components/RealmSelect";

type BestiaryProps = {
  scope: CampaignScope;
  library: EnemyLibrary;
  onAdd?: (template: EnemyTemplate) => Promise<boolean>;
};

export function Bestiary(props: BestiaryProps) {
  const { uid, worldId, preview } = props.scope;
  // A draft, personal selection or search must never follow the DM to a new campaign.
  return <CampaignBestiary key={JSON.stringify([uid, worldId, preview])} {...props} />;
}

function CampaignBestiary({ scope, library, onAdd }: BestiaryProps) {
  const [mode, setMode] = useState<EditChoice | "copy" | null>(null);
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [id, setId] = useState<string | null>(null);
  const [wide, setWide] = useState(false);
  const [reading, setReading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState("");
  const [issue, setIssue] = useState("");
  const chapter = useRef<HTMLElement>(null);
  const search = useMemo(() => indexEnemies(library.templates, library.tactics), [library.templates, library.tactics]);
  const [family, setFamily] = useState("");
  const [branch, setBranch] = useState("");
  const tags = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const [key, note] of library.tactics) {
      const parts = /^Group · (.{1,48}?) \/ (.{1,48})$/mu.exec(note);
      if (parts) map.set(key, [parts[1], parts[2]]);
    }
    return map;
  }, [library.tactics]);
  const families = [...new Set([...tags.values()].map(t => t[0]))].sort();
  const branches = [...new Set([...tags.values()].filter(t => t[0] === family).map(t => t[1]))].sort();
  const matches = search(query).filter(item => (!family || tags.get(item.id)?.[0] === family) &&
    (!branch || tags.get(item.id)?.[1] === branch));
  const active = matches.filter((entry) => !entry.archived);
  const archived = matches.filter((entry) => entry.archived);
  const entries = showArchived ? archived : active;
  const enemy = entries.find((item) => item.id === id) ?? entries[0];
  const busy = library.busy || adding;

  function focus(selector: string) {
    requestAnimationFrame(() => {
      const targets = chapter.current?.querySelectorAll<HTMLElement>(selector);
      Array.from(targets ?? []).find((target) => target.offsetWidth)?.focus();
    });
  }

  function clearMessages() {
    setIssue("");
    setNotice("");
  }

  function open(next: typeof mode) {
    clearMessages();
    setMode(next);
    if (next === null) focus(".bestiary-back, .bestiary-list [aria-current], .bestiary-welcome .btn");
  }

  function select(selectedId: string) {
    clearMessages();
    setId(selectedId);
    setReading(true);
    focus(".bestiary-back");
  }

  function saved(selectedId: string, archived: boolean, message: string) {
    setMode(null);
    setQuery("");
    setShowArchived(archived);
    select(selectedId);
    setNotice(message);
    focus(".bestiary-list [aria-current]");
  }

  async function archive(item: EnemyTemplate) {
    clearMessages();
    const ok = await library.update(item, { archived: !item.archived });
    if (!ok) {
      setIssue("Could not update this enemy. Try again.");
      return;
    }
    setReading(false);
    setId(null);
    setNotice(item.archived ? "Restored to active enemies." : "Enemy archived. Restore it under Archived.");
    focus(".bestiary-filters [aria-pressed=true]");
  }

  async function add(item: EnemyTemplate) {
    if (busy || !onAdd || item.archived) return;
    clearMessages();
    setAdding(true);
    try {
      if (await onAdd(item)) setNotice("Enemy added to battle.");
      else setIssue("Could not add this enemy. Try again.");
    } catch {
      setIssue("Could not add this enemy. Try again.");
    } finally {
      setAdding(false);
    }
  }

  const onNew = () => { setFamily(""); setBranch(""); open({ kind: "new" }); };
  const onCopy = scope.worldId === "legacy" ? undefined : () => open("copy");

  if (mode === "copy") {
    return <CopyEnemies scope={scope} library={library} onCancel={() => open(null)}
      onCopied={(ids) => saved(ids[0], false, ids.length === 1 ? "Enemy copied." : `${ids.length} enemies copied.`)} />;
  }

  if (mode) {
    return <EnemyForm choice={mode} library={library} onCancel={() => open(null)}
      onSaved={(item) => saved(item.id, item.archived, "Enemy saved.")} />;
  }

  if (library.loading || library.failed || !library.templates.length) {
    return (
      <section ref={chapter} className="bestiary-opening" aria-label="Bestiary">
        <div className="desk-panel bestiary-welcome">
          <BeastMark />
          <h1>Bestiary</h1>
          {library.loading ? <p role="status">Loading enemies…</p> : library.failed ? (
            <>
              <p role="alert">{library.error}</p>
              <button type="button" className="btn btn-primary" onClick={library.retry}>Try again</button>
            </>
          ) : (
            <>
              <p>Prepare your first enemy to use in this campaign’s battles.</p>
              <button type="button" className="btn btn-primary" onClick={onNew}>New enemy</button>
              {scope.worldId !== "legacy" && <button type="button" className="game-text-button" onClick={onCopy}>Copy from personal library</button>}
            </>
          )}
        </div>
      </section>
    );
  }

  return (
    <section ref={chapter} className="desk-panel bestiary-book" aria-label="Bestiary"
      data-focus={wide && !!enemy ? "" : undefined} data-reading={reading && !!enemy ? "" : undefined}>
      {enemy && <button type="button" className="beast-wide" aria-pressed={wide}
        onClick={() => setWide(!wide)}>{wide ? "‹ Index" : "Expand"}</button>}
      <EnemyIndex filters={families.length > 0 && <div className="guide-groups">
          <RealmSelect className="input" aria-label="Bestiary group" value={family} onChange={e => {
            setFamily(e.target.value); setBranch(""); setId(null); setReading(false);
          }}>
            <option value="">All groups</option>
            {families.map(name => <option key={name}>{name}</option>)}
          </RealmSelect>
          {family && <RealmSelect className="input" aria-label="Bestiary subgroup" value={branch} onChange={e => {
            setBranch(e.target.value); setId(null); setReading(false);
          }}>
            <option value="">All types</option>
            {branches.map(name => <option key={name}>{name}</option>)}
          </RealmSelect>}
        </div>} matches={entries} active={active.length} archived={archived.length} selected={enemy}
        showArchived={showArchived} query={query} onNew={onNew} onCopy={onCopy} onSelect={select}
        onQuery={(value) => { clearMessages(); setQuery(value); setId(null); setReading(false); }}
        onFilter={(value) => { clearMessages(); setShowArchived(value); setId(null); setReading(false); }} />
      {enemy ? (
        <EnemyRecord key={enemy.id} enemy={enemy} tactics={library.tactics.get(enemy.id)} busy={busy} adding={adding}
          onBack={() => { setReading(false); focus(".bestiary-list [aria-current]"); }}
          onEdit={() => open({ kind: "edit", template: enemy })}
          onDuplicate={() => open({ kind: "duplicate", template: enemy })}
          onArchive={() => void archive(enemy)} onAdd={onAdd && !enemy.archived ? () => void add(enemy) : undefined} />
      ) : (
        <div className="bestiary-absent">
          <BeastMark />
          <p>{query.trim() ? "Try another name or a word from a note." : showArchived
            ? "Archived enemies stay here until you restore them."
            : "Restore an archived enemy or create a new one."}</p>
        </div>
      )}
      {(notice || issue) && <p className="bestiary-status" role={issue ? "alert" : "status"}>{issue || notice}</p>}
    </section>
  );
}
